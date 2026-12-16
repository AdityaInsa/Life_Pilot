import { useEffect } from 'react';
import './CentralDocPreviewModal.css';
import { CATEGORY_ICONS } from '../../utils/centralDocumentRegistry.js';
import { resolveAttachmentDataUrl } from '../../services/api.js';

export default function CentralDocPreviewModal({ isOpen, doc, onClose }) {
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

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !doc) return null;

  const attachment = doc.fileAttachment;
  const attachmentUrl = resolveAttachmentDataUrl(attachment);
  const isPdf =
    (attachment?.type && attachment.type.includes('pdf')) ||
    (attachment?.name && attachment.name.toLowerCase().endsWith('.pdf'));
  const isImage =
    (attachment?.type && attachment.type.startsWith('image/')) ||
    (attachment?.name && /\.(jpg|jpeg|png|webp|gif|svg)$/i.test(attachment.name));

  const handleOpenInNewTab = () => {
    if (!attachmentUrl) return;
    try {
      const win = window.open();
      if (win) {
        if (isPdf) {
          win.document.write(
            `<!DOCTYPE html><html><head><title>${attachment.name || doc.name}</title><style>body,html{margin:0;padding:0;height:100%;overflow:hidden;}</style></head><body><iframe src="${attachmentUrl}" frameborder="0" style="border:0;width:100%;height:100%;" allowfullscreen></iframe></body></html>`
          );
        } else {
          win.document.write(
            `<!DOCTYPE html><html><head><title>${attachment.name || doc.name}</title><style>body{margin:0;background:#18181b;display:flex;align-items:center;justify-content:center;height:100vh;}</style></head><body><img src="${attachmentUrl}" style="max-width:95%;max-height:95%;object-fit:contain;border-radius:6px;box-shadow:0 10px 25px rgba(0,0,0,0.5);" alt="${attachment.name || 'Preview'}" /></body></html>`
          );
        }
      } else {
        window.open(attachmentUrl, '_blank');
      }
    } catch {
      window.open(attachmentUrl, '_blank');
    }
  };

  const categoryIcon = CATEGORY_ICONS[doc.category] || '📄';

  return (
    <div className="doc-preview-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="doc-preview-container" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <header className="doc-preview-header">
          <div className="doc-preview-title-block">
            <div className="doc-preview-title-row">
              <span className="doc-preview-cat-icon">{categoryIcon}</span>
              <h2 className="doc-preview-title">{doc.name}</h2>
            </div>
            <p className="doc-preview-subtitle">
              {attachment?.name ? `Attachment: ${attachment.name}` : `Category: ${doc.category}`}
              {attachment?.size ? ` • ${(attachment.size / 1024).toFixed(1)} KB` : ''}
              {` • Source: ${doc.sourceModule || 'Documents'}`}
            </p>
          </div>
          <div className="doc-preview-header-actions">
            {attachmentUrl && (
              <button
                type="button"
                className="btn-secondary doc-preview-open-btn"
                onClick={handleOpenInNewTab}
                title="Open in a new tab / window"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                  <polyline points="15 3 21 3 21 9"></polyline>
                  <line x1="10" y1="14" x2="21" y2="3"></line>
                </svg>
                Open in Tab
              </button>
            )}
            <button
              type="button"
              className="doc-preview-close-btn"
              onClick={onClose}
              aria-label="Close Preview"
            >
              ✕
            </button>
          </div>
        </header>

        {/* Content Body */}
        <div className="doc-preview-body">
          {/* Main Visual Preview Area */}
          <div className="doc-preview-display">
            {attachmentUrl ? (
              isPdf ? (
                <div className="doc-preview-iframe-wrapper">
                  <iframe
                    src={attachmentUrl}
                    title={doc.name}
                    className="doc-preview-iframe"
                  />
                </div>
              ) : isImage ? (
                <div className="doc-preview-image-wrapper">
                  <img
                    src={attachmentUrl}
                    alt={doc.name}
                    className="doc-preview-image"
                  />
                </div>
              ) : (
                <div className="doc-preview-unsupported">
                  <span className="doc-unsupported-icon">📄</span>
                  <h4>File preview not supported inline</h4>
                  <p>This file format cannot be displayed inside the browser viewport directly.</p>
                  <button type="button" className="btn-primary" onClick={handleOpenInNewTab}>
                    Open or Download File
                  </button>
                </div>
              )
            ) : (
              <div className="doc-preview-meta-card">
                <div className="meta-card-badge-row">
                  <span className="task-badge status-pending">{categoryIcon} {doc.category}</span>
                  <span className="task-badge" style={{ backgroundColor: '#eff6ff', color: '#1e40af', border: '1px solid #bfdbfe' }}>
                    Origin: {doc.sourceModule || 'Documents'}
                  </span>
                </div>
                <h3>{doc.name}</h3>
                <p className="meta-card-notice">
                  This document record was saved with metadata and attributes. No raw binary attachment file was attached to this specific record.
                </p>
                <div className="meta-card-grid">
                  {doc.documentNumber && (
                    <div className="meta-item">
                      <span className="meta-lbl">Doc / Policy / Reference No:</span>
                      <span className="meta-val">{doc.documentNumber}</span>
                    </div>
                  )}
                  {doc.issueDate && (
                    <div className="meta-item">
                      <span className="meta-lbl">Issue Date:</span>
                      <span className="meta-val">{doc.issueDate}</span>
                    </div>
                  )}
                  {doc.expiryDate && (
                    <div className="meta-item">
                      <span className="meta-lbl">Expiry Date:</span>
                      <span className="meta-val">{doc.expiryDate}</span>
                    </div>
                  )}
                  {doc.uploadDate && (
                    <div className="meta-item">
                      <span className="meta-lbl">Upload / Catalog Date:</span>
                      <span className="meta-val">{doc.uploadDate}</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Details & Linked Records Sidebar / Bottom strip */}
          <div className="doc-preview-details-panel">
            <h4 className="doc-panel-title">Document Metadata & Links</h4>
            <div className="doc-panel-info-grid">
              <div className="doc-panel-field">
                <span className="doc-panel-lbl">Category:</span>
                <span className="doc-panel-val">{categoryIcon} {doc.category}</span>
              </div>
              <div className="doc-panel-field">
                <span className="doc-panel-lbl">Module Origin:</span>
                <span className="doc-panel-val">{doc.sourceModule || 'Documents'}</span>
              </div>
              <div className="doc-panel-field">
                <span className="doc-panel-lbl">Upload Date:</span>
                <span className="doc-panel-val">{doc.uploadDate || doc.issueDate || '—'}</span>
              </div>
              {doc.expiryDate && (
                <div className="doc-panel-field">
                  <span className="doc-panel-lbl">Expiry Date:</span>
                  <span className="doc-panel-val">{doc.expiryDate}</span>
                </div>
              )}
            </div>

            {/* Linked Records Section */}
            <div className="doc-panel-links-section">
              <span className="doc-panel-lbl">Linked Records Across Modules:</span>
              {doc.linkedRecords && doc.linkedRecords.length > 0 ? (
                <div className="doc-linked-chips-list">
                  {doc.linkedRecords.map((rec, idx) => (
                    <div key={idx} className="doc-linked-chip">
                      <span className="doc-chip-icon">{rec.moduleIcon || '🔗'}</span>
                      <span className="doc-chip-module">{rec.module}:</span>
                      <span className="doc-chip-name">{rec.name}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="doc-no-links-text">Not directly linked to any specific module record.</p>
              )}
            </div>

            {doc.notes && (
              <div className="doc-panel-notes">
                <span className="doc-panel-lbl">Notes & Summary:</span>
                <p className="doc-notes-text">{doc.notes}</p>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <footer className="doc-preview-footer">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Close Preview
          </button>
        </footer>
      </div>
    </div>
  );
}
