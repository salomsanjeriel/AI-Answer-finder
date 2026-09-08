import { ExtensionAction, ExtensionMessage, ExtensionResponse } from '../types/messages.js';

/**
 * Send a typed message to the background service worker or active tab
 */
export async function sendRuntimeMessage<T = unknown, R = unknown>(
  action: ExtensionAction,
  payload?: T
): Promise<ExtensionResponse<R>> {
  if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.sendMessage) {
    return {
      success: false,
      message: 'Chrome extension runtime not available (running in browser/mock environment).',
    };
  }

  const message: ExtensionMessage<T> = {
    action,
    payload,
    timestamp: Date.now(),
  };

  try {
    const response: ExtensionResponse<R> = await chrome.runtime.sendMessage(message);
    return response || { success: true };
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : 'Unknown error occurred while sending message',
    };
  }
}
