import { useState, useEffect } from 'react';
import './CentralDocDeleteModal.css';

export default function CentralDocDeleteModal({
  isOpen,
  doc,
  onClose,
  onConfirmDelete
}) {
  const [detachLinks, setDetachLinks] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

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

  const handleClose = () => {
    setDeleteError('');
    onClose();
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setDeleteError('');
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !doc) return null;

  const linkedRecords = doc.linkedRecords || [];
  const hasLinks = linkedRecords.length > 0;

  const handleConfirm = async () => {
    if (isDeleting) return;
    setIsDeleting(true);
    setDeleteError('');
    try {
      await onConfirmDelete(doc.id, detachLinks);
      onClose();
    } catch (err) {
      setDeleteError(err.message || 'Unable to delete document from JSON Server.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="doc-delete-overlay" onClick={handleClose} role="dialog" aria-modal="true">
      <div className="doc-delete-container" onClick={(e) => e.stopPropagation()}>
        <header className="doc-delete-header">
          <div className="doc-delete-icon-wrapper">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
              <line x1="12" y1="9" x2="12" y2="13"></line>
              <line x1="12" y1="17" x2="12.01" y2="17"></line>
            </svg>
          </div>
          <div>
            <h3 className="doc-delete-title">Delete Document</h3>
            <p className="doc-delete-subtitle">
              Are you sure you want to delete this document from your library?
            </p>
          </div>
        </header>

        <div className="doc-delete-body">
          <div className="doc-delete-item-summary">
            <span className="doc-delete-doc-name">{doc.name}</span>
            <div className="doc-delete-meta-row">
              <span className="task-badge status-pending">{doc.category}</span>
              <span className="task-badge" style={{ backgroundColor: '#f3f4f6', color: '#4b5563' }}>
                Origin: {doc.sourceModule || 'Documents'}
              </span>
              {doc.fileAttachment?.name && (
                <span className="doc-delete-filename">📁 {doc.fileAttachment.name}</span>
              )}
            </div>
          </div>

          {hasLinks ? (
            <div className="doc-delete-warning-box">
              <h4 className="doc-warning-title">
                ⚠️ Linked to {linkedRecords.length} record{linkedRecords.length > 1 ? 's' : ''}:
              </h4>
              <p className="doc-warning-desc">
                This document is linked to records in other modules. Deleting it will affect these items:
              </p>
              <ul className="doc-affected-list">
                {linkedRecords.map((rec, idx) => (
                  <li key={idx} className="doc-affected-item">
                    <span className="doc-affected-icon">{rec.moduleIcon || '🔗'}</span>
                    <strong>{rec.module}:</strong>
                    <span>{rec.name}</span>
                  </li>
                ))}
              </ul>

              <label className="doc-detach-checkbox-label">
                <input
                  type="checkbox"
                  checked={detachLinks}
                  onChange={(e) => setDetachLinks(e.target.checked)}
                />
                <span>
                  <strong>Remove attachment references</strong> from all linked records to avoid broken attachment links (Recommended).
                </span>
              </label>
            </div>
          ) : (
            <div className="doc-delete-safe-notice">
              <p>
                This document is not currently attached or linked to other records. Deleting it will safely remove it from your Document Library.
              </p>
            </div>
          )}
          {deleteError && (
            <div className="doc-delete-warning-box" role="alert" style={{ marginTop: '10px' }}>
              <p className="doc-warning-desc">⚠️ {deleteError}</p>
            </div>
          )}
        </div>

        <footer className="doc-delete-footer">
          <button type="button" className="btn-secondary" onClick={handleClose} disabled={isDeleting}>
            Cancel
          </button>
          <button type="button" className="btn-danger" onClick={handleConfirm} disabled={isDeleting}>
            {isDeleting ? 'Deleting...' : 'Yes, Delete Document'}
          </button>
        </footer>
      </div>
    </div>
  );
}
