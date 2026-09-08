import { CropArea, PerformanceBreakdown, ScanResult } from '../types/messages.js';

console.log('[AI Answer Finder] Persistent High-Speed Content Script loaded.');

let overlayHost: HTMLDivElement | null = null;
let shadowRoot: ShadowRoot | null = null;
let isDragging = false;
let startX = 0;
let startY = 0;
let currentX = 0;
let currentY = 0;

// Persistent HUD elements
let hudHost: HTMLDivElement | null = null;
let hudShadow: ShadowRoot | null = null;
let isHudMinimized = false;
let autoDetectEnabled = false;
let autoDetectObserver: MutationObserver | null = null;
let lastDetectedText = '';
let autoDetectTimeout: ReturnType<typeof setTimeout> | null = null;

// Position state for dragging HUD
let hudPosX = 24;
let hudPosY = 24;
let isHudDragging = false;
let hudDragStartX = 0;
let hudDragStartY = 0;

function cleanupOverlay() {
  if (overlayHost && overlayHost.parentNode) {
    overlayHost.parentNode.removeChild(overlayHost);
  }
  overlayHost = null;
  shadowRoot = null;
  isDragging = false;
  window.removeEventListener('keydown', handleKeyDown, true);
}

function handleKeyDown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    cleanupOverlay();
  }
  if (e.altKey && (e.key === 's' || e.key === 'S')) {
    e.preventDefault();
    startSnippingOverlay();
  }
}

/**
 * Initializes and mounts the Persistent Draggable Floating HUD
 */
