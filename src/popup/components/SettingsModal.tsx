import React, { useState, useEffect } from 'react';
import { Key, ExternalLink, Save, X, Eye, EyeOff, CheckCircle, Cpu } from 'lucide-react';
import {
  getGeminiApiKey,
  setGeminiApiKey,
  getGeminiModel,
  setGeminiModel,
} from '../../utils/storage.js';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  onSaved,
}) => {
  const [apiKey, setApiKey] = useState('');
  const [model, setModel] = useState('gemini-3.5-flash-lite');
  const [showKey, setShowKey] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

  useEffect(() => {
    if (isOpen) {
      getGeminiApiKey().then((k) => setApiKey(k || ''));
      getGeminiModel().then((m) => setModel(m || 'gemini-3.5-flash-lite'));
      setIsSaved(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await setGeminiApiKey(apiKey.trim());
    await setGeminiModel(model);
    setIsSaved(true);
    setTimeout(() => {
      onSaved();
      onClose();
    }, 600);
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content" role="dialog" aria-labelledby="settings-title">
        <div className="modal-header">
          <div className="modal-title-group">
            <Key size={18} className="modal-icon" />
            <h2 id="settings-title" className="modal-title">Gemini AI Settings</h2>
          </div>
          <button className="modal-close-btn" onClick={onClose} type="button" aria-label="Close settings">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSave} className="modal-form">
          <div className="form-group">
            <label htmlFor="gemini-api-key" className="form-label">
              <span>Google Gemini API Key</span>
              <a
                href="https://aistudio.google.com/app/apikey"
                target="_blank"
                rel="noreferrer"
                className="form-link"
              >
                <span>Get Free Key</span>
                <ExternalLink size={12} />
              </a>
            </label>
            <div className="input-with-icon">
              <input
                id="gemini-api-key"
                type={showKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="AIzaSy..."
                className="text-input"
                autoComplete="off"
                spellCheck="false"
              />
              <button
                type="button"
                className="toggle-eye-btn"
                onClick={() => setShowKey(!showKey)}
                aria-label={showKey ? 'Hide key' : 'Show key'}
              >
                {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
            <p className="form-hint">
              Your API key is securely stored in your local browser storage.
            </p>
          </div>

          <div className="form-group">
            <label htmlFor="gemini-model" className="form-label">
              <span className="flex-inline">
                <Cpu size={14} style={{ marginRight: '4px' }} />
                Gemini Model
              </span>
            </label>
            <select
              id="gemini-model"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="select-input"
            >
              <option value="gemini-3.5-flash-lite">Gemini 3.5 Flash Lite (Recommended - Ultra Fast)</option>
              <option value="gemini-2.5-flash">Gemini 2.5 Flash</option>
              <option value="gemini-2.0-flash">Gemini 2.0 Flash</option>
            </select>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              {isSaved ? (
                <>
                  <CheckCircle size={15} />
                  <span>Saved!</span>
                </>
              ) : (
                <>
                  <Save size={15} />
                  <span>Save Settings</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
