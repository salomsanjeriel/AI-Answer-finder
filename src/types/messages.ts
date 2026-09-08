/**
 * Performance metrics breakdown across pipeline stages
 */
export interface PerformanceBreakdown {
  captureMs: number;
  domExtractionMs?: number;
  imageProcessingMs: number;
  ocrInitMs?: number;
  ocrMs?: number;
  ocrProcessingMs?: number;
  questionParsingMs: number;
  backendRequestMs: number;
  aiRequestMs: number;
  responseParsingMs?: number;
  responseProcessingMs?: number;
  uiRenderingMs: number;
  totalMs?: number;
  totalLatencyMs?: number;
  imageDimensions?: { width: number; height: number };
  imageSizeBytes?: number;
  modelUsed?: string;
  promptSizeBytes?: number;
  responseSizeBytes?: number;
  isCached?: boolean;
  fastPathUsed?: boolean;
}

/**
 * Minimal answer model
 */
export interface MinimalAnswerResponse {
  answer: string;
  answerText: string;
  confidence: number;
  explanation?: string;
  question?: string;
}

/**
 * Message action types for extension communication
 */
export type ExtensionAction =
  | 'PING'
  | 'GET_STATUS'
  | 'START_SNIP'
  | 'CAPTURE_FULL_SCREEN'
  | 'SNIP_COMPLETED'
  | 'SNIP_CANCELLED'
  | 'ANALYZE_IMAGE'
  | 'ANALYZE_TEXT'
  | 'TOGGLE_AUTO_DETECT'
  | 'OPEN_PERSISTENT_HUD';

/**
 * Standard message interface passed across chrome.runtime and chrome.tabs
 */
export interface ExtensionMessage<T = unknown> {
  action: ExtensionAction;
  payload?: T;
  timestamp: number;
}

/**
 * Standard response format
 */
export interface ExtensionResponse<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
  timings?: PerformanceBreakdown;
}

/**
 * Area crop coordinates with optional extracted DOM text
 */
export interface CropArea {
  x: number;
  y: number;
  width: number;
  height: number;
  devicePixelRatio: number;
  extractedText?: string;
  extractedOptions?: string[];
  domExtractionMs?: number;
}

/**
 * Structured answer returned by Gemini
 */
export interface GeminiAnswerResponse {
  question: string;
  answer: string;
  explanation: string;
  options?: string[];
  correctOption?: string;
  confidence?: number;
  timings?: Partial<PerformanceBreakdown>;
  promptSizeBytes?: number;
  responseSizeBytes?: number;
}

/**
 * Scan state model stored in memory / storage
 */
export interface ScanResult {
  detectedQuestion: string | null;
  detectedAnswer: string | null;
  explanation: string | null;
  correctOption?: string | null;
  confidence?: number;
  imageDataUrl?: string | null;
  timestamp: number;
  timings?: PerformanceBreakdown;
}
