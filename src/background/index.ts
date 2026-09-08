import {
  CropArea,
  ExtensionMessage,
  ExtensionResponse,
  PerformanceBreakdown,
  ScanResult,
} from '../types/messages.js';
import {
  getGeminiApiKey,
  getGeminiModel,
  saveLastScanResult,
} from '../utils/storage.js';
import { analyzeImageWithGemini } from '../utils/gemini.js';

console.log('[AI Answer Finder] Background Service Worker initialized.');

async function blobToDataUrl(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `data:${blob.type || 'image/jpeg'};base64,${btoa(binary)}`;
}

/**
 * Crops and compresses image to lightweight JPEG with timing metrics
 */
async function cropAndCompressImageDataUrl(
  dataUrl: string,
  crop?: CropArea
): Promise<{ dataUrl: string; dimensions: { width: number; height: number }; sizeBytes: number }> {
  const response = await fetch(dataUrl);
  const blob = await response.blob();
  const imageBitmap = await createImageBitmap(blob);

  let targetWidth = imageBitmap.width;
  let targetHeight = imageBitmap.height;
  let sx = 0;
  let sy = 0;
  let sw = imageBitmap.width;
  let sh = imageBitmap.height;

  if (crop) {
    const dpr = crop.devicePixelRatio || 1;
    sx = crop.x * dpr;
    sy = crop.y * dpr;
    sw = crop.width * dpr;
    sh = crop.height * dpr;
    targetWidth = crop.width;
    targetHeight = crop.height;
  }

  const MAX_DIM = 1024;
  let destWidth = targetWidth;
  let destHeight = targetHeight;
  if (destWidth > MAX_DIM || destHeight > MAX_DIM) {
    const ratio = Math.min(MAX_DIM / destWidth, MAX_DIM / destHeight);
    destWidth = Math.round(destWidth * ratio);
    destHeight = Math.round(destHeight * ratio);
  }

  const canvas = new OffscreenCanvas(destWidth, destHeight);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to acquire OffscreenCanvas context.');
  }

  ctx.drawImage(imageBitmap, sx, sy, sw, sh, 0, 0, destWidth, destHeight);
  const compressedBlob = await canvas.convertToBlob({
    type: 'image/jpeg',
    quality: 0.85,
  });
  const finalDataUrl = await blobToDataUrl(compressedBlob);
  const sizeBytes = compressedBlob.size;

  return {
    dataUrl: finalDataUrl,
    dimensions: { width: destWidth, height: destHeight },
    sizeBytes,
  };
}

/**
 * Captures screenshot and triggers fast Gemini AI analysis with full stage timing
 */
