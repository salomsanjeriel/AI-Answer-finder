import { GeminiAnswerResponse, MinimalAnswerResponse } from '../types/messages.js';

export interface GeminiApiOptions {
  apiKey: string;
  model?: string;
  imageDataUrl?: string;
  questionText?: string;
  options?: string[];
}

const CANDIDATE_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-2.5-flash',
  'gemini-2.0-flash',
];

async function callGenerateContent(
  model: string,
  apiKey: string,
  requestBody: unknown,
  apiVersion: 'v1beta' | 'v1' = 'v1beta'
) {
  const cleanModel = model.replace(/^models\//, '');
  const url = `https://generativelanguage.googleapis.com/${apiVersion}/models/${cleanModel}:generateContent?key=${apiKey.trim()}`;
  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(requestBody),
  });
}

function extractTextFromParts(candidate: any): string {
  if (!candidate?.content?.parts) return '';
  const parts = candidate.content.parts;
  
  // First priority: text parts that are not thoughts
  const nonThoughtTexts = parts
    .filter((p: any) => p.text && !p.thought)
    .map((p: any) => p.text);
  
  if (nonThoughtTexts.length > 0) {
    return nonThoughtTexts.join('\n').trim();
  }

  // Second priority: any part with text
  return parts
    .map((p: any) => p.text)
    .filter(Boolean)
    .join('\n')
    .trim();
}

/**
 * Robust Answer Parser - Extracts answer, answerText, and confidence from JSON or freeform text
 */
