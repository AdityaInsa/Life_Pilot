import { useState, useMemo, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { addTask, updateTask, deleteTask, toggleTaskComplete } from '../../redux/tasksSlice';
import TaskList from '../../components/tasks/TaskList';
import TaskModal from '../../components/tasks/TaskModal';
import TaskDeleteModal from '../../components/tasks/TaskDeleteModal';
import ToastContainer from '../../components/tasks/ToastContainer';
import './Tasks.css';

const DEFAULT_CATEGORIES = ['Work', 'Personal', 'Vehicles', 'Bills', 'Appointments', 'College'];

const priorityWeight = {
  High: 3,
  Medium: 2,
  Low: 1
};

function parseTaskDate(dueDateStr) {
  if (!dueDateStr || typeof dueDateStr !== 'string') {
    return null;
  }

  const parts = dueDateStr.trim().split('-');
  if (parts.length === 3) {
    const year = Number(parts[0]);
    const month = Number(parts[1]);
    const day = Number(parts[2]);

    const date = new Date(year, month - 1, day);
    if (!Number.isNaN(date.getTime())) {
      date.setHours(0, 0, 0, 0);
      return date;
    }
  }

  return null;
}

function getTaskDiffDays(dueDateStr) {
  const taskDate = parseTaskDate(dueDateStr);
  if (!taskDate) {
    return null;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return Math.round((taskDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function Tasks({
  tasks: propTasks,
  onToggleComplete,
  onAddTask,
  onDeleteTask,
  onUpdateTask,
  initialEditingTaskId,
  onClearInitialEditingTaskId
}) {
  const dispatch = useDispatch();
  const reduxTasks = useSelector((state) => state.tasks.tasks);
  const tasks = propTasks && propTasks.length > 0 ? propTasks : reduxTasks;

  const [editingTask, setEditingTask] = useState(() => {
    return initialEditingTaskId
      ? tasks.find((task) => task.id === initialEditingTaskId) || null
      : null;
  });

  const [isModalOpen, setIsModalOpen] = useState(Boolean(initialEditingTaskId));
  const [taskPendingDelete, setTaskPendingDelete] = useState(null);
  const [toasts, setToasts] = useState([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [deadlineFilter, setDeadlineFilter] = useState('All');
  const [sortBy, setSortBy] = useState('dateAsc');

  const dismissToast = (id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const showToast = (message, type = 'info', action = null) => {
    const toastId = `toast-${Date.now()}`;
    const newToast = {
      id: toastId,
      message,
      type,
      action
    };

    setToasts((prev) => [...prev, newToast]);

    setTimeout(() => {
      dismissToast(toastId);
    }, 5000);
  };

  useEffect(() => {
    return () => {
      if (onClearInitialEditingTaskId) {
        onClearInitialEditingTaskId();
      }
    };
  }, [onClearInitialEditingTaskId]);

  const totalTasks = tasks.length;
  const pendingTasks = tasks.filter((t) => !t.completed).length;
  const highPriorityTasks = tasks.filter((t) => t.priority === 'High' && !t.completed).length;

  const availableCategories = useMemo(() => {
    const categorySet = new Set(DEFAULT_CATEGORIES);

    try {
      const saved = localStorage.getItem('categories');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          parsed.forEach((cat) => {
            if (typeof cat === 'string' && cat.trim()) {
              categorySet.add(cat.trim());
            }
          });
        }
      }
    } catch {
      void null;
    }

    tasks.forEach((t) => {
      if (t.category) {
        categorySet.add(t.category);
      }
    });

    return ['All', ...categorySet];
  }, [tasks]);

  const filteredAndSortedTasks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = tasks.filter((task) => {
      if (query && !(task.title || '').toLowerCase().includes(query)) {
        return false;
      }

      if (categoryFilter !== 'All' && task.category !== categoryFilter) {
        return false;
      }

      if (priorityFilter !== 'All' && task.priority !== priorityFilter) {
        return false;
      }

      if (statusFilter === 'Pending' && task.completed) {
        return false;
      }

      if (statusFilter === 'Completed' && !task.completed) {
        return false;
      }

      if (deadlineFilter !== 'All') {
        const diff = getTaskDiffDays(task.dueDate);

        if (deadlineFilter === 'no_date' && diff !== null) {
          return false;
        }

        if (deadlineFilter === 'overdue' && (task.completed || diff === null || diff >= 0)) {
          return false;
        }

        if (deadlineFilter === 'today' && (task.completed || diff !== 0)) {
          return false;
        }

        if (
          deadlineFilter === 'upcoming_7' &&
          (task.completed || diff === null || diff < 0 || diff > 7)
        ) {
          return false;
        }
      }

      return true;
    });

    return [...filtered].sort((a, b) => {
      const aDate = parseTaskDate(a.dueDate);
      const bDate = parseTaskDate(b.dueDate);

      if (sortBy === 'dateAsc' || sortBy === 'dateDesc') {
        if (!aDate && !bDate) return 0;
        if (!aDate) return 1;
        if (!bDate) return -1;
        return sortBy === 'dateAsc'
          ? aDate.getTime() - bDate.getTime()
          : bDate.getTime() - aDate.getTime();
      }

      if (sortBy === 'priorityDesc') {
        const diff = (priorityWeight[b.priority] || 0) - (priorityWeight[a.priority] || 0);
        if (diff !== 0) return diff;
        if (aDate && bDate) return aDate.getTime() - bDate.getTime();
        if (!aDate && bDate) return 1;
        if (aDate && !bDate) return -1;
        return 0;
      }

      if (sortBy === 'titleAsc') {
        return (a.title || '').localeCompare(b.title || '');
      }

      return 0;
    });
  }, [tasks, searchQuery, categoryFilter, priorityFilter, statusFilter, deadlineFilter, sortBy]);

  const isFiltered =
    searchQuery.trim() !== '' ||
    categoryFilter !== 'All' ||
    priorityFilter !== 'All' ||
    statusFilter !== 'All' ||
    deadlineFilter !== 'All' ||
    sortBy !== 'dateAsc';

  const handleResetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('All');
    setPriorityFilter('All');
    setStatusFilter('All');
    setDeadlineFilter('All');
    setSortBy('dateAsc');
  };

  const handleOpenCreateModal = () => {
    setEditingTask(null);
    setIsModalOpen(true);
  };

  const handleStartEdit = (task) => {
    setEditingTask(task);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setEditingTask(null);
    setIsModalOpen(false);
    if (onClearInitialEditingTaskId) {
      onClearInitialEditingTaskId();
    }
  };

  const handleCreateTask = (newTask) => {
    dispatch(addTask(newTask));
    if (onAddTask) {
      onAddTask(newTask);
    }
    handleCloseModal();
    showToast(`Task "${newTask.title}" created successfully.`, 'success');
  };

  const handleUpdateTask = (updatedTask) => {
    dispatch(updateTask(updatedTask));
    if (onUpdateTask) {
      onUpdateTask(updatedTask);
    }
    handleCloseModal();
    showToast(`Task "${updatedTask.title}" updated successfully.`, 'success');
  };

  const handleToggleComplete = (id) => {
    const task = tasks.find((t) => t.id === id);
    dispatch(toggleTaskComplete(id));
    if (onToggleComplete) {
      onToggleComplete(id);
    }

    const willBeCompleted = task ? !task.completed : true;
    showToast(
      willBeCompleted
        ? `Task "${task ? task.title : 'Task'}" marked completed.`
        : `Task "${task ? task.title : 'Task'}" marked incomplete.`,
      willBeCompleted ? 'success' : 'info'
    );
  };

  const handleRequestDelete = (taskId) => {
    const target = tasks.find((t) => t.id === taskId);
    if (target) {
      setTaskPendingDelete(target);
    }
  };

  const handleConfirmDelete = (taskToDelete) => {
    if (!taskToDelete) return;

    if (editingTask?.id === taskToDelete.id) {
      handleCloseModal();
    }

    setTaskPendingDelete(null);

    dispatch(deleteTask(taskToDelete.id));
    if (onDeleteTask) {
      onDeleteTask(taskToDelete.id);
    }

    showToast(`Task "${taskToDelete.title}" deleted.`, 'info', {
      label: 'Undo',
      onClick: () => handleUndoDelete(taskToDelete)
    });
  };

  const handleUndoDelete = (taskToRestore) => {
    if (!taskToRestore) return;

    dispatch(addTask(taskToRestore));
    if (onAddTask) {
      onAddTask(taskToRestore);
    }

    showToast(`Task "${taskToRestore.title}" restored.`, 'success');
  };

  return (
    <div className="page-tasks">
      <header className="page-header">
        <div className="header-title-group">
          <h1 className="page-title">Tasks</h1>
          <p className="page-subtitle">
            Track, organize, and manage your personal action items.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="header-summary-chips">
            <span className="summary-chip">{totalTasks} Total</span>
            <span className="summary-chip">{pendingTasks} Pending</span>
            <span className="summary-chip">{highPriorityTasks} High Priority</span>
          </div>

          <button
            type="button"
            className="btn-primary"
            onClick={handleOpenCreateModal}
          >
            + Add Task
          </button>
        </div>
      </header>

      <section className="tasks-filter-bar">
        <div className="search-group">
          <svg
            className="search-icon"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="search"
            className="tasks-search-input"
            placeholder="Search tasks by title..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="filters-row">
          <div className="filter-item">
            <label htmlFor="filter-category">Category</label>
            <select
              id="filter-category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === 'All' ? 'All Categories' : cat}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-item">
            <label htmlFor="filter-priority">Priority</label>
            <select
              id="filter-priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
            >
              <option value="All">All Priorities</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>

          <div className="filter-item">
            <label htmlFor="filter-status">Status</label>
            <select
              id="filter-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="All">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Completed">Completed</option>
            </select>
          </div>

          <div className="filter-item">
            <label htmlFor="filter-deadline">Due Window</label>
            <select
              id="filter-deadline"
              value={deadlineFilter}
              onChange={(e) => setDeadlineFilter(e.target.value)}
            >
              <option value="All">All Dates</option>
              <option value="overdue">Overdue</option>
              <option value="today">Due Today</option>
              <option value="upcoming_7">Next 7 Days</option>
              <option value="no_date">No Date Set</option>
            </select>
          </div>

          <div className="filter-item">
            <label htmlFor="filter-sort">Sort By</label>
            <select
              id="filter-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="dateAsc">Due Date (Earliest)</option>
              <option value="dateDesc">Due Date (Latest)</option>
              <option value="priorityDesc">Priority (High to Low)</option>
              <option value="titleAsc">Title (A to Z)</option>
            </select>
          </div>

          {isFiltered && (
            <button
              type="button"
              className="btn-reset-filters"
              onClick={handleResetFilters}
            >
              Reset Filters
            </button>
          )}
        </div>
      </section>

      {filteredAndSortedTasks.length === 0 ? (
        <div className="empty-tasks-card">
          <p className="empty-tasks-title">No tasks found</p>
          <p className="empty-tasks-description">
            {isFiltered
              ? 'No tasks match your current filter settings. Try clearing your filters.'
              : 'You do not have any tasks yet. Click "+ Add Task" to create your first action item.'}
          </p>
          {isFiltered ? (
            <button
              type="button"
              className="btn-secondary"
              onClick={handleResetFilters}
            >
              Clear All Filters
            </button>
          ) : (
            <button
              type="button"
              className="btn-primary"
              onClick={handleOpenCreateModal}
            >
              + Create First Task
            </button>
          )}
        </div>
      ) : (
        <TaskList
          tasks={filteredAndSortedTasks}
          onToggleComplete={handleToggleComplete}
          onDeleteTask={handleRequestDelete}
          onEditTask={handleStartEdit}
          editingTaskId={editingTask?.id}
        />
      )}

      <TaskModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        editingTask={editingTask}
        onAddTask={handleCreateTask}
        onUpdateTask={handleUpdateTask}
      />

      <TaskDeleteModal
        isOpen={Boolean(taskPendingDelete)}
        task={taskPendingDelete}
        onConfirm={handleConfirmDelete}
        onCancel={() => setTaskPendingDelete(null)}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default Tasks;