function createOrShowPersistentHud() {
  if (hudHost) {
    if (hudShadow) {
      const card = hudShadow.querySelector('.hud-card') as HTMLElement;
      if (card) card.style.display = isHudMinimized ? 'none' : 'flex';
      const badge = hudShadow.querySelector('.hud-minimized-badge') as HTMLElement;
      if (badge) badge.style.display = isHudMinimized ? 'flex' : 'none';
    }
    return;
  }

  hudHost = document.createElement('div');
  hudHost.id = 'ai-answer-finder-persistent-hud';
  hudHost.style.position = 'fixed';
  hudHost.style.bottom = `${hudPosY}px`;
  hudHost.style.right = `${hudPosX}px`;
  hudHost.style.zIndex = '2147483647';
  hudHost.style.pointerEvents = 'auto';

  hudShadow = hudHost.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = `
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      user-select: none;
    }
    .hud-card {
      width: 350px;
      max-height: 480px;
      background: #0f172a;
      background: radial-gradient(circle at top right, rgba(99, 102, 241, 0.25), transparent 60%), #0b0f19;
      border: 1px solid rgba(255, 255, 255, 0.16);
      border-radius: 14px;
      box-shadow: 0 20px 40px -5px rgba(0, 0, 0, 0.85), 0 0 0 1px rgba(99, 102, 241, 0.35);
      color: #f8fafc;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      animation: popIn 0.25s cubic-bezier(0.16, 1, 0.3, 1);
    }
    @keyframes popIn {
      from { transform: scale(0.92); opacity: 0; }
      to { transform: scale(1); opacity: 1; }
    }
    .hud-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 9px 12px;
      background: rgba(30, 41, 59, 0.8);
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      cursor: move;
    }
    .hud-brand {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .hud-badge {
      background: linear-gradient(135deg, #6366f1, #ec4899);
      color: #ffffff;
      padding: 2px 6px;
      border-radius: 4px;
      font-size: 10px;
      font-weight: 700;
    }
    .hud-title {
      font-size: 12.5px;
      font-weight: 700;
      color: #ffffff;
    }
    .hud-controls {
      display: flex;
      align-items: center;
      gap: 4px;
    }
    .hud-icon-btn {
      background: transparent;
      border: none;
      color: #94a3b8;
      cursor: pointer;
      font-size: 14px;
      width: 22px;
      height: 22px;
      border-radius: 4px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .hud-icon-btn:hover {
      background: rgba(255, 255, 255, 0.12);
      color: #ffffff;
    }
    .hud-quick-bar {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 8px 12px;
      background: rgba(15, 23, 42, 0.6);
      border-bottom: 1px solid rgba(255, 255, 255, 0.06);
    }
    .quick-btn {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      padding: 6px 8px;
      background: rgba(99, 102, 241, 0.15);
      border: 1px solid rgba(99, 102, 241, 0.35);
      border-radius: 6px;
      color: #a5b4fc;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .quick-btn:hover {
      background: #6366f1;
      color: #ffffff;
    }
    .quick-btn.active {
      background: #10b981;
      border-color: #10b981;
      color: #ffffff;
    }
    .hud-body {
      padding: 12px;
      overflow-y: auto;
      max-height: 320px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      user-select: text;
    }
    .loading-box {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 18px 0;
      color: #cbd5e1;
      font-size: 12px;
    }
    .spinner {
      width: 20px;
      height: 20px;
      border: 2px solid rgba(99, 102, 241, 0.2);
      border-top-color: #6366f1;
      border-radius: 50%;
      animation: spin 0.6s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    .answer-highlight {
      background: linear-gradient(135deg, rgba(99, 102, 241, 0.22), rgba(236, 72, 153, 0.22));
      border: 1px solid rgba(99, 102, 241, 0.45);
      padding: 8px 10px;
      border-radius: 8px;
    }
    .correct-badge {
      display: inline-block;
      background: #10b981;
      color: #ffffff;
      padding: 2px 7px;
      border-radius: 4px;
      font-size: 11px;
      font-weight: 700;
      margin-bottom: 4px;
    }
    .answer-text {
      font-size: 13px;
      font-weight: 600;
      color: #ffffff;
      line-height: 1.35;
    }
    .explanation-box {
      background: rgba(30, 41, 59, 0.5);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 8px;
      padding: 8px 10px;
      font-size: 11.5px;
      color: #cbd5e1;
      line-height: 1.4;
    }
    .hud-timing-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 9.5px;
      color: #64748b;
      padding-top: 2px;
    }
    .hud-actions {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-top: 4px;
    }
    .shortcut-hint {
      font-size: 10px;
      color: #64748b;
    }
    .hud-copy-btn {
      background: rgba(255, 255, 255, 0.1);
      border: 1px solid rgba(255, 255, 255, 0.15);
      color: #f8fafc;
      padding: 4px 10px;
      border-radius: 5px;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
    }
    .hud-copy-btn:hover {
      background: #6366f1;
    }
    .hud-minimized-badge {
      display: none;
      align-items: center;
      gap: 6px;
      padding: 8px 14px;
      background: linear-gradient(135deg, #6366f1, #ec4899);
      color: #ffffff;
      border-radius: 9999px;
      font-size: 12px;
      font-weight: 700;
      box-shadow: 0 10px 25px rgba(99, 102, 241, 0.5);
      cursor: pointer;
      animation: popIn 0.2s ease;
    }
    .hud-minimized-badge:hover {
      transform: scale(1.05);
    }
    .placeholder-msg {
      font-size: 11.5px;
      color: #94a3b8;
      text-align: center;
      padding: 10px 0;
      font-style: italic;
    }
  `;
  hudShadow.appendChild(style);

  const card = document.createElement('div');
  card.className = 'hud-card';
  card.innerHTML = `
    <div class="hud-header">
      <div class="hud-brand">
        <span class="hud-badge">⚡ AI</span>
        <span class="hud-title">AI Answer Finder</span>
      </div>
      <div class="hud-controls">
        <button class="hud-icon-btn btn-min" title="Minimize" type="button">&minus;</button>
        <button class="hud-icon-btn btn-close" title="Close" type="button">&times;</button>
      </div>
    </div>
    <div class="hud-quick-bar">
      <button class="quick-btn btn-snip" type="button">⚡ Snip Area</button>
      <button class="quick-btn btn-auto ${autoDetectEnabled ? 'active' : ''}" type="button">
        ${autoDetectEnabled ? '🟢 Auto: ON' : '⚪ Auto: OFF'}
      </button>
    </div>
    <div class="hud-body">
      <div class="placeholder-msg">Ready! Click "⚡ Snip Area" or press <strong>Alt + S</strong>.</div>
    </div>
  `;

  const badge = document.createElement('div');
  badge.className = 'hud-minimized-badge';
  badge.innerHTML = `<span>✨ AI Answer</span>`;
  badge.addEventListener('click', () => {
    isHudMinimized = false;
    badge.style.display = 'none';
    card.style.display = 'flex';
  });

  const header = card.querySelector('.hud-header') as HTMLElement;
  header.addEventListener('mousedown', (e: MouseEvent) => {
    if (e.target !== header && !(e.target as HTMLElement).classList.contains('hud-brand') && !(e.target as HTMLElement).classList.contains('hud-title')) return;
    isHudDragging = true;
    hudDragStartX = e.clientX;
    hudDragStartY = e.clientY;

    const onMouseMove = (moveEvt: MouseEvent) => {
      if (!isHudDragging || !hudHost) return;
      const dx = hudDragStartX - moveEvt.clientX;
      const dy = hudDragStartY - moveEvt.clientY;
      hudPosX += dx;
      hudPosY += dy;
      hudDragStartX = moveEvt.clientX;
      hudDragStartY = moveEvt.clientY;

      hudHost.style.right = `${Math.max(10, hudPosX)}px`;
      hudHost.style.bottom = `${Math.max(10, hudPosY)}px`;
    };

    const onMouseUp = () => {
      isHudDragging = false;
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  });

  card.querySelector('.btn-min')?.addEventListener('click', () => {
    isHudMinimized = true;
    card.style.display = 'none';
    badge.style.display = 'flex';
  });

  card.querySelector('.btn-close')?.addEventListener('click', () => {
    if (hudHost && hudHost.parentNode) {
      hudHost.parentNode.removeChild(hudHost);
      hudHost = null;
      hudShadow = null;
    }
  });

  card.querySelector('.btn-snip')?.addEventListener('click', () => {
    startSnippingOverlay();
  });

  const autoBtn = card.querySelector('.btn-auto') as HTMLButtonElement | null;
  autoBtn?.addEventListener('click', () => {
    autoDetectEnabled = !autoDetectEnabled;
    if (autoBtn) {
      autoBtn.className = `quick-btn btn-auto ${autoDetectEnabled ? 'active' : ''}`;
      autoBtn.textContent = autoDetectEnabled ? '🟢 Auto: ON' : '⚪ Auto: OFF';
    }
    toggleAutoDetect(autoDetectEnabled);
  });

  hudShadow.appendChild(card);
  hudShadow.appendChild(badge);
  document.documentElement.appendChild(hudHost);
}

/**
 * Updates floating HUD content with scan results and measured render timing
 */
function updatePersistentHud(result?: ScanResult, error?: string, timings?: PerformanceBreakdown) {
  const tRenderStart = performance.now();
  createOrShowPersistentHud();
  const body = hudShadow?.querySelector('.hud-body');
  if (!body) return;

  if (error) {
    body.innerHTML = `
      <div style="background: rgba(239,68,68,0.15); border: 1px solid rgba(239,68,68,0.3); padding: 8px; border-radius: 6px; color: #fca5a5; font-size: 11.5px;">
        <strong>Error:</strong> ${error}
      </div>
    `;
    return;
  }

  if (!result) return;

  let html = '';
  if (result.correctOption) {
    html += `
      <div class="answer-highlight">
        <span class="correct-badge">Correct Option: ${result.correctOption}</span>
        <div class="answer-text">${result.detectedAnswer || ''}</div>
      </div>
    `;
  } else if (result.detectedAnswer) {
    html += `
      <div class="answer-highlight">
        <div class="answer-text">${result.detectedAnswer}</div>
      </div>
    `;
  }

  if (result.explanation) {
    html += `
      <div class="explanation-box">
        <div>${result.explanation}</div>
      </div>
    `;
  }

  const timingInfo = timings || result.timings;
  const timingText = timingInfo ? `⏱️ AI: ${timingInfo.aiRequestMs}ms | Total: ${timingInfo.totalMs}ms` : '';

  html += `
    <div class="hud-actions">
      <span class="shortcut-hint">${timingText || 'Alt + S to re-scan'}</span>
      <button class="hud-copy-btn" type="button">Copy</button>
    </div>
  `;

  body.innerHTML = html;

  const tRenderEnd = performance.now();
  const uiRenderingMs = Math.round(tRenderEnd - tRenderStart);

  if (timingInfo) {
    timingInfo.uiRenderingMs = uiRenderingMs;
    console.log(`[AI Answer Finder] UI Render time: ${uiRenderingMs} ms`);
  }

  const copyBtn = body.querySelector('.hud-copy-btn') as HTMLButtonElement | null;
  copyBtn?.addEventListener('click', () => {
    const text = `${result.correctOption ? `[${result.correctOption}] ` : ''}${result.detectedAnswer || ''}\n\nExplanation:\n${result.explanation || ''}`;
    navigator.clipboard.writeText(text);
    if (copyBtn) {
      copyBtn.textContent = 'Copied!';
      setTimeout(() => {
        if (copyBtn) copyBtn.textContent = 'Copy';
      }, 1500);
    }
  });
}

function setHudLoading(msg: string = '⚡ Finding answer with Gemini 3.6 Flash...') {
  createOrShowPersistentHud();
  const body = hudShadow?.querySelector('.hud-body');
  if (!body) return;
  body.innerHTML = `
    <div class="loading-box">
      <div class="spinner"></div>
      <span>${msg}</span>
    </div>
  `;
}

function toggleAutoDetect(enable: boolean) {
  if (!enable) {
    if (autoDetectObserver) {
      autoDetectObserver.disconnect();
      autoDetectObserver = null;
    }
    return;
  }

  const checkPageForQuestions = () => {
    if (autoDetectTimeout) clearTimeout(autoDetectTimeout);
    autoDetectTimeout = setTimeout(() => {
      const candidates = Array.from(
        document.querySelectorAll('form, .question, .quiz-question, fieldset, [role="main"], article, main')
      );
      const target = candidates.length > 0 ? candidates[0] : document.body;
      const text = target.textContent?.trim() || '';

      if (text.length > 30 && text !== lastDetectedText) {
        lastDetectedText = text;
        setHudLoading('🔄 Question changed! Finding new answer...');
        chrome.runtime.sendMessage(
          {
            action: 'ANALYZE_TEXT',
            payload: { questionText: text.slice(0, 1500) },
            timestamp: Date.now(),
          },
          (response) => {
            if (response?.success && response.data) {
              updatePersistentHud(response.data);
            }
          }
        );
      }
    }, 600);
  };

  autoDetectObserver = new MutationObserver(() => {
    checkPageForQuestions();
  });

  autoDetectObserver.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
  });

  checkPageForQuestions();
}

