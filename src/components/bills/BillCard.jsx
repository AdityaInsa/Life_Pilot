import StatusBadge from '../common/StatusBadge/StatusBadge.jsx';

function BillCard({ bill, onToggleStatus, onDelete, onViewDetails }) {
  const { id, name, category, amount, dueDate, status, recurring, notes } = bill;

  const formatCurrency = (val) => {
    const num = Number(val) || 0;
    return '₹' + num.toLocaleString('en-IN');
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A';
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const monthNames = [
        'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
        'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
      ];
      const monthIndex = parseInt(parts[1], 10) - 1;
      return `${parseInt(parts[2], 10)} ${monthNames[monthIndex]} ${parts[0]}`;
    }
    return dateStr;
  };

  return (
    <article className="item-card">
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
          <div>
            <h3 className="task-title" style={{ fontSize: '15px' }}>{name}</h3>
            <span className="summary-chip" style={{ fontSize: '11px', padding: '2px 7px', marginTop: '4px', display: 'inline-block' }}>
              {category}
            </span>
          </div>
          <StatusBadge status={status} />
        </div>

        {notes && (
          <div style={{ fontSize: '11.5px', color: 'var(--color-text-secondary)', backgroundColor: 'var(--color-bg-page)', padding: '6px 9px', borderRadius: 'var(--radius-badge)', marginTop: '8px' }}>
            {notes}
          </div>
        )}
      </div>

      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', paddingTop: '10px', borderTop: '1px solid var(--color-border)', marginTop: '8px' }}>
          <div>
            <span style={{ fontSize: '10px', color: 'var(--color-text-muted)', textTransform: 'uppercase', fontWeight: 600, letterSpacing: '0.04em' }}>
              Amount Due
            </span>
            <p style={{ fontSize: '20px', fontWeight: 700, color: 'var(--color-text-primary)', margin: '2px 0 0 0' }}>
              {formatCurrency(amount)}
            </p>
          </div>

          <div style={{ textAlign: 'right' }}>
            <span style={{ fontSize: '10px', color: 'var(--color-text-muted)', textTransform: 'uppercase', fontWeight: 600, letterSpacing: '0.04em' }}>
              Due Date
            </span>
            <p style={{ fontSize: '12.5px', fontWeight: 600, color: status === 'Overdue' ? 'var(--color-error)' : 'var(--color-text-secondary)', margin: '2px 0 0 0' }}>
              {formatDate(dueDate)}
            </p>
          </div>
        </div>

        {recurring && (
          <div style={{ marginTop: '8px', fontSize: '11px', color: 'var(--color-warning)', fontWeight: 500 }}>
            🔄 Recurring Monthly Bill
          </div>
        )}
      </div>

      {(onToggleStatus || onDelete || onViewDetails) && (
        <div className="task-card-actions">
          {onViewDetails && (
            <button
              type="button"
              className="btn-secondary"
              style={{ padding: '5px 8px', fontSize: '11px', color: '#1e3a8a', borderColor: '#bfdbfe' }}
              onClick={() => onViewDetails(bill)}
              title="View bill details and payment information"
            >
              🔍 Details
            </button>
          )}

          {onToggleStatus && (
            <button
              onClick={() => onToggleStatus(id)}
              className="btn-secondary"
              style={{ flex: 1, padding: '5px 8px', fontSize: '11.5px' }}
            >
              {status === 'Paid' ? 'Mark as Pending' : '✓ Mark as Paid'}
            </button>
          )}

          {onDelete && (
            <button
              onClick={() => onDelete(id)}
              className="btn-danger"
              style={{ flex: onToggleStatus ? undefined : 1, padding: '5px 8px', fontSize: '11.5px' }}
              title="Delete Bill"
            >
              Delete
            </button>
          )}
        </div>
      )}
    </article>
  );
}

export default BillCard;
