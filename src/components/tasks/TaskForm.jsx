import { useState, useEffect } from 'react';

const DEFAULT_CATEGORIES = ['Work', 'Personal', 'Vehicles', 'Bills', 'Appointments', 'College'];

function TaskForm({
  onAddTask,
  editingTask,
  onUpdateTask,
  onCancel,
  inModal = false,
  onError
}) {
  const [categories, setCategories] = useState(() => {
    try {
      const saved = localStorage.getItem('categories');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          if (editingTask?.category && !parsed.includes(editingTask.category)) {
            return [...parsed, editingTask.category];
          }
          return parsed;
        }
      }
    } catch {
      return DEFAULT_CATEGORIES;
    }
    return DEFAULT_CATEGORIES;
  });

  const [title, setTitle] = useState(editingTask?.title || '');
  const [category, setCategory] = useState(editingTask?.category || '');
  const [priority, setPriority] = useState(editingTask?.priority || '');
  const [dueDate, setDueDate] = useState(editingTask?.dueDate || '');
  const [documentId, setDocumentId] = useState(editingTask?.documentId || '');
  const [newCategory, setNewCategory] = useState('');
  const [error, setError] = useState('');

  const [storedDocuments] = useState(() => {
    try {
      const saved = localStorage.getItem('lifeadmin_documents');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('categories', JSON.stringify(categories));
    } catch (e) {
      void e;
    }
  }, [categories]);

  const showError = (message) => {
    setError(message);
    if (onError) {
      onError(message);
    }
  };

  const handleAddCategory = (event) => {
    if (event) {
      event.preventDefault();
    }

    const trimmed = newCategory.trim();
    if (!trimmed) {
      showError('Please enter a category name first.');
      return;
    }

    const match = categories.find((item) => item.toLowerCase() === trimmed.toLowerCase());
    if (match) {
      setCategory(match);
      setNewCategory('');
      setError('');
      return;
    }

    setCategories((prev) => [...prev, trimmed]);
    setCategory(trimmed);
    setNewCategory('');
    setError('');
  };

  const handleCancel = () => {
    setTitle('');
    setCategory('');
    setPriority('');
    setDueDate('');
    setDocumentId('');
    setNewCategory('');
    setError('');
    if (onCancel) {
      onCancel();
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    setError('');

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      showError('Please enter a task title.');
      return;
    }

    if (!category) {
      showError('Please select or add a category.');
      return;
    }

    if (!priority) {
      showError('Please select a priority level.');
      return;
    }

    if (!dueDate) {
      showError('Please select a due date.');
      return;
    }

    const parsedDate = new Date(`${dueDate}T00:00:00`);
    if (
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.getFullYear() < 1970 ||
      parsedDate.getFullYear() > 2100
    ) {
      showError('Please enter a valid year between 1970 and 2100.');
      return;
    }

    const taskData = {
      title: trimmedTitle,
      category,
      priority,
      dueDate,
      documentId: documentId ? Number(documentId) : null
    };

    if (editingTask) {
      if (onUpdateTask) {
        onUpdateTask({ ...editingTask, ...taskData });
      }
    } else {
      if (onAddTask) {
        onAddTask({
          id: Date.now(),
          ...taskData,
          completed: false
        });
      }
    }

    handleCancel();
  };

  return (
    <section
      className={`task-form-container ${inModal ? 'task-form-in-modal' : ''}`}
      id="task-form-section"
    >
      {!inModal && (
        <div className="form-header">
          <h3 className="form-title">
            {editingTask ? 'Edit Task' : 'Create New Task'}
          </h3>
          {editingTask && (
            <span className="task-badge priority-medium">Editing</span>
          )}
        </div>
      )}

      {error && (
        <div
          role="alert"
          style={{
            color: 'var(--color-error)',
            backgroundColor: 'var(--color-error-bg)',
            padding: '8px 12px',
            borderRadius: 'var(--radius-btn)',
            fontSize: '12px',
            marginBottom: '12px',
            fontWeight: 600
          }}
        >
          ⚠️ {error}
        </div>
      )}

      <form className="task-form" onSubmit={handleSubmit} noValidate>
        <div className="form-group">
          <label htmlFor="task-title-input">Task Title *</label>
          <input
            type="text"
            id="task-title-input"
            placeholder="e.g. Renew car insurance"
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              setError('');
            }}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="task-category-select">Category *</label>
          <select
            id="task-category-select"
            value={category}
            onChange={(event) => {
              setCategory(event.target.value);
              setError('');
            }}
            required
          >
            <option value="" disabled>
              Select category
            </option>
            {categories.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>

        <div className="category-add-row">
          <input
            type="text"
            placeholder="New custom category..."
            value={newCategory}
            onChange={(event) => {
              setNewCategory(event.target.value);
              setError('');
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                handleAddCategory(event);
              }
            }}
            className="category-add-input"
          />

          <button
            type="button"
            className="btn-add-category"
            onClick={handleAddCategory}
          >
            + Add Category
          </button>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label htmlFor="task-priority-select">Priority *</label>
            <select
              id="task-priority-select"
              value={priority}
              onChange={(event) => {
                setPriority(event.target.value);
                setError('');
              }}
              required
            >
              <option value="" disabled>
                Select priority
              </option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="task-date-input">Due Date *</label>
            <input
              type="date"
              id="task-date-input"
              value={dueDate}
              onChange={(event) => {
                setDueDate(event.target.value);
                setError('');
              }}
              required
            />
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="task-document-select">
            Linked Stored Document{' '}
            <span
              style={{
                fontSize: '11px',
                color: 'var(--color-text-muted)',
                fontWeight: 'normal'
              }}
            >
              (Optional)
            </span>
          </label>

          <select
            id="task-document-select"
            value={documentId || ''}
            onChange={(event) => setDocumentId(event.target.value)}
          >
            <option value="">-- No linked document --</option>
            {storedDocuments.map((doc) => (
              <option key={doc.id} value={doc.id}>
                📄 {doc.name} ({doc.type})
              </option>
            ))}
          </select>
        </div>

        <div className="task-form-actions">
          {(onCancel || editingTask) && (
            <button
              type="button"
              className="btn-secondary"
              onClick={handleCancel}
            >
              Cancel
            </button>
          )}

          <button type="submit" className="btn-primary">
            {editingTask ? 'Save Changes' : 'Add Task'}
          </button>
        </div>
      </form>
    </section>
  );
}

export default TaskForm;