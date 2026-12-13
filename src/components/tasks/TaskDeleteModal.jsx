import { useEffect } from 'react';

function TaskDeleteModal({ isOpen, task, bulkCount = 0, onClose, onConfirm }) {
  useEffect(() => {
    if (!isOpen || (!task && !bulkCount)) {
      return undefined;
    }

    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, task, bulkCount, onClose]);

  if (!isOpen || (!task && !bulkCount)) {
    return null;
  }

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
      aria-describedby="delete-modal-description"
    >
      <div
        className="modal-card task-confirm-modal"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <h3 className="modal-title" id="delete-modal-title">
            {bulkCount > 0 ? `Delete ${bulkCount} ${bulkCount === 1 ? 'Task' : 'Tasks'}` : 'Delete Task'}
          </h3>

          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Cancel and close dialog"
          >
            ✕
          </button>
        </div>

        <div className="modal-body" style={{ padding: '20px 24px' }}>
          <p
            id="delete-modal-description"
            style={{
              margin: '0 0 10px 0',
              fontSize: '14px',
              color: 'var(--color-text-primary)',
              lineHeight: 1.45
            }}
          >
            {bulkCount > 0 ? (
              <>
                Are you sure you want to delete{' '}
                <strong>{bulkCount} selected {bulkCount === 1 ? 'task' : 'tasks'}</strong>?
              </>
            ) : (
              <>
                Are you sure you want to delete{' '}
                <strong>"{task.title}"</strong>?
              </>
            )}
          </p>

          <div
            style={{
              fontSize: '12px',
              color: 'var(--color-text-secondary)',
              backgroundColor: 'var(--color-bg-page)',
              padding: '8px 12px',
              borderRadius: 'var(--radius-btn)',
              border: '1px solid var(--color-border)',
              lineHeight: 1.4
            }}
          >
            {bulkCount > 0
              ? '⚠️ Selected tasks will be permanently removed from JSON Server.'
              : '💡 You will be able to undo this action from the notification message right after deleting.'}
          </div>
        </div>

        <div
          className="modal-footer"
          style={{
            padding: '14px 24px',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '10px'
          }}
        >
          <button
            type="button"
            className="btn-secondary"
            onClick={onClose}
          >
            Cancel
          </button>

          <button
            type="button"
            className="btn-danger"
            onClick={() => onConfirm(task)}
            style={{ padding: '8px 16px' }}
          >
            Yes, Delete
          </button>
        </div>
      </div>
    </div>
  );
}

export default TaskDeleteModal;