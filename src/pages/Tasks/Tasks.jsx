import { useState, useMemo, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import {
  addTask,
  updateTask,
  deleteTask,
  setTasksLoading,
  setTasks,
  setTasksError
} from '../../redux/tasksSlice';
import {
  getCurrentUser,
  getUserRecords,
  createUserRecord,
  updateUserRecord,
  deleteUserRecord,
  getActiveSessionId,
  isSameActiveSession
} from '../../services/api';
import TaskList from '../../components/tasks/TaskList';
import TaskModal from '../../components/tasks/TaskModal';
import TaskDeleteModal from '../../components/tasks/TaskDeleteModal';
import ToastContainer from '../../components/tasks/ToastContainer';
import './Tasks.css';

const DEFAULT_CATEGORIES = ['Work', 'Personal', 'Vehicles', 'Bills', 'Appointments', 'College'];
const TASKS_PER_PAGE = 6;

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
  onUpdateTask
}) {
  const { taskId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const reduxTasks = useSelector((state) => state.tasks.tasks);
  const tasksLoading = useSelector((state) => state.tasks.loading);
  const tasksError = useSelector((state) => state.tasks.error);
  const loadedUserId = useSelector((state) => state.tasks.loadedUserId);
  const tasks = propTasks && propTasks.length > 0 ? propTasks : reduxTasks;

  const currentUser = getCurrentUser();
  const currentUserId = currentUser?.id || null;

  const [taskCategories, setTaskCategories] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [pendingTaskIds, setPendingTaskIds] = useState([]);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [taskPendingDelete, setTaskPendingDelete] = useState(null);
  const [toasts, setToasts] = useState([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [deadlineFilter, setDeadlineFilter] = useState('All');
  const [sortBy, setSortBy] = useState('dateAsc');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedTaskIds, setSelectedTaskIds] = useState([]);
  const [isBulkProcessing, setIsBulkProcessing] = useState(false);
  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = useState(false);

  useEffect(() => {
    if (!currentUserId) return;

    let ignore = false;
    const sessionId = getActiveSessionId();
    Promise.all([
      getUserRecords('taskCategories', currentUserId),
      getUserRecords('documents', currentUserId)
    ])
      .then(([cats, docs]) => {
        if (ignore || !isSameActiveSession(currentUserId, sessionId)) return;
        setTaskCategories(cats);
        setDocuments(docs);
      })
      .catch(() => {
        if (!ignore && isSameActiveSession(currentUserId, sessionId)) {
          setTaskCategories([]);
          setDocuments([]);
        }
      });

    return () => {
      ignore = true;
    };
  }, [currentUserId]);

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

  const isWaitingForTasks =
    !propTasks &&
    Boolean(currentUserId) &&
    (tasksLoading || (loadedUserId !== currentUserId && !tasksError));

  const editingTask = taskId
    ? tasks.find(
        (task) =>
          String(task.id) === String(taskId) &&
          Boolean(currentUserId) &&
          task.userId === currentUserId
      ) || null
    : null;

  const isModalOpen = isCreateModalOpen || Boolean(editingTask);

  const routeTaskError = location.state?.routeTaskError || '';

  useEffect(() => {
    if (!taskId || isWaitingForTasks || editingTask) {
      return;
    }

    navigate('/tasks', {
      replace: true,
      state: tasksError
        ? undefined
        : {
            routeTaskError: 'The requested task could not be found or is inaccessible.'
          }
    });
  }, [taskId, isWaitingForTasks, editingTask, tasksError, navigate]);

  const totalTasks = tasks.length;
  const pendingTasks = tasks.filter((t) => !t.completed).length;
  const highPriorityTasks = tasks.filter((t) => t.priority === 'High' && !t.completed).length;

  const categoryNames = taskCategories.map((c) => c.name).filter(Boolean);
  const baseCategories = categoryNames.length > 0 ? categoryNames : DEFAULT_CATEGORIES;
  const categorySet = new Set(baseCategories);
  tasks.forEach((t) => {
    if (t.category) categorySet.add(t.category);
  });
  const formCategoryNames = [...categorySet];
  const availableCategories = ['All', ...formCategoryNames];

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

  const totalPages = Math.ceil(filteredAndSortedTasks.length / TASKS_PER_PAGE);
  const safeCurrentPage = totalPages > 0 ? Math.min(currentPage, totalPages) : 1;
  const startIndex = (safeCurrentPage - 1) * TASKS_PER_PAGE;
  const paginatedTasks = filteredAndSortedTasks.slice(startIndex, startIndex + TASKS_PER_PAGE);

  const activeSelectedIds = selectedTaskIds.filter((selectedId) =>
    tasks.some(
      (t) =>
        String(t.id) === String(selectedId) &&
        (!currentUserId || !t.userId || t.userId === currentUserId)
    )
  );
  const visiblePageIds = paginatedTasks.map((t) => t.id);
  const allPageSelected =
    visiblePageIds.length > 0 &&
    visiblePageIds.every((id) =>
      activeSelectedIds.some((selectedId) => String(selectedId) === String(id))
    );
  const hasPendingSelectedTask = activeSelectedIds.some((id) =>
    pendingTaskIds.some((pendingId) => String(pendingId) === String(id))
  );

  const isFiltered =
    searchQuery.trim() !== '' ||
    categoryFilter !== 'All' ||
    priorityFilter !== 'All' ||
    statusFilter !== 'All' ||
    deadlineFilter !== 'All' ||
    sortBy !== 'dateAsc';

  const handleRetryTasks = async () => {
    if (!currentUserId || tasksLoading) return;
    const sessionUserId = currentUserId;
    const sessionId = getActiveSessionId();
    dispatch(setTasksLoading(true));

    try {
      const [serverTasks, cats, docs] = await Promise.all([
        getUserRecords('tasks', sessionUserId),
        getUserRecords('taskCategories', sessionUserId),
        getUserRecords('documents', sessionUserId)
      ]);
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      dispatch(setTasks({ tasks: serverTasks, userId: sessionUserId }));
      setTaskCategories(cats);
      setDocuments(docs);
    } catch (err) {
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      dispatch(setTasksError(err.message || 'Unable to load tasks from server.'));
    }
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('All');
    setPriorityFilter('All');
    setStatusFilter('All');
    setDeadlineFilter('All');
    setSortBy('dateAsc');
    setCurrentPage(1);
    setSelectedTaskIds([]);
  };

  const handleToggleSelectTask = (id) => {
    setSelectedTaskIds((prev) => {
      const exists = prev.some((itemId) => String(itemId) === String(id));
      if (exists) {
        return prev.filter((itemId) => String(itemId) !== String(id));
      }
      return [...prev, id];
    });
  };

  const handleToggleSelectAllPage = () => {
    if (allPageSelected) {
      setSelectedTaskIds((prev) =>
        prev.filter((itemId) => !visiblePageIds.some((id) => String(id) === String(itemId)))
      );
    } else {
      setSelectedTaskIds((prev) => {
        const next = [...prev];
        visiblePageIds.forEach((id) => {
          if (!next.some((itemId) => String(itemId) === String(id))) {
            next.push(id);
          }
        });
        return next;
      });
    }
  };

  const handleBulkComplete = async () => {
    if (
      !currentUserId ||
      isBulkProcessing ||
      hasPendingSelectedTask ||
      activeSelectedIds.length === 0
    ) {
      return;
    }

    const sessionUserId = currentUserId;
    const sessionId = getActiveSessionId();
    const targetIds = [...activeSelectedIds];
    setIsBulkProcessing(true);
    let completedCount = 0;
    let skippedCount = 0;
    const failedIds = [];
    const nowIso = new Date().toISOString();

    for (const selectedId of targetIds) {
      if (!isSameActiveSession(sessionUserId, sessionId)) {
        setIsBulkProcessing(false);
        return;
      }

      const target = tasks.find(
        (t) => String(t.id) === String(selectedId) && t.userId === sessionUserId
      );
      if (!target) continue;

      if (target.completed) {
        skippedCount += 1;
        continue;
      }

      try {
        const savedTask = await updateUserRecord(
          'tasks',
          target.id,
          {
            completed: true,
            completedAt: nowIso
          },
          sessionUserId,
          target
        );
        if (!isSameActiveSession(sessionUserId, sessionId)) {
          setIsBulkProcessing(false);
          return;
        }
        dispatch(updateTask(savedTask));
        completedCount += 1;
      } catch {
        if (!isSameActiveSession(sessionUserId, sessionId)) {
          setIsBulkProcessing(false);
          return;
        }
        failedIds.push(target.id);
      }
    }

    if (!isSameActiveSession(sessionUserId, sessionId)) {
      setIsBulkProcessing(false);
      return;
    }

    setSelectedTaskIds(failedIds);
    setIsBulkProcessing(false);

    if (failedIds.length > 0 && completedCount > 0) {
      showToast(
        `${completedCount} task(s) marked completed; ${failedIds.length} failed to update.`,
        'error'
      );
    } else if (failedIds.length > 0) {
      showToast('Unable to mark selected tasks as completed on JSON Server.', 'error');
    } else if (completedCount > 0) {
      showToast(`${completedCount} task(s) marked completed.`, 'success');
    } else if (skippedCount > 0) {
      showToast('Selected tasks are already completed.', 'info');
    }
  };

  const handleConfirmBulkDelete = async () => {
    if (
      !currentUserId ||
      isBulkProcessing ||
      hasPendingSelectedTask ||
      activeSelectedIds.length === 0
    ) {
      return;
    }

    const sessionUserId = currentUserId;
    const sessionId = getActiveSessionId();
    const targetIds = [...activeSelectedIds];
    setIsBulkProcessing(true);
    let deletedCount = 0;
    const failedIds = [];

    for (const selectedId of targetIds) {
      if (!isSameActiveSession(sessionUserId, sessionId)) {
        setIsBulkDeleteOpen(false);
        setIsBulkProcessing(false);
        return;
      }

      const target = tasks.find(
        (t) => String(t.id) === String(selectedId) && t.userId === sessionUserId
      );
      if (!target) continue;

      try {
        await deleteUserRecord('tasks', target.id, sessionUserId, target);
        if (!isSameActiveSession(sessionUserId, sessionId)) {
          setIsBulkDeleteOpen(false);
          setIsBulkProcessing(false);
          return;
        }
        if (String(editingTask?.id) === String(target.id)) {
          handleCloseModal();
        }
        dispatch(deleteTask(target.id));
        deletedCount += 1;
      } catch {
        if (!isSameActiveSession(sessionUserId, sessionId)) {
          setIsBulkDeleteOpen(false);
          setIsBulkProcessing(false);
          return;
        }
        failedIds.push(target.id);
      }
    }

    if (!isSameActiveSession(sessionUserId, sessionId)) {
      setIsBulkDeleteOpen(false);
      setIsBulkProcessing(false);
      return;
    }

    const nextTotalPages = Math.max(
      1,
      Math.ceil((filteredAndSortedTasks.length - deletedCount) / TASKS_PER_PAGE)
    );
    setCurrentPage((prev) => Math.min(prev, nextTotalPages));
    setSelectedTaskIds(failedIds);
    setIsBulkDeleteOpen(false);
    setIsBulkProcessing(false);

    if (failedIds.length > 0 && deletedCount > 0) {
      showToast(
        `${deletedCount} task(s) deleted; ${failedIds.length} failed to delete.`,
        'error'
      );
    } else if (failedIds.length > 0) {
      showToast('Unable to delete selected tasks from JSON Server.', 'error');
    } else if (deletedCount > 0) {
      showToast(`${deletedCount} selected task(s) deleted.`, 'info');
    }
  };

  const handleOpenCreateModal = () => {
    if (taskId) {
      navigate('/tasks');
    }
    setIsCreateModalOpen(true);
  };

  const handleStartEdit = (task) => {
    if (
      !task ||
      !task.id ||
      isBulkProcessing ||
      pendingTaskIds.some((pendingId) => String(pendingId) === String(task.id))
    ) {
      return;
    }
    setIsCreateModalOpen(false);
    navigate(`/tasks/${task.id}/edit`);
  };

  const handleCloseModal = () => {
    setIsCreateModalOpen(false);
    if (taskId) {
      navigate('/tasks');
    }
  };

  const handleAddCategory = async (categoryName) => {
    const trimmed = categoryName.trim();
    if (!currentUserId) {
      throw new Error('Authentication required. Please log in again.');
    }

    const existing = taskCategories.find(
      (c) => (c.name || '').trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (existing) {
      return existing.name;
    }

    const serverCats = await getUserRecords('taskCategories', currentUserId);
    const serverMatch = serverCats.find(
      (c) => (c.name || '').trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (serverMatch) {
      setTaskCategories(serverCats);
      return serverMatch.name;
    }

    const created = await createUserRecord(
      'taskCategories',
      {
        id: `cat-${currentUserId}-${Date.now()}`,
        name: trimmed
      },
      currentUserId
    );
    setTaskCategories((prev) => [...prev, created]);
    return created.name;
  };

  const handleCreateTask = async (newTask) => {
    if (!currentUserId) {
      throw new Error('Authentication required.');
    }
    const sessionUserId = currentUserId;
    const sessionId = getActiveSessionId();
    const nowIso = new Date().toISOString();
    const taskPayload = {
      ...newTask,
      createdAt: newTask.createdAt || nowIso,
      completedAt: newTask.completed ? newTask.completedAt || nowIso : null
    };
    const savedTask = await createUserRecord('tasks', taskPayload, sessionUserId);
    if (!isSameActiveSession(sessionUserId, sessionId)) {
      return;
    }
    dispatch(addTask(savedTask));
    if (onAddTask) {
      onAddTask(savedTask);
    }
    handleCloseModal();
    showToast(`Task "${savedTask.title}" created successfully.`, 'success');
  };

  const handleUpdateTask = async (updatedTask) => {
    if (!currentUserId) {
      throw new Error('Authentication required.');
    }
    const sessionUserId = currentUserId;
    const sessionId = getActiveSessionId();
    const { id, ...taskUpdates } = updatedTask;
    const target = tasks.find((t) => String(t.id) === String(id)) || editingTask;
    const savedTask = await updateUserRecord(
      'tasks',
      id,
      taskUpdates,
      sessionUserId,
      target
    );
    if (!isSameActiveSession(sessionUserId, sessionId)) {
      return;
    }
    dispatch(updateTask(savedTask));
    if (onUpdateTask) {
      onUpdateTask(savedTask);
    }
    handleCloseModal();
    showToast(`Task "${savedTask.title}" updated successfully.`, 'success');
  };

  const handleToggleComplete = async (id) => {
    if (
      !currentUserId ||
      isBulkProcessing ||
      pendingTaskIds.some((pendingId) => String(pendingId) === String(id))
    ) {
      return;
    }
    const task = tasks.find((t) => String(t.id) === String(id));
    if (!task) return;

    const sessionUserId = currentUserId;
    const sessionId = getActiveSessionId();
    const nextCompleted = !task.completed;
    const nowIso = new Date().toISOString();
    setPendingTaskIds((prev) => [...prev, id]);

    try {
      const savedTask = await updateUserRecord(
        'tasks',
        id,
        {
          completed: nextCompleted,
          completedAt: nextCompleted ? nowIso : null
        },
        sessionUserId,
        task
      );
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      dispatch(updateTask(savedTask));
      if (onToggleComplete) {
        onToggleComplete(id);
      }

      showToast(
        savedTask.completed
          ? `Task "${savedTask.title}" marked completed.`
          : `Task "${savedTask.title}" marked incomplete.`,
        savedTask.completed ? 'success' : 'info'
      );
    } catch (err) {
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      showToast(err.message || 'Unable to update task status on server.', 'error');
    } finally {
      setPendingTaskIds((prev) => prev.filter((itemId) => String(itemId) !== String(id)));
    }
  };

  const handleRequestDelete = (taskIdToDelete) => {
    if (
      isBulkProcessing ||
      pendingTaskIds.some((pendingId) => String(pendingId) === String(taskIdToDelete))
    ) {
      return;
    }
    const target = tasks.find((t) => t.id === taskIdToDelete);
    if (target) {
      setTaskPendingDelete(target);
    }
  };

  const handleConfirmDelete = async (taskToDelete) => {
    if (
      !taskToDelete ||
      !currentUserId ||
      isBulkProcessing ||
      pendingTaskIds.some((pendingId) => String(pendingId) === String(taskToDelete.id))
    ) {
      return;
    }
    const sessionUserId = currentUserId;
    const sessionId = getActiveSessionId();
    setPendingTaskIds((prev) => [...prev, taskToDelete.id]);

    try {
      await deleteUserRecord('tasks', taskToDelete.id, sessionUserId, taskToDelete);
      if (!isSameActiveSession(sessionUserId, sessionId)) return;

      if (String(editingTask?.id) === String(taskToDelete.id)) {
        handleCloseModal();
      }
      setTaskPendingDelete(null);

      dispatch(deleteTask(taskToDelete.id));
      const nextTotalPages = Math.max(
        1,
        Math.ceil((filteredAndSortedTasks.length - 1) / TASKS_PER_PAGE)
      );
      setCurrentPage((prev) => Math.min(prev, nextTotalPages));
      if (onDeleteTask) {
        onDeleteTask(taskToDelete.id);
      }

      showToast(`Task "${taskToDelete.title}" deleted.`, 'info', {
        label: 'Undo',
        onClick: () => handleUndoDelete(taskToDelete, sessionUserId, sessionId)
      });
    } catch (err) {
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      setTaskPendingDelete(null);
      showToast(err.message || 'Unable to delete task from server.', 'error');
    } finally {
      setPendingTaskIds((prev) =>
        prev.filter((itemId) => String(itemId) !== String(taskToDelete.id))
      );
    }
  };

  const handleUndoDelete = async (taskToRestore, expectedUserId = currentUserId, expectedSessionId = getActiveSessionId()) => {
    if (!taskToRestore || !expectedUserId || !isSameActiveSession(expectedUserId, expectedSessionId)) {
      return;
    }

    try {
      const restoredTask = await createUserRecord('tasks', taskToRestore, expectedUserId);
      if (!isSameActiveSession(expectedUserId, expectedSessionId)) return;
      dispatch(addTask(restoredTask));
      if (onAddTask) {
        onAddTask(restoredTask);
      }
      showToast(`Task "${restoredTask.title}" restored.`, 'success');
    } catch (err) {
      if (!isSameActiveSession(expectedUserId, expectedSessionId)) return;
      showToast(err.message || 'Unable to restore task on server.', 'error');
    }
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
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
              setSelectedTaskIds([]);
            }}
          />
        </div>

        <div className="filters-row">
          <div className="filter-item">
            <label htmlFor="filter-category">Category</label>
            <select
              id="filter-category"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setCurrentPage(1);
                setSelectedTaskIds([]);
              }}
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
              onChange={(e) => {
                setPriorityFilter(e.target.value);
                setCurrentPage(1);
                setSelectedTaskIds([]);
              }}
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
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
                setSelectedTaskIds([]);
              }}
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
              onChange={(e) => {
                setDeadlineFilter(e.target.value);
                setCurrentPage(1);
                setSelectedTaskIds([]);
              }}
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
              onChange={(e) => {
                setSortBy(e.target.value);
                setCurrentPage(1);
                setSelectedTaskIds([]);
              }}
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

      {(tasksError || routeTaskError) && (
        <div
          role="alert"
          style={{
            color: 'var(--color-error)',
            backgroundColor: 'var(--color-error-bg)',
            padding: '10px 14px',
            borderRadius: 'var(--radius-btn)',
            fontSize: '13px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap'
          }}
        >
          <span>⚠️ {routeTaskError || tasksError}</span>
          {tasksError && (
            <button
              type="button"
              className="btn-secondary"
              onClick={handleRetryTasks}
              disabled={tasksLoading}
              style={{ flexShrink: 0, padding: '6px 12px', fontSize: '12px' }}
            >
              {tasksLoading ? 'Retrying...' : 'Retry'}
            </button>
          )}
        </div>
      )}

      {(tasksLoading || isWaitingForTasks) && tasks.length === 0 ? (
        <div className="empty-tasks-card">
          <p className="empty-tasks-title">Loading tasks...</p>
          <p className="empty-tasks-description">Fetching your tasks from JSON Server.</p>
        </div>
      ) : tasksError && tasks.length === 0 ? (
        <div className="empty-tasks-card">
          <p className="empty-tasks-title">Unable to load tasks</p>
          <p className="empty-tasks-description">
            JSON Server could not be reached. Start the server and click Retry to load your tasks.
          </p>
          <button
            type="button"
            className="btn-primary"
            onClick={handleRetryTasks}
            disabled={tasksLoading}
          >
            {tasksLoading ? 'Retrying...' : 'Retry'}
          </button>
        </div>
      ) : filteredAndSortedTasks.length === 0 ? (
        <div className="empty-tasks-card">
          <p className="empty-tasks-title">
            {isFiltered && tasks.length > 0 ? 'No matching tasks' : 'No tasks yet'}
          </p>
          <p className="empty-tasks-description">
            {isFiltered && tasks.length > 0
              ? 'No tasks match your current filter settings. Try clearing your filters.'
              : 'You do not have any tasks yet. Click "+ Add Task" to create your first action item.'}
          </p>
          {isFiltered && tasks.length > 0 ? (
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
        <>
          {tasksLoading && (
            <div
              style={{
                fontSize: '12.5px',
                color: 'var(--color-text-secondary)'
              }}
            >
              Loading tasks from JSON Server...
            </div>
          )}

          <div className="bulk-actions-bar">
            <label className="bulk-select-all-label">
              <input
                type="checkbox"
                className="task-select-checkbox"
                checked={allPageSelected}
                onChange={handleToggleSelectAllPage}
                disabled={isBulkProcessing}
              />
              <span>Select All (Page)</span>
            </label>

            <span className="bulk-selected-count">
              {activeSelectedIds.length} selected
            </span>

            {activeSelectedIds.length > 0 && (
              <div className="bulk-action-buttons">
                <button
                  type="button"
                  className="btn-secondary bulk-action-btn"
                  onClick={handleBulkComplete}
                  disabled={isBulkProcessing || hasPendingSelectedTask}
                >
                  {isBulkProcessing ? 'Processing...' : 'Mark Selected as Completed'}
                </button>
                <button
                  type="button"
                  className="btn-danger bulk-action-btn"
                  onClick={() => setIsBulkDeleteOpen(true)}
                  disabled={isBulkProcessing || hasPendingSelectedTask}
                >
                  Delete Selected
                </button>
                <button
                  type="button"
                  className="btn-secondary bulk-action-btn"
                  onClick={() => setSelectedTaskIds([])}
                  disabled={isBulkProcessing}
                >
                  Clear Selection
                </button>
              </div>
            )}
          </div>

          <TaskList
            tasks={paginatedTasks}
            onToggleComplete={handleToggleComplete}
            onDeleteTask={handleRequestDelete}
            onEditTask={handleStartEdit}
            editingTaskId={editingTask?.id}
            documents={documents}
            selectedTaskIds={activeSelectedIds}
            onToggleSelect={handleToggleSelectTask}
            isBulkProcessing={isBulkProcessing}
            pendingTaskIds={pendingTaskIds}
          />

          {filteredAndSortedTasks.length > TASKS_PER_PAGE && (
            <nav className="tasks-pagination" aria-label="Tasks pagination">
              <span className="pagination-info">
                Page {safeCurrentPage} of {totalPages} ({filteredAndSortedTasks.length} tasks)
              </span>
              <div className="pagination-controls">
                <button
                  type="button"
                  className="btn-pagination"
                  onClick={() => setCurrentPage(safeCurrentPage - 1)}
                  disabled={safeCurrentPage <= 1}
                >
                  ← Previous
                </button>
                <button
                  type="button"
                  className="btn-pagination"
                  onClick={() => setCurrentPage(safeCurrentPage + 1)}
                  disabled={safeCurrentPage >= totalPages}
                >
                  Next →
                </button>
              </div>
            </nav>
          )}
        </>
      )}

      <TaskModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        editingTask={editingTask}
        onAddTask={handleCreateTask}
        onUpdateTask={handleUpdateTask}
        categories={formCategoryNames}
        onAddCategory={handleAddCategory}
        documents={documents}
      />

      <TaskDeleteModal
        isOpen={Boolean(taskPendingDelete)}
        task={taskPendingDelete}
        onConfirm={handleConfirmDelete}
        onClose={() => setTaskPendingDelete(null)}
      />

      <TaskDeleteModal
        isOpen={isBulkDeleteOpen}
        bulkCount={activeSelectedIds.length}
        onConfirm={handleConfirmBulkDelete}
        onClose={() => setIsBulkDeleteOpen(false)}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default Tasks;