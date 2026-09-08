import React from 'react';
import { Info, CheckCircle2, AlertCircle } from 'lucide-react';

export type StatusType = 'idle' | 'info' | 'success' | 'warning';

interface StatusBannerProps {
  type?: StatusType;
  message: string;
}

export const StatusBanner: React.FC<StatusBannerProps> = ({
  type = 'info',
  message,
}) => {
  const getIcon = () => {
    switch (type) {
      case 'success':
        return <CheckCircle2 className="status-icon" size={16} />;
      case 'warning':
        return <AlertCircle className="status-icon" size={16} />;
      case 'info':
      case 'idle':
      default:
        return <Info className="status-icon" size={16} />;
    }
  };

  return (
    <div id="status-area" className={`status-banner status-${type}`}>
      <div className="status-icon-wrapper">{getIcon()}</div>
      <div className="status-content">
        <span className="status-label">Status</span>
        <p className="status-message">{message}</p>
      </div>
    </div>
  );
};
