import '../../pages/Tasks/Tasks.css';

function TaskCard({
  task,
  onToggleComplete,
  onDeleteTask,
  onEditTask,
  isEditing,
  documents = [],
  isSelected = false,
  onToggleSelect,
  isBusy = false
}) {
  const priorityClass =
    task.priority === 'High'
      ? 'priority-high'
      : task.priority === 'Medium'
      ? 'priority-medium'
      : 'priority-low';

  let deadlineLabel = 'Upcoming';
  let deadlineClass = 'deadline-upcoming';

  if (task.completed) {
    deadlineLabel = 'Completed';
    deadlineClass = 'status-completed';
  } else if (task.dueDate) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const parts = task.dueDate.split('-');
    if (parts.length === 3) {
      const due = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      if (!Number.isNaN(due.getTime())) {
        due.setHours(0, 0, 0, 0);
        const difference = Math.round((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

        if (difference < 0) {
          deadlineLabel = 'OVERDUE';
          deadlineClass = 'deadline-overdue';
        } else if (difference === 0) {
          deadlineLabel = 'DUE TODAY';
          deadlineClass = 'deadline-today';
        } else if (difference <= 3) {
          deadlineLabel = 'DUE SOON';
          deadlineClass = 'deadline-soon';
        }
      }
    }
  }

  let linkedDocument = null;
  if (task.documentId && Array.isArray(documents)) {
    linkedDocument = documents.find((d) => String(d.id) === String(task.documentId)) || null;
  }

  return (
    <article
      className={`task-card ${task.completed ? 'completed' : ''} ${
        isEditing ? 'task-card-editing' : ''
      }`}
    >
      <div className="task-card-header">
        <div className="task-title-select-wrap">
          {onToggleSelect && (
            <input
              type="checkbox"
              className="task-select-checkbox"
              checked={Boolean(isSelected)}
              onChange={() => onToggleSelect(task.id)}
              disabled={isBusy}
              aria-label={`Select task ${task.title}`}
            />
          )}
          <h4 className="task-title">{task.title}</h4>
        </div>

        <div className="task-badges-group">
          {isEditing && (
            <span className="task-badge priority-medium task-editing-badge">
              Editing
            </span>
          )}

          <span className={`task-badge ${priorityClass}`}>
            {task.priority}
          </span>

          <span className={`task-badge ${deadlineClass}`}>
            {deadlineLabel}
          </span>
        </div>
      </div>

      <div className="task-details">
        <div className="task-detail-item">
          <span className="detail-label">Category</span>
          <span className="detail-value">{task.category}</span>
        </div>

        <div className="task-detail-item">
          <span className="detail-label">Due Date</span>
          <span className="detail-value">
            {task.dueDate || 'No Due Date'}
          </span>
        </div>

        {linkedDocument && (
          <div className="task-detail-item" style={{ gridColumn: 'span 2' }}>
            <span className="detail-label">Attached Document</span>
            <span
              className="detail-value"
              style={{
                color: '#1e40af',
                backgroundColor: '#eff6ff',
                padding: '2px 8px',
                borderRadius: '4px',
                fontSize: '11px',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                width: 'fit-content',
                marginTop: '2px'
              }}
              title="Document linked to this task"
            >
              📄 {linkedDocument.name} ({linkedDocument.type})
            </span>
          </div>
        )}
      </div>

      {(onToggleComplete || onDeleteTask || onEditTask) && (
        <div className="task-card-actions">
          {onToggleComplete && (
            <button
              type="button"
              className={`btn-task-toggle ${
                task.completed ? 'completed' : 'pending'
              }`}
              onClick={() => onToggleComplete(task.id)}
              disabled={isBusy}
            >
              {task.completed ? 'Mark Incomplete' : '✓ Complete'}
            </button>
          )}

          <div className="task-card-actions-group">
            {onEditTask && (
              <button
                type="button"
                className="btn-task-edit"
                onClick={() => onEditTask(task)}
                disabled={isBusy}
                title={`Edit "${task.title}"`}
              >
                <svg
                  className="btn-task-icon"
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
                </svg>
                <span>Edit</span>
              </button>
            )}

            {onDeleteTask && (
              <button
                type="button"
                className="btn-task-delete"
                onClick={() => onDeleteTask(task.id)}
                disabled={isBusy}
                title={`Delete "${task.title}"`}
              >
                Delete
              </button>
            )}
          </div>
        </div>
      )}
    </article>
  );
}

export default TaskCard;