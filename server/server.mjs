import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

// Simple .env file loader for zero-dependency environment config
function loadEnv() {
  const envPath = path.join(rootDir, '.env');
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, 'utf-8').split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx !== -1) {
        const key = trimmed.slice(0, eqIdx).trim();
        let val = trimmed.slice(eqIdx + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        if (!process.env[key]) {
          process.env[key] = val;
        }
      }
    }
  }
}

loadEnv();

const PORT = parseInt(process.env.PORT || '3001', 10);
// Configurable model name through environment variable (default: gemini-3.5-flash-lite)
const DEFAULT_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const API_KEY = (process.env.GEMINI_API_KEY || '').trim();

function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

function sendJson(res, statusCode, data) {
  setCorsHeaders(res);
  res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

function extractTextFromParts(candidate) {
  if (!candidate?.content?.parts) return '';
  const parts = candidate.content.parts;
  const nonThoughtTexts = parts
    .filter((p) => p.text && !p.thought)
    .map((p) => p.text);

  if (nonThoughtTexts.length > 0) {
    return nonThoughtTexts.join('\n').trim();
  }

  return parts
    .map((p) => p.text)
    .filter(Boolean)
    .join('\n')
    .trim();
}

function parseAnswerFromText(rawText, questionText) {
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
      explanation: parsed.explanation || parsed.answerText || '',
    };
  } catch {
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
 * Handle POST /api/solve
 */
async function handleSolve(body, res) {
  const tStart = performance.now();
  let selectedModel = (body.model || process.env.GEMINI_MODEL || DEFAULT_MODEL).trim();
  let cleanModel = selectedModel.replace(/^models\//, '');
  // Auto-upgrade deprecated models to currently active model
  if (cleanModel === 'gemini-2.5-flash-lite' || cleanModel.includes('1.5')) {
    cleanModel = (process.env.GEMINI_MODEL || DEFAULT_MODEL).replace(/^models\//, '');
  }

  // API Key remains server-side
  const apiKey = (process.env.GEMINI_API_KEY || body.apiKey || API_KEY).trim();

  if (!apiKey) {
    return sendJson(res, 400, {
      success: false,
      error: 'GEMINI_API_KEY is not configured on the backend server. Please set GEMINI_API_KEY in .env or environment.',
    });
  }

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

  const parts = [{ text: prompt }];

  if (body.imageDataUrl) {
    const match = body.imageDataUrl.match(/^data:(image\/[a-zA-Z]+);base64,(.+)$/);
    if (match) {
      parts.push({
        inlineData: {
          mimeType: match[1],
          data: match[2],
        },
      });
    }
  }

  if (body.questionText) {
    parts.push({
      text: `Question:\n${body.questionText}\n`,
    });
  }

  const requestBody = {
    contents: [{ parts }],
    generationConfig: {
      temperature: 0.1,
      maxOutputTokens: 512,
    },
  };

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${cleanModel}:generateContent?key=${apiKey}`;

  try {
    const geminiRes = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody),
    });

    const aiRequestMs = Math.round(performance.now() - tStart);

    // If model is unavailable or request failed, report actual Gemini API error
    if (!geminiRes.ok) {
      let actualError = `Gemini API returned HTTP ${geminiRes.status} (${geminiRes.statusText})`;
      let errorData = null;
      try {
        errorData = await geminiRes.json();
        if (errorData?.error?.message) {
          actualError = errorData.error.message;
        }
      } catch {
        const raw = await geminiRes.text().catch(() => '');
        if (raw) actualError = raw;
      }

      console.error(`[Backend API Error] Model "${cleanModel}" failed with status ${geminiRes.status}:`, actualError);
      return sendJson(res, geminiRes.status, {
        success: false,
        error: actualError,
        status: geminiRes.status,
        model: cleanModel,
        details: errorData,
      });
    }

    const data = await geminiRes.json();
    const candidate = data.candidates?.[0];
    let textOutput = extractTextFromParts(candidate);

    if (!textOutput && data.candidates && data.candidates.length > 1) {
      for (let i = 1; i < data.candidates.length; i++) {
        textOutput = extractTextFromParts(data.candidates[i]);
        if (textOutput) break;
      }
    }

    if (!textOutput) {
      const blockReason = candidate?.finishReason || data.promptFeedback?.blockReason || 'EmptyResponse';
      return sendJson(res, 500, {
        success: false,
        error: `Gemini AI returned no output (${blockReason}). Try selecting the question area again.`,
      });
    }

    const parsed = parseAnswerFromText(textOutput, body.questionText);

    return sendJson(res, 200, {
      success: true,
      data: {
        question: parsed.question || body.questionText || 'Question detected from screen',
        answer: parsed.answer,
        answerText: parsed.answerText,
        explanation: parsed.explanation,
        correctOption: parsed.answer,
        confidence: parsed.confidence,
        timings: {
          aiRequestMs,
          modelUsed: cleanModel,
        },
      },
    });
  } catch (networkErr) {
    const errorMsg = networkErr instanceof Error ? networkErr.message : 'Unknown network error';
    console.error('[Backend Network Error]:', errorMsg);
    return sendJson(res, 502, {
      success: false,
      error: `Network error connecting to Gemini API: ${errorMsg}`,
    });
  }
}

const server = http.createServer((req, res) => {
  setCorsHeaders(res);

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const parsedUrl = new URL(req.url, `http://localhost:${PORT}`);

  if (req.method === 'GET' && (parsedUrl.pathname === '/api/health' || parsedUrl.pathname === '/health')) {
    return sendJson(res, 200, {
      status: 'ok',
      configuredModel: process.env.GEMINI_MODEL || DEFAULT_MODEL,
      hasApiKey: Boolean((process.env.GEMINI_API_KEY || '').trim()),
    });
  }

  if (req.method === 'POST' && parsedUrl.pathname === '/api/solve') {
    let bodyData = '';
    req.on('data', (chunk) => {
      bodyData += chunk;
      // Protect against gigantic payloads (> 15MB)
      if (bodyData.length > 15 * 1024 * 1024) {
        req.destroy();
      }
    });

    req.on('end', async () => {
      try {
        const body = JSON.parse(bodyData || '{}');
        await handleSolve(body, res);
      } catch (err) {
        sendJson(res, 400, {
          success: false,
          error: 'Invalid JSON request body',
        });
      }
    });
    return;
  }

  sendJson(res, 404, { success: false, error: 'Endpoint not found' });
});

server.listen(PORT, () => {
  console.log(`[AI Answer Finder Backend] Server running at http://localhost:${PORT}`);
  console.log(`[AI Answer Finder Backend] Fast model configured: ${process.env.GEMINI_MODEL || DEFAULT_MODEL}`);
  console.log(`[AI Answer Finder Backend] Server-side API key configured: ${Boolean((process.env.GEMINI_API_KEY || '').trim()) ? 'YES' : 'NO (set in .env)'}`);
});
