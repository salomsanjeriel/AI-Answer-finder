import React, { useState, useEffect } from 'react';
import { Header } from './components/Header.js';
import { ScanButton } from './components/ScanButton.js';
import { StatusBanner, StatusType } from './components/StatusBanner.js';
import { ResultCard } from './components/ResultCard.js';
import { SettingsModal } from './components/SettingsModal.js';
import {
  getGeminiApiKey,
  getLastScanResult,
  STORAGE_KEYS,
} from '../utils/storage.js';
import { sendRuntimeMessage } from '../utils/messaging.js';
import { ScanResult } from '../types/messages.js';
import { Layers } from 'lucide-react';
import './Popup.css';

export const Popup: React.FC = () => {
  const [hasApiKey, setHasApiKey] = useState<boolean>(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [loadingStep, setLoadingStep] = useState<string>('Processing...');
  const [statusMessage, setStatusMessage] = useState<string>(
    'Ready. Click "Select & Scan Area" (or press Alt + S).'
  );
  const [statusType, setStatusType] = useState<StatusType>('idle');
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);

  useEffect(() => {
    checkApiKey();
    loadCachedResult();

    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
      const listener = (changes: { [key: string]: chrome.storage.StorageChange }) => {
        if (changes[STORAGE_KEYS.LAST_SCAN_RESULT]?.newValue) {
          setScanResult(changes[STORAGE_KEYS.LAST_SCAN_RESULT].newValue);
          setIsLoading(false);
          setStatusType('success');
          setStatusMessage('Analysis complete!');
        }
        if (changes[STORAGE_KEYS.GEMINI_API_KEY]) {
          checkApiKey();
        }
      };
      chrome.storage.onChanged.addListener(listener);
      return () => chrome.storage.onChanged.removeListener(listener);
    }
  }, []);

  const checkApiKey = async () => {
    const key = await getGeminiApiKey();
    let exists = Boolean(key && key.trim().length > 0);
    if (!exists) {
      try {
        const res = await fetch('http://localhost:3001/api/health');
        if (res.ok) {
          const info = await res.json();
          if (info.hasApiKey) {
            exists = true;
          }
        }
      } catch {
        // Backend offline
      }
    }
    setHasApiKey(exists);
    if (!exists) {
      setStatusType('warning');
      setStatusMessage('Set GEMINI_API_KEY in server .env or in extension Settings (⚙️).');
    }
  };

  const hasAccessKey = async (): Promise<boolean> => {
    const key = await getGeminiApiKey();
    if (key && key.trim().length > 0) return true;
    try {
      const res = await fetch('http://localhost:3001/api/health');
      if (res.ok) {
        const info = await res.json();
        if (info.hasApiKey) return true;
      }
    } catch {
      // Backend offline
    }
    return false;
  };

  const loadCachedResult = async () => {
    const cached = await getLastScanResult();
    if (cached) {
      setScanResult(cached);
    }
  };

  const handleSnipScan = async () => {
    const authorized = await hasAccessKey();
    if (!authorized) {
      setIsSettingsOpen(true);
      setStatusType('warning');
      setStatusMessage('Please configure GEMINI_API_KEY on server or in Settings.');
      return;
    }

    await sendRuntimeMessage('START_SNIP');
    setTimeout(() => {
      window.close();
    }, 200);
  };

  const handleLaunchHud = async () => {
    await sendRuntimeMessage('OPEN_PERSISTENT_HUD');
    setTimeout(() => {
      window.close();
    }, 200);
  };

  const handleFullScan = async () => {
    const authorized = await hasAccessKey();
    if (!authorized) {
      setIsSettingsOpen(true);
      return;
    }

    setIsLoading(true);
    setLoadingStep('Analyzing...');
    setStatusType('info');
    setStatusMessage('Capturing & analyzing screen...');

    try {
      const response = await sendRuntimeMessage<unknown, ScanResult>('CAPTURE_FULL_SCREEN');
      if (response.success && response.data) {
        setScanResult(response.data);
        setStatusType('success');
        setStatusMessage('AI Answer generated!');
      } else {
        setStatusType('warning');
        setStatusMessage(response.message || 'Failed to analyze.');
      }
    } catch (err) {
      setStatusType('warning');
      setStatusMessage(err instanceof Error ? err.message : 'Error during capture.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="popup-container">
      <Header
        hasApiKey={hasApiKey}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      <main className="popup-main">
        <section className="action-section">
          <ScanButton
            onSnipScan={handleSnipScan}
            onFullScan={handleFullScan}
            isLoading={isLoading}
            loadingStep={loadingStep}
          />
          <button
            type="button"
            className="hud-launcher-btn"
            onClick={handleLaunchHud}
            title="Keep a persistent floating widget on your webpage"
          >
            <Layers size={14} />
            <span>Pin Floating AI Widget on Page</span>
          </button>
        </section>

        <section className="status-section">
          <StatusBanner type={statusType} message={statusMessage} />
        </section>

        <section className="results-section">
          <ResultCard result={scanResult} isLoading={isLoading} />
        </section>
      </main>

      <footer className="popup-footer">
        <span>Shortcut: <strong>Alt + S</strong> &bull; Powered by Gemini 3.5 Flash Lite</span>
      </footer>

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onSaved={() => {
          checkApiKey();
          setStatusType('success');
          setStatusMessage('Gemini API Key saved! Ready to scan.');
        }}
      />
    </div>
  );
};
