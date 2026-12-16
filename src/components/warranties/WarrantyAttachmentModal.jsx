
import { useEffect } from 'react';
import { resolveAttachmentDataUrl } from '../../services/api.js';

export default function WarrantyAttachmentModal({
  isOpen,
  onClose,
  attachment,
  productName
}) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen || !attachment) return null;

  const isImage = attachment.type?.startsWith('image/') || /\.(jpe?g|png|webp|gif)$/i.test(attachment.name || '');
  const isPdf = attachment.type === 'application/pdf' || /\.pdf$/i.test(attachment.name || '');
  const attachmentUrl = resolveAttachmentDataUrl(attachment);

  const handleOpenInNewTab = () => {
    if (attachmentUrl) {
      const win = window.open();
      if (win) {
        if (isImage) {
          win.document.write(`<img src="${attachmentUrl}" style="max-width: 100%; height: auto; display: block; margin: 20px auto; border-radius: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.15);" />`);
        } else {
          win.location.href = attachmentUrl;
        }
      }
    }
  };

  const formatFileSize = (bytes) => {
    if (!bytes) return '';
    const kb = (bytes / 1024).toFixed(1);
    return `${kb} KB`;
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div
        className="modal-card"
        style={{ maxWidth: '640px', width: '92%', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <span style={{
              display: 'inline-block',
              fontSize: '11px',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              color: 'var(--color-accent-gold)',
              marginBottom: '2px'
            }}>
              {isPdf ? '📄 PDF Document' : isImage ? '🖼️ Scanned Card / Receipt' : '📎 Warranty Attachment'}
            </span>
            <h3 className="modal-title" style={{ fontSize: '16px', margin: 0 }}>
              {attachment.name || 'Warranty Document'}
            </h3>
            {productName && (
              <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                Attached to: <strong>{productName}</strong>
              </p>
            )}
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Close document preview"
          >
            ✕
          </button>
        </div>

        <div className="modal-body" style={{
          padding: '16px 24px',
          overflowY: 'auto',
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          backgroundColor: '#faf9f5'
        }}>
          {isImage && attachmentUrl ? (
            <div style={{ width: '100%', textAlign: 'center', margin: 'auto' }}>
              <img
                src={attachmentUrl}
                alt={attachment.name || 'Warranty document preview'}
                style={{
                  maxWidth: '100%',
                  maxHeight: '420px',
                  borderRadius: 'var(--radius-card)',
                  border: '1px solid var(--color-border)',
                  boxShadow: 'var(--shadow-card)'
                }}
              />
            </div>
          ) : isPdf && attachmentUrl ? (
            <div style={{ width: '100%', height: '400px' }}>
              <iframe
                src={attachmentUrl}
                title={attachment.name || 'PDF Preview'}
                style={{
                  width: '100%',
                  height: '100%',
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-card)'
                }}
              />
            </div>
          ) : (
            <div style={{
              textAlign: 'center',
              padding: '40px 20px',
              backgroundColor: 'var(--color-surface)',
              borderRadius: 'var(--radius-card)',
              border: '1px solid var(--color-border)',
              width: '100%'
            }}>
              <div style={{ fontSize: '42px', marginBottom: '10px' }}>🛡️</div>
              <h4 style={{ margin: '0 0 6px 0', fontSize: '15px' }}>{attachment.name}</h4>
              <p style={{ margin: 0, fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                {formatFileSize(attachment.size)} • {attachment.type || 'Document'}
              </p>
              <p style={{ marginTop: '12px', fontSize: '11.5px', color: 'var(--color-text-muted)' }}>
                Warranty document is securely linked to this product record.
              </p>
            </div>
          )}
        </div>

        <div className="modal-footer" style={{
          padding: '12px 24px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderTop: '1px solid var(--color-border)'
        }}>
          <div style={{ fontSize: '11.5px', color: 'var(--color-text-muted)' }}>
            {attachment.size ? formatFileSize(attachment.size) : 'Attached Document'}
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            {attachmentUrl && (
              <button
                type="button"
                className="btn-secondary"
                onClick={handleOpenInNewTab}
                style={{ fontSize: '12px', padding: '6px 14px' }}
              >
                ↗ Open in New Tab
              </button>
            )}
            <button
              type="button"
              className="btn-primary"
              onClick={onClose}
              style={{ fontSize: '12px', padding: '6px 16px' }}
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