function startSnippingOverlay() {
  cleanupOverlay();

  overlayHost = document.createElement('div');
  overlayHost.id = 'ai-answer-finder-host';
  overlayHost.style.position = 'fixed';
  overlayHost.style.top = '0';
  overlayHost.style.left = '0';
  overlayHost.style.width = '100vw';
  overlayHost.style.height = '100vh';
  overlayHost.style.zIndex = '2147483647';
  overlayHost.style.pointerEvents = 'auto';

  shadowRoot = overlayHost.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = `
    * { box-sizing: border-box; margin: 0; padding: 0; user-select: none; }
    .snipper-backdrop { position: fixed; inset: 0; width: 100vw; height: 100vh; background-color: rgba(0,0,0,0.45); cursor: crosshair; z-index: 2147483647; }
    .snipper-banner { position: fixed; top: 20px; left: 50%; transform: translateX(-50%); background: #0f172a; color: #f8fafc; padding: 8px 18px; border-radius: 9999px; font-family: -apple-system, BlinkMacSystemFont, sans-serif; font-size: 13px; font-weight: 600; box-shadow: 0 10px 25px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.15); display: flex; align-items: center; gap: 10px; pointer-events: none; }
    .banner-badge { background: linear-gradient(135deg, #6366f1, #ec4899); padding: 2px 7px; border-radius: 5px; font-size: 10.5px; font-weight: 700; color: #fff; }
    .selection-box { position: absolute; display: none; border: 2px solid #6366f1; background-color: rgba(99,102,241,0.12); box-shadow: 0 0 0 99999px rgba(0,0,0,0.45); border-radius: 4px; pointer-events: none; }
  `;
  shadowRoot.appendChild(style);

  const backdrop = document.createElement('div');
  backdrop.className = 'snipper-backdrop';

  const banner = document.createElement('div');
  banner.className = 'snipper-banner';
  banner.innerHTML = `<span class="banner-badge">⚡ Instant AI</span><span>Drag box over question</span><span style="color:#94a3b8;font-size:11px;">ESC to cancel</span>`;
  backdrop.appendChild(banner);

  const selectionBox = document.createElement('div');
  selectionBox.className = 'selection-box';
  backdrop.appendChild(selectionBox);

  const updateSelectionUI = () => {
    const left = Math.min(startX, currentX);
    const top = Math.min(startY, currentY);
    const width = Math.abs(currentX - startX);
    const height = Math.abs(currentY - startY);
    selectionBox.style.left = `${left}px`;
    selectionBox.style.top = `${top}px`;
    selectionBox.style.width = `${width}px`;
    selectionBox.style.height = `${height}px`;
    selectionBox.style.display = 'block';
  };

  backdrop.addEventListener('mousedown', (e: MouseEvent) => {
    if (e.button !== 0) return;
    isDragging = true;
    startX = e.clientX;
    startY = e.clientY;
    currentX = e.clientX;
    currentY = e.clientY;
    updateSelectionUI();
  }, true);

  backdrop.addEventListener('mousemove', (e: MouseEvent) => {
    if (!isDragging) return;
    currentX = e.clientX;
    currentY = e.clientY;
    updateSelectionUI();
  }, true);

  backdrop.addEventListener('mouseup', () => {
    if (!isDragging) return;
    isDragging = false;

    const left = Math.min(startX, currentX);
    const top = Math.min(startY, currentY);
    const width = Math.abs(currentX - startX);
    const height = Math.abs(currentY - startY);

    cleanupOverlay();

    if (width < 25 || height < 25) return;

    const cropArea: CropArea = {
      x: left,
      y: top,
      width,
      height,
      devicePixelRatio: window.devicePixelRatio || 1,
    };

    setHudLoading('⚡ Finding answer with Gemini 3.6 Flash...');

    chrome.runtime.sendMessage(
      { action: 'SNIP_COMPLETED', payload: { cropArea }, timestamp: Date.now() },
      (response) => {
        if (response?.success && response.data) {
          updatePersistentHud(response.data, undefined, response.timings);
        } else {
          updatePersistentHud(undefined, response?.message || 'Failed to analyze question.');
        }
      }
    );
  }, true);

  shadowRoot.appendChild(backdrop);
  window.addEventListener('keydown', handleKeyDown, true);
  document.documentElement.appendChild(overlayHost);
}

window.addEventListener('keydown', handleKeyDown, true);

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.action === 'START_SNIP') {
    startSnippingOverlay();
    sendResponse({ success: true });
    return true;
  }
  if (message.action === 'OPEN_PERSISTENT_HUD') {
    createOrShowPersistentHud();
    sendResponse({ success: true });
    return true;
  }
  return true;
});
