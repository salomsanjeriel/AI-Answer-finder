import { ScanResult } from '../types/messages.js';

export const STORAGE_KEYS = {
  GEMINI_API_KEY: 'gemini_api_key',
  GEMINI_MODEL: 'gemini_model',
  LAST_SCAN_RESULT: 'last_scan_result',
} as const;

export const DEFAULT_MODEL = 'gemini-3.5-flash-lite';

/**
 * Retrieve Gemini API key from local storage
 */
export async function getGeminiApiKey(): Promise<string | null> {
  if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) {
    return localStorage.getItem(STORAGE_KEYS.GEMINI_API_KEY);
  }
  const result = await chrome.storage.local.get([STORAGE_KEYS.GEMINI_API_KEY]);
  return result[STORAGE_KEYS.GEMINI_API_KEY] || null;
}

/**
 * Save Gemini API key to local storage
 */
export async function setGeminiApiKey(apiKey: string): Promise<void> {
  if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) {
    localStorage.setItem(STORAGE_KEYS.GEMINI_API_KEY, apiKey);
    return;
  }
  await chrome.storage.local.set({ [STORAGE_KEYS.GEMINI_API_KEY]: apiKey.trim() });
}

/**
 * Retrieve chosen Gemini model (with automatic migration of obsolete models)
 */
export async function getGeminiModel(): Promise<string> {
  let stored: string | null = null;
  if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) {
    stored = localStorage.getItem(STORAGE_KEYS.GEMINI_MODEL);
  } else {
    const result = await chrome.storage.local.get([STORAGE_KEYS.GEMINI_MODEL]);
    stored = result[STORAGE_KEYS.GEMINI_MODEL] || null;
  }

  // Automatically migrate deprecated/obsolete models (such as gemini-1.5-flash and gemini-2.5-flash-lite) to gemini-3.5-flash-lite
  if (!stored || stored.includes('1.5') || stored.includes('2.5-flash-lite') || stored === 'gemini-2.5-flash-lite') {
    await setGeminiModel(DEFAULT_MODEL);
    return DEFAULT_MODEL;
  }

  return stored;
}

/**
 * Save chosen Gemini model
 */
export async function setGeminiModel(model: string): Promise<void> {
  if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) {
    localStorage.setItem(STORAGE_KEYS.GEMINI_MODEL, model);
    return;
  }
  await chrome.storage.local.set({ [STORAGE_KEYS.GEMINI_MODEL]: model });
}

/**
 * Save last scan result
 */
export async function saveLastScanResult(result: ScanResult): Promise<void> {
  if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) {
    localStorage.setItem(STORAGE_KEYS.LAST_SCAN_RESULT, JSON.stringify(result));
    return;
  }
  await chrome.storage.local.set({ [STORAGE_KEYS.LAST_SCAN_RESULT]: result });
}

/**
 * Get last scan result
 */
export async function getLastScanResult(): Promise<ScanResult | null> {
  if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) {
    const data = localStorage.getItem(STORAGE_KEYS.LAST_SCAN_RESULT);
    return data ? JSON.parse(data) : null;
  }
  const result = await chrome.storage.local.get([STORAGE_KEYS.LAST_SCAN_RESULT]);
  return result[STORAGE_KEYS.LAST_SCAN_RESULT] || null;
}
