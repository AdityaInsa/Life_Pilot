import StatusBadge from '../common/StatusBadge/StatusBadge.jsx';
import { getExpiryStatus, getRemainingDaysText } from '../../data/initialData.js';
import { CATEGORY_ICONS } from '../../utils/centralDocumentRegistry.js';

export default function DocumentCard({
  document,
  onEdit,
  onDelete,
  onViewDetails,
  onPreview
}) {
  const category = document.category || document.type || 'Other';
  const categoryIcon = CATEGORY_ICONS[category] || '📄';
  const status = document.expiryDate ? getExpiryStatus(document.expiryDate, 'Valid') : null;
  const remainingDays = document.expiryDate ? getRemainingDaysText(document.expiryDate) : null;

  const originModule = document.sourceModule || 'Documents';
  const linkedRecords = document.linkedRecords || [];

  let legacyVehicleName = null;
  if (!linkedRecords.some(r => r.module === 'Vehicles')) {
    if (document.vehicleId) {
      try {
        const raw = localStorage.getItem('lifeadmin_vehicles');
        if (raw) {
          const vehicles = JSON.parse(raw);
          const match = vehicles.find(v => v.id === document.vehicleId);
          if (match) legacyVehicleName = match.name;
        }
      } catch (err) {
        console.warn('Could not read vehicle details:', err);
      }
    } else if (document.vehicleDetails) {
      legacyVehicleName = document.vehicleDetails;
    }
  }

  const getModuleBadgeColor = (mod) => {
    switch (mod) {
      case 'Vehicles': return { bg: '#eff6ff', color: '#1e40af', border: '#bfdbfe' };
      case 'Warranties': return { bg: '#fef3c7', color: '#92400e', border: '#fde68a' };
      case 'Subscriptions': return { bg: '#f3e8ff', color: '#6b21a8', border: '#e9d5ff' };
      case 'Appointments': return { bg: '#ecfdf5', color: '#065f46', border: '#a7f3d0' };
      case 'Bills': return { bg: '#ffedd5', color: '#9a3412', border: '#fed7aa' };
      default: return { bg: '#f4f4f5', color: '#3f3f46', border: '#e4e4e7' };
    }
  };

  const originColor = getModuleBadgeColor(originModule);

  return (
    <article className="item-card central-doc-card">
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px', gap: '8px' }}>
          <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
            <span className="task-badge status-pending" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <span>{categoryIcon}</span>
              <span>{category}</span>
            </span>

            {originModule !== 'Documents' && (
              <span
                className="task-badge"
                style={{
                  backgroundColor: originColor.bg,
                  color: originColor.color,
                  border: `1px solid ${originColor.border}`,
                  fontSize: '10.5px'
                }}
              >
                From {originModule}
              </span>
            )}
          </div>

          {status && <StatusBadge status={status} />}
        </div>

        <h3 className="task-title" style={{ fontSize: '15.5px', marginBottom: '8px', lineHeight: '1.35' }}>
          {document.name}
        </h3>

        {document.fileAttachment?.name && (
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            fontSize: '11px',
            color: '#2563eb',
            backgroundColor: '#eff6ff',
            padding: '3px 8px',
            borderRadius: '4px',
            marginBottom: '10px',
            maxWidth: '100%',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap'
          }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"></path>
            </svg>
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {document.fileAttachment.name}
            </span>
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px' }}>
          {document.documentNumber && (
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--color-text-muted)' }}>Doc / Ref No:</span>
              <span style={{ color: 'var(--color-text-primary)', fontWeight: 500 }}>{document.documentNumber}</span>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--color-text-muted)' }}>Upload / Catalog Date:</span>
            <span style={{ color: 'var(--color-text-primary)', fontWeight: 500 }}>
              {document.uploadDate || document.issueDate || '—'}
            </span>
          </div>

          {document.expiryDate && (
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--color-text-muted)' }}>Expiry Date:</span>
              <span style={{ color: 'var(--color-text-primary)', fontWeight: 600 }}>{document.expiryDate}</span>
            </div>
          )}

          {remainingDays && (
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--color-text-muted)' }}>Remaining:</span>
              <span style={{ color: status === 'Expired' ? 'var(--color-error)' : 'var(--color-text-secondary)', fontWeight: 600 }}>
                {remainingDays}
              </span>
            </div>
          )}

          {(linkedRecords.length > 0 || legacyVehicleName) && (
            <div style={{ marginTop: '4px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>Linked Records:</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                {linkedRecords.map((rec, i) => (
                  <span
                    key={i}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      backgroundColor: '#f1f5f9',
                      border: '1px solid #cbd5e1',
                      color: '#334155',
                      fontSize: '11px',
                      padding: '2px 7px',
                      borderRadius: '4px'
                    }}
                  >
                    <span>{rec.moduleIcon || '🔗'}</span>
                    <strong style={{ fontWeight: 600 }}>{rec.module}:</strong>
                    <span>{rec.name}</span>
                  </span>
                ))}
                {legacyVehicleName && (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      backgroundColor: '#eff6ff',
                      border: '1px solid #bfdbfe',
                      color: '#1e40af',
                      fontSize: '11px',
                      padding: '2px 7px',
                      borderRadius: '4px'
                    }}
                  >
                    <span>🚗</span>
                    <span>{legacyVehicleName}</span>
                  </span>
                )}
              </div>
            </div>
          )}

          {document.notes && (
            <div style={{ marginTop: '4px', fontSize: '11.5px', color: 'var(--color-text-secondary)', backgroundColor: 'var(--color-bg-page)', padding: '5px 8px', borderRadius: 'var(--radius-badge)' }}>
              {document.notes}
            </div>
          )}
        </div>
      </div>

      <div className="task-card-actions" style={{ marginTop: '14px', display: 'flex', gap: '6px' }}>
        <button
          type="button"
          className="btn-secondary"
          style={{ flex: 1, padding: '5px 8px', fontSize: '11px', color: '#2563eb', borderColor: '#bfdbfe' }}
          onClick={() => onPreview && onPreview(document)}
          title="Open document preview"
        >
          👁️ Preview
        </button>

        {onViewDetails && (
          <button
            type="button"
            className="btn-secondary"
            style={{ flex: 1, padding: '5px 8px', fontSize: '11px', color: '#1e3a8a', borderColor: '#bfdbfe' }}
            onClick={() => onViewDetails(document)}
            title="View complete document details, vault record, and linked asset"
          >
            🔍 Details
          </button>
        )}

        {onEdit && document.isPrimaryDoc !== false && (
          <button
            type="button"
            className="btn-secondary"
            style={{ flex: 1, padding: '5px 8px', fontSize: '11px' }}
            onClick={() => onEdit(document)}
          >
            Edit
          </button>
        )}

        <button
          type="button"
          className="btn-danger"
          style={{ flex: 1, padding: '5px 8px', fontSize: '11px' }}
          onClick={() => onDelete(document)}
          title="Safely delete document"
        >
          Delete
        </button>
      </div>
    </article>
  );
}
