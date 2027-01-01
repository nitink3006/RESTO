import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AlertTriangle, Trash2, HelpCircle, X } from 'lucide-react';

const ConfirmContext = createContext(null);

export function ConfirmProvider({ children }) {
  const [dialog, setDialog] = useState(null);

  const confirm = useCallback((options) => {
    const config = typeof options === 'string'
      ? { message: options }
      : (options || {});
    return new Promise((resolve) => {
      setDialog({
        title: config.title || 'Please confirm',
        message: config.message || 'Are you sure you want to continue?',
        confirmText: config.confirmText || 'Confirm',
        cancelText: config.cancelText || 'Cancel',
        variant: config.variant || 'danger',
        resolve,
      });
    });
  }, []);

  const handleClose = useCallback((result) => {
    setDialog((current) => {
      if (current?.resolve) current.resolve(result);
      return null;
    });
  }, []);

  useEffect(() => {
    if (!dialog) return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose(false);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleClose(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialog, handleClose]);

  const iconStyle = dialog?.variant === 'danger'
    ? { background: 'var(--danger-bg)', color: 'var(--danger)', border: '1px solid var(--danger-border)' }
    : dialog?.variant === 'warning'
      ? { background: 'var(--warning-bg)', color: 'var(--warning)', border: '1px solid var(--warning-border)' }
      : { background: 'var(--accent-glow)', color: 'var(--accent)', border: '1px solid var(--accent-border)' };

  const Icon = dialog?.variant === 'danger'
    ? Trash2
    : dialog?.variant === 'warning'
      ? AlertTriangle
      : HelpCircle;

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {dialog && (
        <div
          className="modal-overlay"
          style={{ zIndex: 10000 }}
          onClick={() => handleClose(false)}
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
          aria-describedby="confirm-dialog-desc"
        >
          <div
            className="modal"
            style={{ maxWidth: 420, padding: 24 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, marginBottom: 20 }}>
              <div style={{
                width: 42, height: 42, borderRadius: 11, flexShrink: 0,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                ...iconStyle
              }}>
                <Icon size={20} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <h3 id="confirm-dialog-title" style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: 4 }}>
                  {dialog.title}
                </h3>
                <p id="confirm-dialog-desc" style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  {dialog.message}
                </p>
              </div>
              <button
                type="button"
                className="btn-icon sm"
                onClick={() => handleClose(false)}
                aria-label="Close dialog"
              >
                <X size={16} />
              </button>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => handleClose(false)}
              >
                {dialog.cancelText}
              </button>
              <button
                type="button"
                className={`btn ${dialog.variant === 'danger' ? 'btn-danger' : dialog.variant === 'warning' ? 'btn-warning' : 'btn-primary'}`}
                onClick={() => handleClose(true)}
                autoFocus
              >
                {dialog.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) {
    throw new Error('useConfirm must be used inside a ConfirmProvider');
  }
  return ctx;
}

