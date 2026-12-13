import { useState, useEffect } from 'react';
import { getCurrentUser, getUserRecords, createUserRecord } from '../../services/api';

const DEFAULT_CATEGORIES = ['Work', 'Personal', 'Vehicles', 'Bills', 'Appointments', 'College'];

function TaskForm({
  onAddTask,
  editingTask,
  onUpdateTask,
  onCancel,
  inModal = false,
  onError,
  categories: propCategories,
  onAddCategory,
  documents: propDocuments,
  initialDueDate = ''
}) {
  const [localCategories, setLocalCategories] = useState(DEFAULT_CATEGORIES);
  const [localDocuments, setLocalDocuments] = useState([]);

  const [title, setTitle] = useState(editingTask?.title || '');
  const [category, setCategory] = useState(editingTask?.category || '');
  const [priority, setPriority] = useState(editingTask?.priority || '');
  const [dueDate, setDueDate] = useState(editingTask?.dueDate || initialDueDate || '');
  const [documentId, setDocumentId] = useState(editingTask?.documentId || '');
  const [newCategory, setNewCategory] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAddingCategory, setIsAddingCategory] = useState(false);

  const activeCategories = Array.isArray(propCategories) ? propCategories : localCategories;
  const categories =
    editingTask?.category && !activeCategories.includes(editingTask.category)
      ? [...activeCategories, editingTask.category]
      : activeCategories;

  const storedDocuments = Array.isArray(propDocuments) ? propDocuments : localDocuments;

  useEffect(() => {
    const currentUser = getCurrentUser();
    if (!currentUser?.id) return;
    let ignore = false;

    if (!Array.isArray(propCategories)) {
      getUserRecords('taskCategories', currentUser.id)
        .then((cats) => {
          if (ignore) return;
          const names = cats.map((c) => c.name).filter(Boolean);
          if (names.length > 0) {
            setLocalCategories(names);
          }
        })
        .catch(() => {
          void null;
        });
    }

    if (!Array.isArray(propDocuments)) {
      getUserRecords('documents', currentUser.id)
        .then((docs) => {
          if (!ignore) {
            setLocalDocuments(docs);
          }
        })
        .catch(() => {
          void null;
        });
    }

    return () => {
      ignore = true;
    };
  }, [propCategories, propDocuments]);

  const showError = (message) => {
    setError(message);
    if (onError) {
      onError(message);
    }
  };

  const handleAddCategory = async (event) => {
    if (event) {
      event.preventDefault();
    }
    if (isAddingCategory) return;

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

    setIsAddingCategory(true);
    setError('');
    try {
      let savedName = trimmed;
      if (onAddCategory) {
        savedName = await onAddCategory(trimmed);
      } else {
        const currentUser = getCurrentUser();
        if (!currentUser?.id) {
          throw new Error('Authentication required.');
        }
        const existingServerCats = await getUserRecords('taskCategories', currentUser.id);
        const serverMatch = existingServerCats.find(
          (c) => (c.name || '').trim().toLowerCase() === trimmed.toLowerCase()
        );
        if (serverMatch) {
          savedName = serverMatch.name;
        } else {
          const created = await createUserRecord(
            'taskCategories',
            {
              id: `cat-${currentUser.id}-${Date.now()}`,
              name: trimmed
            },
            currentUser.id
          );
          savedName = created.name || trimmed;
        }
        setLocalCategories((prev) =>
          prev.some((c) => c.toLowerCase() === savedName.toLowerCase()) ? prev : [...prev, savedName]
        );
      }
      setCategory(savedName);
      setNewCategory('');
      setError('');
    } catch (err) {
      showError(err.message || 'Unable to save new category to server.');
    } finally {
      setIsAddingCategory(false);
    }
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

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;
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

    const parsedDocId = documentId
      ? /^\d+$/.test(String(documentId))
        ? Number(documentId)
        : documentId
      : null;

    const taskData = {
      title: trimmedTitle,
      category,
      priority,
      dueDate,
      documentId: parsedDocId
    };

    setIsSubmitting(true);
    try {
      if (editingTask) {
        if (onUpdateTask) {
          await onUpdateTask({ ...editingTask, ...taskData });
        }
      } else {
        if (onAddTask) {
          const nowIso = new Date().toISOString();
          await onAddTask({
            id: Date.now(),
            ...taskData,
            completed: false,
            createdAt: nowIso,
            completedAt: null
          });
        }
      }
      handleCancel();
    } catch (err) {
      showError(err.message || 'Failed to save task to server.');
    } finally {
      setIsSubmitting(false);
    }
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
            disabled={isAddingCategory || isSubmitting}
          >
            {isAddingCategory ? 'Adding...' : '+ Add Category'}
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

          <button type="submit" className="btn-primary" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : editingTask ? 'Save Changes' : 'Add Task'}
          </button>
        </div>
      </form>
    </section>
  );
}

export default TaskForm;