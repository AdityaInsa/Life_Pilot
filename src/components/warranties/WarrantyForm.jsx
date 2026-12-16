import { useEffect } from 'react';

export default function WarrantyForm({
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
      aria-labelledby="warranty-modal-title"
    >
      <div
        className="modal-card warranty-modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3 className="modal-title" id="warranty-modal-title">
            {editingId ? 'Edit Warranty' : 'Add New Warranty'}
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
                <label htmlFor="warranty-product-name">Product Name *</label>
                <input
                  id="warranty-product-name"
                  type="text"
                  name="productName"
                  value={formData.productName}
                  onChange={onChange}
                  placeholder="e.g. MacBook Air"
                />
              </div>

              <div className="form-group">
                <label htmlFor="warranty-purchase-date">Purchase Date *</label>
                <input
                  id="warranty-purchase-date"
                  type="text"
                  name="purchaseDate"
                  value={formData.purchaseDate}
                  onChange={onChange}
                  placeholder="e.g. 15 Aug 2025"
                />
              </div>

              <div className="form-group">
                <label htmlFor="warranty-expiry">Warranty Expiry *</label>
                <input
                  id="warranty-expiry"
                  type="text"
                  name="warrantyExpiry"
                  value={formData.warrantyExpiry}
                  onChange={onChange}
                  placeholder="e.g. 15 Aug 2027"
                />
              </div>

              <div className="form-group">
                <label htmlFor="warranty-notes">Notes</label>
                <input
                  id="warranty-notes"
                  type="text"
                  name="notes"
                  value={formData.notes}
                  onChange={onChange}
                  placeholder="e.g. AppleCare+ included"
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
                {editingId ? 'Update Warranty' : 'Add Warranty'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
