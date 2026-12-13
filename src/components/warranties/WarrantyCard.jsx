import StatusBadge from '../common/StatusBadge/StatusBadge.jsx';
import { getExpiryStatus, getRemainingDaysText } from '../../data/initialData.js';

export default function WarrantyCard({
  warranty,
  onEdit,
  onDelete,
  onViewDetails,
  onViewAttachment
}) {
  const status = getExpiryStatus(warranty.warrantyExpiry, 'Active');
  const remainingDays = getRemainingDaysText(warranty.warrantyExpiry);

  let linkedVehicleName = null;
  if (warranty.vehicleId) {
    try {
      const raw = localStorage.getItem('lifeadmin_vehicles');
      if (raw) {
        const vehicles = JSON.parse(raw);
        const match = vehicles.find(v => v.id === warranty.vehicleId);
        if (match) linkedVehicleName = match.name;
      }
    } catch {
      void null;
    }
  }

  return (
    <article className="item-card">
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px', gap: '8px' }}>
          <div>
            {warranty.brand && (
              <span style={{
                display: 'inline-block',
                fontSize: '10.5px',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
                color: 'var(--color-accent-gold)',
                marginBottom: '2px'
              }}>
                {warranty.brand}
              </span>
            )}
            <h3 className="task-title" style={{ fontSize: '15px', margin: 0 }}>
              {warranty.productName}
            </h3>
          </div>
          <StatusBadge status={status} />
        </div>

        {linkedVehicleName && (
          <div style={{ marginBottom: '8px' }}>
            <span className="task-badge" style={{ backgroundColor: '#eff6ff', color: '#1e40af', border: '1px solid #bfdbfe', fontSize: '10.5px' }}>
              🚗 Vehicle: {linkedVehicleName}
            </span>
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--color-text-muted)' }}>Purchase Date:</span>
            <span style={{ color: 'var(--color-text-primary)', fontWeight: 500 }}>{warranty.purchaseDate}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--color-text-muted)' }}>Warranty Expiry:</span>
            <span style={{ color: 'var(--color-text-primary)', fontWeight: 600 }}>{warranty.warrantyExpiry}</span>
          </div>
          {warranty.serialNumber && (
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--color-text-muted)' }}>Serial No:</span>
              <span style={{ color: 'var(--color-text-primary)', fontFamily: 'monospace', fontSize: '11px' }}>
                {warranty.serialNumber}
              </span>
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
          {warranty.notes && (
            <div style={{ marginTop: '4px', fontSize: '11.5px', color: 'var(--color-text-secondary)', backgroundColor: 'var(--color-bg-page)', padding: '5px 8px', borderRadius: 'var(--radius-badge)' }}>
              {warranty.notes}
            </div>
          )}

          {warranty.attachment && onViewAttachment && (
            <div style={{ marginTop: '6px' }}>
              <button
                type="button"
                onClick={() => onViewAttachment(warranty)}
                style={{
                  width: '100%',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '6px 10px',
                  backgroundColor: '#fefce8',
                  color: '#854d0e',
                  border: '1px solid #fef08a',
                  borderRadius: 'var(--radius-btn)',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
                title="View attached warranty card, invoice, or receipt"
              >
                <span>📎</span>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '200px' }}>
                  {warranty.attachment.name || 'View Warranty Document'}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="task-card-actions">
        {onViewDetails && (
          <button
            type="button"
            className="btn-secondary"
            style={{ flex: 1, padding: '5px 8px', fontSize: '11px', color: '#1e3a8a', borderColor: '#bfdbfe' }}
            onClick={() => onViewDetails(warranty)}
            title="View warranty terms and attached asset"
          >
            🔍 Details
          </button>
        )}
        <button className="btn-secondary" style={{ flex: 1, padding: '5px 8px', fontSize: '11px' }} onClick={() => onEdit(warranty)}>
          Edit
        </button>
        <button className="btn-danger" style={{ flex: 1, padding: '5px 8px', fontSize: '11px' }} onClick={() => onDelete(warranty.id)}>
          Delete
        </button>
      </div>
    </article>
  );
}
