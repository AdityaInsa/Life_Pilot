export default function StatusBadge({ status }) {
  const badgeText = String(status || '').trim();
  const upper = badgeText.toUpperCase();

  let variantClass = 'status-pending';
  if (['VALID', 'ACTIVE', 'PAID', 'COMPLETED'].includes(upper)) {
    variantClass = 'status-completed';
  } else if (['EXPIRING SOON', 'SERVICE DUE', 'DUE SOON', 'PENDING', 'UPCOMING'].includes(upper)) {
    variantClass = 'priority-medium';
  } else if (['EXPIRED', 'OVERDUE', 'CANCELLED', 'HIGH'].includes(upper)) {
    variantClass = 'priority-high';
  }

  return (
    <span className={`task-badge ${variantClass}`}>
      {badgeText}
    </span>
  );
}
