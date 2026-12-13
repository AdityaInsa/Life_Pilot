
import { useEffect } from 'react';
import TaskForm from './TaskForm.jsx';

function TaskModal({
  isOpen,
  onClose,
  editingTask,
  onAddTask,
  onUpdateTask,
  onError,
  categories,
  onAddCategory,
  documents,
  initialDueDate = ''
}) {
  useEffect(() => {
    if (!isOpen) return;

    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-modal-title"
    >
      <div
        className="modal-card task-modal-card"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <h3 className="modal-title" id="task-modal-title">
            {editingTask ? 'Edit Task' : 'Create New Task'}
          </h3>

          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        <div className="modal-body" style={{ padding: '20px 24px' }}>
          <TaskForm
            key={editingTask ? editingTask.id : `new-task-${initialDueDate || 'default'}`}
            editingTask={editingTask}
            onAddTask={onAddTask}
            onUpdateTask={onUpdateTask}
            onCancel={onClose}
            onError={onError}
            categories={categories}
            onAddCategory={onAddCategory}
            documents={documents}
            initialDueDate={initialDueDate}
            inModal={true}
          />
        </div>
      </div>
    </div>
  );
}

export default TaskModal;