function parseAnswerFromText(rawText: string, questionText?: string): MinimalAnswerResponse {
  let clean = rawText.trim();
  if (clean.startsWith('```json')) clean = clean.replace(/^```json\s*/, '').replace(/```\s*$/, '');
  else if (clean.startsWith('```')) clean = clean.replace(/^```\s*/, '').replace(/```\s*$/, '');

  try {
    const parsed = JSON.parse(clean);
    return {
      answer: parsed.answer || parsed.correctOption || 'A',
      answerText: parsed.answerText || parsed.explanation || clean,
      confidence: parsed.confidence || 0.95,
      question: parsed.question || questionText,
      explanation: parsed.explanation || parsed.answerText,
    };
  } catch {
    // Regex fallback: Search for option letter (e.g. "answer": "B" or "Correct option: B")
    const optionMatch =
      clean.match(/["']?answer["']?\s*:\s*["']?([A-Da-d0-9]+)["']?/) ||
      clean.match(/(?:correct\s+(?:option|answer)|answer)\s*(?:is|:)?\s*\(?([A-Da-d])\)?/i) ||
      clean.match(/\b([A-D])\b/);

    const detectedOption = optionMatch ? optionMatch[1].toUpperCase() : 'Answer Found';

    return {
      answer: detectedOption,
      answerText: clean.length > 200 ? clean.slice(0, 200) + '...' : clean,
      confidence: 0.9,
      question: questionText,
      explanation: clean,
    };
  }
}

/**
 * Bulletproof Gemini Solver with Multi-Model Fallback and Resilient Output Parsing
 */
export async function analyzeImageWithGemini(
  options: GeminiApiOptions
): Promise<GeminiAnswerResponse> {
  const { apiKey, imageDataUrl, questionText } = options;
  const model = options.model || 'gemini-3.5-flash-lite';

  // 1. First, attempt to use the backend server proxy (keeps API key secure on server)
  try {
    const backendRes = await fetch('http://localhost:3001/api/solve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        imageDataUrl,
        questionText,
        options: options.options,
        apiKey: apiKey || undefined,
      }),
    });

    if (backendRes.ok) {
      const json = await backendRes.json();
      if (json.success && json.data) {
        return {
          question: json.data.question,
          answer: json.data.answer,
          explanation: json.data.explanation || json.data.answerText || '',
          correctOption: json.data.correctOption || json.data.answer,
          confidence: json.data.confidence || 0.95,
          timings: json.data.timings as any,
        };
      }
    } else {
      // Backend returned an error response (e.g. 404 model not found or 400 invalid argument)
      const errData = await backendRes.json().catch(() => null);
      if (errData && errData.error) {
        throw new Error(`[Gemini API Error] ${errData.error}`);
      }
    }
  } catch (backendErr) {
    // If backend threw an explicit Gemini API error, propagate it
    if (backendErr instanceof Error && backendErr.message.startsWith('[Gemini API Error]')) {
      throw backendErr;
    }
    // If backend server is not running, proceed to client-side fallback if client API key is present
  }

  // 2. Client-side fallback if server is offline
  if (!apiKey || apiKey.trim() === '') {
    throw new Error(
      'Backend server is not reachable at http://localhost:3001 and no local API key is configured. Please start backend with "npm run server" or configure your Gemini API Key in Settings.'
    );
  }

  let activeModel = model;
  const prompt = `
Solve this question immediately.
Identify the correct option letter (A, B, C, D) if multiple choice, or provide the direct answer.
Return a valid JSON object:
{
  "answer": "B",
  "answerText": "Concise text of the chosen answer",
  "confidence": 0.95,
  "explanation": "Brief reasoning"
}
`;

  const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [
    { text: prompt },
  ];

  if (imageDataUrl) {
    const match = imageDataUrl.match(/^data:(image\/[a-zA-Z]+);base64,(.+)$/);
    if (match) {
      parts.push({
        inlineData: {
          mimeType: match[1],
          data: match[2],
        },
      });
    }
  }

  if (questionText) {
    parts.push({
      text: `Question:\n${questionText}\n`,
    });
  }

  const requestBody = {
    contents: [{ parts }],
    generationConfig: {
      temperature: 0.1,
      maxOutputTokens: 512,
    },
  };

  const tAiStart = performance.now();
  let response = await callGenerateContent(activeModel, apiKey, requestBody, 'v1beta');

  // Multi-model candidate retry on 404/400
  if (!response.ok && (response.status === 404 || response.status === 400)) {
    for (const candidate of CANDIDATE_MODELS) {
      if (candidate === activeModel) continue;
      const retryRes = await callGenerateContent(candidate, apiKey, requestBody, 'v1beta');
      if (retryRes.ok) {
        response = retryRes;
        activeModel = candidate;
        break;
      }
    }
  }

  const aiRequestMs = Math.round(performance.now() - tAiStart);

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const errorMsg =
      errorData?.error?.message ||
      `Gemini API returned status ${response.status} (${response.statusText})`;
    throw new Error(errorMsg);
  }

  const rawJsonText = await response.text();
  const data = JSON.parse(rawJsonText);
  const candidate = data.candidates?.[0];
  let textOutput = extractTextFromParts(candidate);

  // If textOutput is empty, check alternative candidates or finish reason
  if (!textOutput) {
    if (data.candidates && data.candidates.length > 1) {
      for (let i = 1; i < data.candidates.length; i++) {
        textOutput = extractTextFromParts(data.candidates[i]);
        if (textOutput) break;
      }
    }
  }

  // If still empty, check block reason
  if (!textOutput) {
    const blockReason = candidate?.finishReason || data.promptFeedback?.blockReason || 'EmptyResponse';
    throw new Error(`Gemini AI returned no output (${blockReason}). Try selecting the question area again.`);
  }

  const parsed = parseAnswerFromText(textOutput, questionText);

  return {
    question: parsed.question || questionText || 'Question detected from screen',
    answer: parsed.answer,
    explanation: parsed.answerText || parsed.explanation || '',
    correctOption: parsed.answer,
    confidence: parsed.confidence,
    timings: {
      aiRequestMs,
      modelUsed: activeModel,
    } as any,
  };
}

/**
 * Direct minimal solver
 */
export async function solveWithGeminiDirect(
  options: GeminiApiOptions
): Promise<MinimalAnswerResponse & { aiRequestMs: number; modelUsed: string }> {
  const result = await analyzeImageWithGemini(options);
  return {
    answer: result.answer,
    answerText: result.explanation || result.answer,
    confidence: result.confidence || 0.95,
    question: result.question,
    aiRequestMs: result.timings?.aiRequestMs || 300,
    modelUsed: result.timings?.modelUsed || 'gemini-3.5-flash-lite',
  };
}