async function processCapture(
  croppedArea?: CropArea
): Promise<ExtensionResponse<ScanResult>> {
  const tTotalStart = performance.now();
  try {
    const apiKey = (await getGeminiApiKey()) || '';
    const model = await getGeminiModel();

    const [activeTab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    if (!activeTab || !activeTab.id || !activeTab.windowId) {
      return { success: false, message: 'No active browser tab found to capture.' };
    }

    // Stage 1: Capture
    const tCaptureStart = performance.now();
    const fullDataUrl = await chrome.tabs.captureVisibleTab(activeTab.windowId, {
      format: 'png',
    });
    const tCaptureEnd = performance.now();
    const captureMs = Math.round(tCaptureEnd - tCaptureStart);

    // Stage 2: Image Processing / Cropping
    const tImgProcStart = performance.now();
    const { dataUrl: optimizedDataUrl, dimensions, sizeBytes } =
      await cropAndCompressImageDataUrl(fullDataUrl, croppedArea);
    const tImgProcEnd = performance.now();
    const imageProcessingMs = Math.round(tImgProcEnd - tImgProcStart);

    // Stage 3: AI Request & OCR Processing
    const geminiResult = await analyzeImageWithGemini({
      apiKey,
      model,
      imageDataUrl: optimizedDataUrl,
    });

    // Stage 4: Response Processing & Storage
    const tRespProcStart = performance.now();
    const scanResult: ScanResult = {
      detectedQuestion: geminiResult.question,
      detectedAnswer: geminiResult.answer,
      explanation: geminiResult.explanation,
      correctOption: geminiResult.correctOption,
      imageDataUrl: optimizedDataUrl,
      timestamp: Date.now(),
    };
    await saveLastScanResult(scanResult);
    const tRespProcEnd = performance.now();
    const responseProcessingMs = Math.round(tRespProcEnd - tRespProcStart);

    const tTotalEnd = performance.now();
    const totalMs = Math.round(tTotalEnd - tTotalStart);

    const timings: PerformanceBreakdown = {
      captureMs,
      imageProcessingMs,
      ocrInitMs: 0,
      ocrProcessingMs: 0,
      questionParsingMs: geminiResult.timings?.questionParsingMs || 0,
      backendRequestMs: totalMs,
      aiRequestMs: geminiResult.timings?.aiRequestMs || 0,
      responseProcessingMs,
      uiRenderingMs: 0, // Recorded in content script / popup
      totalMs,
      imageDimensions: dimensions,
      imageSizeBytes: sizeBytes,
      modelUsed: (geminiResult.timings as any)?.modelUsed || model,
      promptSizeBytes: geminiResult.promptSizeBytes,
      responseSizeBytes: geminiResult.responseSizeBytes,
    };

    scanResult.timings = timings;

    console.log(
      `\n=== [AI Answer Finder Performance Trace] ===\n` +
      `Capture: ${captureMs} ms\n` +
      `Image processing: ${imageProcessingMs} ms (Dimensions: ${dimensions.width}x${dimensions.height}, Size: ${(sizeBytes / 1024).toFixed(1)} KB)\n` +
      `OCR initialization: 0 ms (Native Multimodal Vision)\n` +
      `OCR: 0 ms (Integrated with AI Vision)\n` +
      `Question parsing: ${timings.questionParsingMs} ms\n` +
      `Backend request: ${totalMs} ms\n` +
      `AI request: ${timings.aiRequestMs} ms (Model: ${timings.modelUsed}, Prompt: ${((timings.promptSizeBytes || 0) / 1024).toFixed(1)} KB, Resp: ${timings.responseSizeBytes || 0} B)\n` +
      `Response processing: ${responseProcessingMs} ms\n` +
      `Total: ${totalMs} ms\n` +
      `============================================`
    );

    return {
      success: true,
      message: 'Analysis completed successfully!',
      data: scanResult,
      timings,
    };
  } catch (error) {
    console.error('[AI Answer Finder] Error during capture/analysis:', error);
    return {
      success: false,
      message: error instanceof Error ? error.message : 'Analysis failed.',
    };
  }
}

/**
 * Message listener
 */
chrome.runtime.onMessage.addListener(
  (
    message: ExtensionMessage,
    _sender: chrome.runtime.MessageSender,
    sendResponse: (response: ExtensionResponse) => void
  ) => {
    if (message.action === 'START_SNIP') {
      chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
        if (!tab?.id) {
          sendResponse({ success: false, message: 'No active tab found.' });
          return;
        }

        if (tab.url?.startsWith('chrome://') || tab.url?.startsWith('edge://')) {
          sendResponse({
            success: false,
            message: 'Extensions cannot run on internal browser pages (chrome://). Test on a regular webpage.',
          });
          return;
        }

        chrome.tabs.sendMessage(
          tab.id,
          { action: 'START_SNIP', timestamp: Date.now() },
          (res) => {
            if (chrome.runtime.lastError) {
              chrome.scripting
                .executeScript({
                  target: { tabId: tab.id! },
                  files: ['src/content/content.js'],
                })
                .then(() => {
                  chrome.tabs.sendMessage(tab.id!, {
                    action: 'START_SNIP',
                    timestamp: Date.now(),
                  });
                  sendResponse({ success: true, message: 'Snipping activated.' });
                })
                .catch((err) => {
                  sendResponse({
                    success: false,
                    message: `Could not inject tool: ${err.message}`,
                  });
                });
            } else {
              sendResponse(res || { success: true });
            }
          }
        );
      });
      return true;
    }

    if (message.action === 'OPEN_PERSISTENT_HUD') {
      chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
        if (tab?.id) {
          chrome.tabs.sendMessage(tab.id, { action: 'OPEN_PERSISTENT_HUD' });
        }
      });
      sendResponse({ success: true });
      return true;
    }

    if (message.action === 'CAPTURE_FULL_SCREEN') {
      processCapture().then((res) => sendResponse(res));
      return true;
    }

    if (message.action === 'SNIP_COMPLETED') {
      const payload = message.payload as { cropArea: CropArea };
      processCapture(payload?.cropArea).then((res) => sendResponse(res));
      return true;
    }

    if (message.action === 'ANALYZE_TEXT') {
      const payload = message.payload as { questionText: string };
      (async () => {
        const tStart = performance.now();
        try {
          const apiKey = (await getGeminiApiKey()) || '';
          const model = await getGeminiModel();
          const geminiResult = await analyzeImageWithGemini({
            apiKey,
            model,
            questionText: payload.questionText,
          });
          const scanResult: ScanResult = {
            detectedQuestion: geminiResult.question,
            detectedAnswer: geminiResult.answer,
            explanation: geminiResult.explanation,
            correctOption: geminiResult.correctOption,
            timestamp: Date.now(),
          };
          await saveLastScanResult(scanResult);
          const tEnd = performance.now();
          console.log(`[AI Answer Finder] Text question analyzed in ${Math.round(tEnd - tStart)} ms`);
          sendResponse({ success: true, data: scanResult });
        } catch (err) {
          sendResponse({
            success: false,
            message: err instanceof Error ? err.message : 'Analysis failed.',
          });
        }
      })();
      return true;
    }

    return true;
  }
);
