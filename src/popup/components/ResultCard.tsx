import React, { useState } from 'react';
import {
  HelpCircle,
  Bot,
  CornerDownRight,
  Copy,
  Check,
  Image as ImageIcon,
  Sparkles,
} from 'lucide-react';
import { ScanResult } from '../../types/messages.js';

interface ResultCardProps {
  result: ScanResult | null;
  isLoading?: boolean;
}

export const ResultCard: React.FC<ResultCardProps> = ({
  result,
  isLoading = false,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (!result?.detectedAnswer) return;
    const textToCopy = `${result.correctOption ? `[${result.correctOption}] ` : ''}${result.detectedAnswer}\n\nExplanation:\n${result.explanation || ''}`;
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (isLoading) {
    return (
      <div className="results-container loading-state">
        <div className="result-card skeleton-card">
          <div className="skeleton-badge shimmer" />
          <div className="skeleton-line long shimmer" />
          <div className="skeleton-line medium shimmer" />
        </div>
        <div className="result-card skeleton-card">
          <div className="skeleton-badge shimmer" />
          <div className="skeleton-line long shimmer" />
          <div className="skeleton-line short shimmer" />
        </div>
      </div>
    );
  }

  return (
    <div className="results-container">
      {/* Detected Question Area */}
      <section className="result-card question-card" aria-label="Detected Question">
        <div className="card-header">
          <div className="card-badge question-badge">
            <HelpCircle size={14} />
            <span>Detected Question</span>
          </div>
          {result?.imageDataUrl && (
            <div className="thumbnail-badge" title="Image captured">
              <ImageIcon size={12} />
              <span>Preview</span>
            </div>
          )}
        </div>
        <div className="card-body">
          {result?.imageDataUrl && (
            <div className="image-preview-wrapper">
              <img
                src={result.imageDataUrl}
                alt="Captured screen region"
                className="cropped-preview-img"
              />
            </div>
          )}
          {result?.detectedQuestion ? (
            <p className="card-text question-text">{result.detectedQuestion}</p>
          ) : (
            <div className="placeholder-box">
              <CornerDownRight size={14} className="placeholder-arrow" />
              <p className="placeholder-text">
                No question detected yet. Click "Select & Scan Area" to crop a question on your screen.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Detected Answer Area */}
      <section className="result-card answer-card" aria-label="AI Answer">
        <div className="card-header">
          <div className="card-badge answer-badge">
            <Bot size={14} />
            <span>Gemini AI Answer</span>
          </div>
          {result?.detectedAnswer && (
            <button
              className={`copy-btn ${copied ? 'copied' : ''}`}
              onClick={handleCopy}
              title="Copy Answer & Explanation"
              type="button"
            >
              {copied ? <Check size={13} /> : <Copy size={13} />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          )}
        </div>
        <div className="card-body">
          {result?.detectedAnswer ? (
            <div className="answer-content">
              {result.correctOption && (
                <div className="correct-option-highlight">
                  <Sparkles size={14} />
                  <span>Correct Option: <strong>{result.correctOption}</strong></span>
                </div>
              )}
              <div className="answer-primary">
                <p className="card-text answer-text">{result.detectedAnswer}</p>
              </div>

              {result.explanation && (
                <div className="explanation-section">
                  <span className="explanation-title">Explanation:</span>
                  <p className="explanation-text">{result.explanation}</p>
                </div>
              )}
            </div>
          ) : (
            <div className="placeholder-box">
              <CornerDownRight size={14} className="placeholder-arrow" />
              <p className="placeholder-text">
                AI solution, correct option, and step-by-step reasoning will appear here.
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
