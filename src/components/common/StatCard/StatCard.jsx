export default function StatCard({
  title,
  label,
  value,
  number,
  subtitle,
  badge,
  onClick,
  variant = 'default'
}) {
  const displayLabel = label || title;
  const displayValue = value !== undefined ? value : number;

  return (
    <article
      className={`stat-card ${variant !== 'default' ? `variant-${variant}` : ''} ${onClick ? 'stat-card-clickable' : ''}`}
      onClick={onClick}
      style={{ cursor: onClick ? 'pointer' : 'default' }}
      title={onClick ? `Click to view ${displayLabel}` : undefined}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span className="stat-label">{displayLabel}</span>
        {badge && <span className="task-badge priority-low">{badge}</span>}
      </div>
      <p className="stat-number">{displayValue}</p>
      {subtitle && (
        <span style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginTop: '2px', display: 'block' }}>
          {subtitle}
        </span>
      )}
    </article>
  );
}
