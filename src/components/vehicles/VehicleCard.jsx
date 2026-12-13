import StatusBadge from '../common/StatusBadge/StatusBadge.jsx';
import { getExpiryStatus } from '../../data/initialData.js';

export default function VehicleCard({ vehicle, onEdit, onDelete, onViewDetails }) {
  const insuranceStatus = getExpiryStatus(vehicle.insuranceExpiry, 'Valid');
  const pucStatus = getExpiryStatus(vehicle.pucExpiry, 'Valid');
  const serviceStatus = getExpiryStatus(vehicle.serviceDate, 'Valid');

  let linkedDocCount = 0;
  try {
    const raw = localStorage.getItem('lifeadmin_documents');
    if (raw) {
      const docs = JSON.parse(raw);
      linkedDocCount = docs.filter(d =>
        d.vehicleId === vehicle.id ||
        (d.vehicleDetails && d.vehicleDetails.toLowerCase().includes(vehicle.name.toLowerCase()))
      ).length;
    }
  } catch (err) {
    console.warn('Could not read documents for vehicle count:', err);
  }

  return (
    <article className="item-card">
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
          <span style={{ fontSize: '18px' }} role="img" aria-label="vehicle">
            {vehicle.type === 'Bike' ? '🛵' : vehicle.type === 'EV' ? '⚡' : '🚗'}
          </span>
          <div style={{ display: 'flex', gap: '5px', alignItems: 'center' }}>
            {linkedDocCount > 0 && (
              <span className="task-badge status-pending" style={{ fontSize: '10px', padding: '1px 6px' }} title={`${linkedDocCount} linked documents`}>
                📄 {linkedDocCount} docs
              </span>
            )}
            <span className="summary-chip" style={{ fontFamily: 'monospace', fontSize: '11px', padding: '2px 7px' }}>
              {vehicle.vehicleNumber} ({vehicle.type})
            </span>
          </div>
        </div>

        <h3 className="task-title" style={{ fontSize: '15px', marginBottom: '12px' }}>
          {vehicle.name}
        </h3>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px' }}>
          {vehicle.purchaseDate && (
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--color-text-muted)' }}>Purchased:</span>
              <span style={{ color: 'var(--color-text-primary)', fontWeight: 500 }}>{vehicle.purchaseDate}</span>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ color: 'var(--color-text-muted)' }}>Next Service:</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ color: 'var(--color-text-primary)', fontWeight: 600 }}>{vehicle.serviceDate || 'N/A'}</span>
              {serviceStatus === 'Expiring Soon' && (
                <span className="task-badge priority-medium">Due Soon</span>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ color: 'var(--color-text-muted)' }}>Insurance:</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ color: 'var(--color-text-primary)', fontWeight: 600 }}>{vehicle.insuranceExpiry || 'N/A'}</span>
              <StatusBadge status={insuranceStatus} />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ color: 'var(--color-text-muted)' }}>PUC:</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ color: 'var(--color-text-primary)', fontWeight: 600 }}>{vehicle.pucExpiry || 'N/A'}</span>
              <StatusBadge status={pucStatus} />
            </div>
          </div>
        </div>
      </div>

      <div className="task-card-actions">
        {onViewDetails && (
          <button
            type="button"
            className="btn-secondary"
            style={{ flex: 1, padding: '5px 8px', fontSize: '11px', color: '#1e3a8a', borderColor: '#bfdbfe' }}
            onClick={() => onViewDetails(vehicle)}
            title="View complete record, insurance, warranty, and attached documents"
          >
            🔍 Details
          </button>
        )}
        <button className="btn-secondary" style={{ flex: 1, padding: '5px 8px', fontSize: '11px' }} onClick={() => onEdit(vehicle)}>
          Edit
        </button>
        <button className="btn-danger" style={{ flex: 1, padding: '5px 8px', fontSize: '11px' }} onClick={() => onDelete(vehicle.id)}>
          Delete
        </button>
      </div>
    </article>
  );
}
