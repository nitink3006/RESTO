import React from 'react';

/**
 * Universal Branded Loader for RestoOS
 * Props:
 *  - fullscreen: boolean (renders full-viewport centered screen)
 *  - label: string (optional heading, e.g. 'RestoOS' or restaurant name)
 *  - sublabel: string (optional short status text)
 *  - compact: boolean (smaller inline version for panels/modals)
 */
export default function PageLoader({ fullscreen = false, label = '', sublabel = 'Loading...', compact = false }) {
  const ringSize = compact ? 36 : fullscreen ? 58 : 48;
  const markSize = compact ? 18 : fullscreen ? 28 : 24;

  const content = (
    <div
      className="universal-loader"
      role="status"
      aria-live="polite"
      aria-label={sublabel || 'Loading'}
      style={{ padding: compact ? '28px 16px' : fullscreen ? '24px' : '64px 20px' }}
    >
      <div className="universal-loader-orb" style={{ width: ringSize, height: ringSize }}>
        <div className="universal-loader-ring" />
        <div className="universal-loader-ring secondary" />
        <div
          className="universal-loader-mark"
          style={{
            width: markSize,
            height: markSize,
            fontSize: compact ? '0.68rem' : fullscreen ? '0.92rem' : '0.82rem'
          }}
        >
          R
        </div>
      </div>

      {label && (
        <div className="universal-loader-title" style={{ fontSize: fullscreen ? '1.05rem' : '0.92rem' }}>
          {label}
        </div>
      )}

      {sublabel && (
        <div className="universal-loader-sub">
          {sublabel}
        </div>
      )}

      {!compact && (
        <div className="universal-loader-track">
          <div className="universal-loader-bar" />
        </div>
      )}
    </div>
  );

  if (fullscreen) {
    return <div className="universal-loader-screen">{content}</div>;
  }

  return content;
}

