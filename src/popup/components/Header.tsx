import React from 'react';
import { Sparkles, Settings, KeyRound } from 'lucide-react';

interface HeaderProps {
  hasApiKey: boolean;
  onOpenSettings: () => void;
}

export const Header: React.FC<HeaderProps> = ({ hasApiKey, onOpenSettings }) => {
  return (
    <header className="popup-header">
      <div className="header-brand">
        <div className="header-icon-badge">
          <Sparkles className="icon-sparkle" size={18} />
        </div>
        <div className="header-text">
          <h1 className="header-title">AI Answer Finder</h1>
          <p className="header-subtitle">Gemini Vision Assistant</p>
        </div>
      </div>
      <div className="header-actions">
        <button
          className={`header-status-pill ${hasApiKey ? 'configured' : 'needs-key'}`}
          onClick={onOpenSettings}
          title={hasApiKey ? 'Gemini API Configured' : 'Configure Gemini API Key'}
          type="button"
        >
          <KeyRound size={12} />
          <span>{hasApiKey ? 'Gemini Active' : 'Set Key'}</span>
        </button>
        <button
          className="settings-icon-btn"
          onClick={onOpenSettings}
          aria-label="Settings"
          title="Settings"
          type="button"
        >
          <Settings size={16} />
        </button>
      </div>
    </header>
  );
};
