
import { useEffect } from 'react';
import { resolveAttachmentDataUrl } from '../../services/api';
import './AttachmentViewerModal.css';

export default function AttachmentViewerModal({
  isOpen,
  onClose,
  attachment,
  appointmentTitle
}) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !attachment) return null;

  const isImage = attachment.type?.startsWith('image/') || /\.(jpe?g|png|webp|gif)$/i.test(attachment.name || '');
  const isPdf = attachment.type === 'application/pdf' || /\.pdf$/i.test(attachment.name || '');
  const attachmentUrl = resolveAttachmentDataUrl(attachment);

  const handleOpenInNewTab = () => {
    if (attachmentUrl) {
      const win = window.open();
      if (win) {
        if (isImage) {
          win.document.write(`<img src="${attachmentUrl}" style="max-width: 100%; height: auto; display: block; margin: 20px auto;" />`);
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
    <div className="attachment-modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="attachment-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="attachment-modal-header">
          <div className="attachment-title-group">
            <span className="attachment-badge">
              {isPdf ? '📄 PDF Document' : isImage ? '🖼️ Image Slip' : '📎 Attachment'}
            </span>
            <h3 className="attachment-filename">{attachment.name || 'Appointment Document'}</h3>
            {appointmentTitle && (
              <p className="attachment-meta-appt">Linked to: {appointmentTitle}</p>
            )}
          </div>
          <button
            type="button"
            className="attachment-close-btn"
            onClick={onClose}
            aria-label="Close attachment preview"
          >
            ✕
          </button>
        </div>

        <div className="attachment-modal-body">
          {isImage && attachmentUrl ? (
            <div className="attachment-image-container">
              <img
                src={attachmentUrl}
                alt={attachment.name || 'Appointment document preview'}
                className="attachment-preview-img"
              />
            </div>
          ) : isPdf && attachmentUrl ? (
            <div className="attachment-pdf-container">
              <iframe
                src={attachmentUrl}
                title={attachment.name || 'PDF Preview'}
                className="attachment-pdf-frame"
              />
            </div>
          ) : (
            <div className="attachment-fallback-card">
              <div className="attachment-fallback-icon">📄</div>
              <h4>{attachment.name}</h4>
              <p>{formatFileSize(attachment.size)} • {attachment.type || 'Document'}</p>
              <p className="attachment-fallback-hint">
                Document data is safely attached to this appointment.
              </p>
            </div>
          )}
        </div>

        <div className="attachment-modal-footer">
          <div className="attachment-info-pill">
            <span>{attachment.name}</span>
            {attachment.size && <span>• {formatFileSize(attachment.size)}</span>}
          </div>
          <div className="attachment-footer-actions">
            {attachmentUrl && (
              <button
                type="button"
                className="btn-secondary"
                onClick={handleOpenInNewTab}
                style={{ fontSize: '12px', padding: '6px 12px' }}
              >
                ↗ Open in New Tab
              </button>
            )}
            <button
              type="button"
              className="btn-primary"
              onClick={onClose}
              style={{ fontSize: '12px', padding: '6px 14px' }}
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
