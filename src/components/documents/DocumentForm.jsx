import { useEffect } from 'react';

export default function DocumentForm({
  editingId,
  formData,
  errorMessage,
  onChange,
  onSubmit,
  onCancel
}) {
  useEffect(() => {
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onCancel();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onCancel]);

  return (
    <div
      className="modal-overlay"
      onClick={onCancel}
      role="dialog"
      aria-modal="true"
      aria-labelledby="doc-modal-title"
    >
      <div
        className="modal-card doc-modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3 className="modal-title" id="doc-modal-title">
            {editingId ? 'Edit Document' : 'Add New Document'}
          </h3>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onCancel}
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        <div className="modal-body">
          {errorMessage && (
            <div
              role="alert"
              style={{
                color: 'var(--color-error)',
                backgroundColor: 'var(--color-error-bg)',
                padding: '8px 12px',
                borderRadius: 'var(--radius-btn)',
                fontSize: '12px',
                marginBottom: '14px',
                fontWeight: 600
              }}
            >
              ⚠️ {errorMessage}
            </div>
          )}

          <form onSubmit={onSubmit}>
            <div className="doc-form-grid">
              <div className="form-group">
                <label htmlFor="doc-name">Document Name *</label>
                <input
                  id="doc-name"
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={onChange}
                  placeholder="e.g. Driving Licence"
                />
              </div>

              <div className="form-group">
                <label htmlFor="doc-type">Document Type</label>
                <select
                  id="doc-type"
                  name="type"
                  value={formData.type}
                  onChange={onChange}
                >
                  <option value="Identity">Identity</option>
                  <option value="Travel">Travel</option>
                  <option value="Education">Education</option>
                  <option value="Insurance">Insurance</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="doc-issue-date">Issue Date</label>
                <input
                  id="doc-issue-date"
                  type="date"
                  name="issueDate"
                  value={formData.issueDate}
                  onChange={onChange}
                />
              </div>

              <div className="form-group">
                <label htmlFor="doc-expiry-date">Expiry Date *</label>
                <input
                  id="doc-expiry-date"
                  type="date"
                  name="expiryDate"
                  value={formData.expiryDate}
                  onChange={onChange}
                />
              </div>

              <div className="form-group doc-field-full">
                <label htmlFor="doc-notes">Notes</label>
                <input
                  id="doc-notes"
                  type="text"
                  name="notes"
                  value={formData.notes}
                  onChange={onChange}
                  placeholder="Optional notes or document number"
                />
              </div>
            </div>

            <div className="doc-form-actions">
              <button
                type="button"
                onClick={onCancel}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-primary"
              >
                {editingId ? 'Save Changes' : 'Add Document'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
