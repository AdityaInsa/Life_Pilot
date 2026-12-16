import { useNavigate } from 'react-router-dom';

function ReminderCard({ reminder, onToggle, onDelete }) {
  const navigate = useNavigate();
  const { title, date, category, priority, completed, linkedModule } = reminder;

  const getPriorityBadgeClass = (level) => {
    switch (level?.toLowerCase()) {
      case 'high':
        return 'badge-priority-high';
      case 'medium':
        return 'badge-priority-medium';
      case 'low':
        return 'badge-priority-low';
      default:
        return 'badge-priority-low';
    }
  };

  return (
    <article className={`reminder-card ${completed ? 'reminder-card-completed' : ''}`}>
      <div className="reminder-card-header">
        <div className="reminder-badges">
          <span className={`reminder-badge ${getPriorityBadgeClass(priority)}`}>
            {priority} Priority
          </span>
          <span className="reminder-category-badge">
            {category}
          </span>
        </div>
        <span className={`reminder-status-pill ${completed ? 'status-completed' : 'status-pending'}`}>
          {completed ? 'Completed' : 'Pending'}
        </span>
      </div>

      <h3 className="reminder-title">{title}</h3>

      {linkedModule && (
        <div style={{ marginBottom: '10px' }}>
          <button
            type="button"
            style={{
              padding: '3px 8px',
              fontSize: '11px',
              color: '#1e40af',
              backgroundColor: '#eff6ff',
              border: '1px solid #bfdbfe',
              borderRadius: '4px',
              cursor: 'pointer',
              fontWeight: 500,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px'
            }}
            onClick={() => navigate('/' + linkedModule.toLowerCase())}
            title={`Open linked ${linkedModule} record`}
          >
            🔗 Open {linkedModule} Record →
          </button>
        </div>
      )}

      <div className="reminder-card-footer">
        <div className="reminder-date-info">
          <span className="reminder-date-label">Due Date</span>
          <span className="reminder-date-value">{date}</span>
        </div>
        <div className="reminder-card-actions">
          <button
            type="button"
            className="reminder-action-button reminder-toggle-button"
            onClick={() => onToggle(reminder.id)}
          >
            {completed ? 'Mark Pending' : 'Mark Complete'}
          </button>
          <button
            type="button"
            className="reminder-action-button reminder-delete-button"
            onClick={() => onDelete(reminder.id)}
          >
            Delete
          </button>
        </div>
      </div>
    </article>
  );
}

export default ReminderCard;
