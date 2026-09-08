import React from 'react';
import { Crop, Monitor, Loader2 } from 'lucide-react';

interface ScanButtonProps {
  onSnipScan: () => void;
  onFullScan: () => void;
  isLoading?: boolean;
  loadingStep?: string;
}

export const ScanButton: React.FC<ScanButtonProps> = ({
  onSnipScan,
  onFullScan,
  isLoading = false,
  loadingStep,
}) => {
  return (
    <div className="scan-actions-group">
      <button
        id="scan-screen-btn"
        className={`scan-button primary ${isLoading ? 'loading' : ''}`}
        onClick={onSnipScan}
        disabled={isLoading}
        type="button"
      >
        <div className="button-glow-overlay" />
        {isLoading ? (
          <Loader2 className="button-icon spinner" size={18} />
        ) : (
          <Crop className="button-icon" size={18} />
        )}
        <span className="button-text">
          {isLoading ? loadingStep || 'Scanning...' : 'Select & Scan Area'}
        </span>
      </button>

      <button
        className="scan-button secondary"
        onClick={onFullScan}
        disabled={isLoading}
        title="Capture entire visible tab"
        type="button"
      >
        <Monitor size={15} />
        <span>Full Tab</span>
      </button>
    </div>
  );
};
