import { useState, useMemo, useEffect, useCallback } from 'react';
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
import StatCard from '../../components/common/StatCard/StatCard';
import TaskCard from '../../components/tasks/TaskCard';
import TaskModal from '../../components/tasks/TaskModal';
import InteractiveCalendar from '../../components/dashboard/InteractiveCalendar';
import SmartActionCenter from '../../components/dashboard/SmartActionCenter';
import { getAllDashboardEvents } from '../../utils/dashboardEvents';
import { fetchFestivals } from '../../services/festivalService';
import { getExpiryStatus } from '../../data/initialData.js';
import './Dashboard.css';

function toLocalDateKey(dateObj) {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseTimestampToLocalDateKey(value) {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return toLocalDateKey(parsed);
}

function Dashboard({ tasks: propTasks, onToggleComplete, onDeleteTask, onNavigate, onEditTask }) {
  const dispatch = useDispatch();
  const reduxTasks = useSelector((state) => state.tasks.tasks);
  const tasksLoading = useSelector((state) => state.tasks.loading);
  const tasksError = useSelector((state) => state.tasks.error);
  const loadedUserId = useSelector((state) => state.tasks.loadedUserId);
  const tasks = propTasks || reduxTasks;

  const currentUser = getCurrentUser();
  const currentUserId = currentUser?.id || null;

  const [storedBills, setStoredBills] = useState([]);
  const [storedSubs, setStoredSubs] = useState([]);
  const [storedVehicles, setStoredVehicles] = useState([]);
  const [storedDocs, setStoredDocs] = useState([]);
  const [storedWarranties, setStoredWarranties] = useState([]);
  const [storedAppts, setStoredAppts] = useState([]);
  const [storedReminders, setStoredReminders] = useState([]);
  const [storedTaskCategories, setStoredTaskCategories] = useState([]);
  const [dataLoading, setDataLoading] = useState(Boolean(currentUserId));
  const [hasLoadedData, setHasLoadedData] = useState(false);
  const [dataError, setDataError] = useState('');
  const [actionError, setActionError] = useState('');
  const [pendingTaskIds, setPendingTaskIds] = useState([]);
  const [calendarTaskDate, setCalendarTaskDate] = useState(null);

  const handleToggleComplete = async (id) => {
    if (!currentUserId || pendingTaskIds.some((itemId) => String(itemId) === String(id))) return;
    const target = tasks.find((t) => String(t.id) === String(id));
    if (!target) return;

    const sessionUserId = currentUserId;
    const sessionId = getActiveSessionId();
    const nextCompleted = !target.completed;
    const nowIso = new Date().toISOString();
    setPendingTaskIds((prev) => [...prev, id]);
    setActionError('');

    try {
      const savedTask = await updateUserRecord(
        'tasks',
        id,
        {
          completed: nextCompleted,
          completedAt: nextCompleted ? nowIso : null
        },
        sessionUserId,
        target
      );
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      dispatch(updateTask(savedTask));
      if (onToggleComplete) {
        onToggleComplete(id);
      }
    } catch (err) {
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      setActionError(err.message || 'Unable to update task status on JSON Server.');
    } finally {
      setPendingTaskIds((prev) => prev.filter((itemId) => String(itemId) !== String(id)));
    }
  };

  const handleDeleteTask = async (id) => {
    if (!currentUserId || pendingTaskIds.some((itemId) => String(itemId) === String(id))) return;
    const target = tasks.find((t) => String(t.id) === String(id));
    if (!target) return;

    const sessionUserId = currentUserId;
    const sessionId = getActiveSessionId();
    setPendingTaskIds((prev) => [...prev, id]);
    setActionError('');

    try {
      await deleteUserRecord('tasks', id, sessionUserId, target);
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      dispatch(deleteTask(id));
      if (onDeleteTask) {
        onDeleteTask(id);
      }
    } catch (err) {
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      setActionError(err.message || 'Unable to delete task from JSON Server.');
    } finally {
      setPendingTaskIds((prev) => prev.filter((itemId) => String(itemId) !== String(id)));
    }
  };

  const [activeView, setActiveView] = useState('overview');
  const [festivals, setFestivals] = useState([]);
  const [festivalsLoading, setFestivalsLoading] = useState(true);

  const loadDashboardData = useCallback(async () => {
    if (!currentUserId) return null;

    const [bills, subs, vehicles, docs, warranties, appts, reminders, taskCategories] =
      await Promise.all([
        getUserRecords('bills', currentUserId),
        getUserRecords('subscriptions', currentUserId),
        getUserRecords('vehicles', currentUserId),
        getUserRecords('documents', currentUserId),
        getUserRecords('warranties', currentUserId),
        getUserRecords('appointments', currentUserId),
        getUserRecords('reminders', currentUserId),
        getUserRecords('taskCategories', currentUserId)
      ]);

    return { bills, subs, vehicles, docs, warranties, appts, reminders, taskCategories };
  }, [currentUserId]);

  useEffect(() => {
    let isMounted = true;
    const initialYear = new Date().getFullYear();

    fetchFestivals(initialYear)
      .then((res) => {
        if (isMounted) {
          const list = res?.data || (Array.isArray(res) ? res : []);
          setFestivals(list);
        }
      })
      .catch((err) => {
        console.warn('Dashboard failed to load initial holidays:', err);
      })
      .finally(() => {
        if (isMounted) setFestivalsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!currentUserId) return;

    let ignore = false;
    let latestRequestNum = 0;
    const sessionUserId = currentUserId;
    const sessionId = getActiveSessionId();

    const refreshDashboard = () => {
      const requestNum = latestRequestNum + 1;
      latestRequestNum = requestNum;

      loadDashboardData()
        .then((data) => {
          if (
            ignore ||
            requestNum !== latestRequestNum ||
            !data ||
            !isSameActiveSession(sessionUserId, sessionId)
          ) {
            return;
          }
          setStoredBills(data.bills);
          setStoredSubs(data.subs);
          setStoredVehicles(data.vehicles);
          setStoredDocs(data.docs);
          setStoredWarranties(data.warranties);
          setStoredAppts(data.appts);
          setStoredReminders(data.reminders);
          setStoredTaskCategories(data.taskCategories || []);
          setDataError('');
          setHasLoadedData(true);
        })
        .catch((err) => {
          if (
            ignore ||
            requestNum !== latestRequestNum ||
            !isSameActiveSession(sessionUserId, sessionId)
          ) {
            return;
          }
          setDataError(err.message || 'Unable to connect to JSON Server.');
        })
        .finally(() => {
          if (
            !ignore &&
            requestNum === latestRequestNum &&
            isSameActiveSession(sessionUserId, sessionId)
          ) {
            setDataLoading(false);
          }
        });
    };

    refreshDashboard();
    window.addEventListener('focus', refreshDashboard);

    return () => {
      ignore = true;
      window.removeEventListener('focus', refreshDashboard);
    };
  }, [currentUserId, loadDashboardData]);

  const handleRetryDashboard = async () => {
    if (!currentUserId || dataLoading || tasksLoading) return;

    const sessionUserId = currentUserId;
    const sessionId = getActiveSessionId();
    setDataLoading(true);
    setDataError('');
    setActionError('');

    try {
      const data = await loadDashboardData();
      if (data && isSameActiveSession(sessionUserId, sessionId)) {
        setStoredBills(data.bills);
        setStoredSubs(data.subs);
        setStoredVehicles(data.vehicles);
        setStoredDocs(data.docs);
        setStoredWarranties(data.warranties);
        setStoredAppts(data.appts);
        setStoredReminders(data.reminders);
        setStoredTaskCategories(data.taskCategories || []);
        setDataError('');
        setHasLoadedData(true);
      }
    } catch (err) {
      if (isSameActiveSession(sessionUserId, sessionId)) {
        setDataError(err.message || 'Unable to connect to JSON Server.');
      }
    } finally {
      if (isSameActiveSession(sessionUserId, sessionId)) {
        setDataLoading(false);
      }
    }

    if (
      isSameActiveSession(sessionUserId, sessionId) &&
      (tasksError || loadedUserId !== sessionUserId)
    ) {
      dispatch(setTasksLoading(true));
      try {
        const serverTasks = await getUserRecords('tasks', sessionUserId);
        if (isSameActiveSession(sessionUserId, sessionId)) {
          dispatch(setTasks({ tasks: serverTasks, userId: sessionUserId }));
        }
      } catch (err) {
        if (isSameActiveSession(sessionUserId, sessionId)) {
          dispatch(setTasksError(err.message || 'Unable to load tasks from server.'));
        }
      }
    }
  };

  const allEvents = useMemo(() => {
    return getAllDashboardEvents(tasks, new Date(), festivals, {
      vehicles: storedVehicles,
      appointments: storedAppts,
      documents: storedDocs,
      warranties: storedWarranties,
      bills: storedBills,
      subscriptions: storedSubs,
      reminders: storedReminders
    });
  }, [
    tasks,
    festivals,
    storedVehicles,
    storedAppts,
    storedDocs,
    storedWarranties,
    storedBills,
    storedSubs,
    storedReminders
  ]);

  const deadlineAlerts = allEvents.filter(
    (event) => !event.isHoliday && !event.completed && event.diffDays !== null && event.diffDays <= 3
  );

  const unpaidBills = storedBills.filter((bill) => bill.status !== 'Paid');
  const unpaidBillsSum = unpaidBills.reduce(
    (acc, bill) => acc + (Number(bill.amount) || 0),
    0
  );
  const activeSubs = storedSubs.filter((sub) => sub.status === 'Active');

  const vehicleAlertsCount = storedVehicles.filter((vehicle) => {
    const ins = getExpiryStatus(vehicle.insuranceExpiry);
    const puc = getExpiryStatus(vehicle.pucExpiry);
    const srv = getExpiryStatus(vehicle.serviceDate);
    return ins !== 'Valid' || puc !== 'Valid' || srv === 'Expiring Soon' || srv === 'Expired';
  }).length;

  const expiringDocsCount = storedDocs.filter((doc) => {
    const status = getExpiryStatus(doc.expiryDate);
    return status === 'Expiring Soon' || status === 'Expired';
  }).length;

  const todayDateStr = new Date().toISOString().split('T')[0];
  const sortedAppts = storedAppts
    .filter((appt) => appt.date && appt.status !== 'Completed' && appt.status !== 'Cancelled' && appt.date >= todayDateStr)
    .sort((a, b) => a.date.localeCompare(b.date));
  const nextApptText =
    sortedAppts.length > 0 ? `Next: ${sortedAppts[0].date}` : 'No upcoming visits';

  const previewTasks = tasks.slice(0, 3);
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((task) => task.completed).length;
  const pendingTasks = tasks.filter((task) => !task.completed).length;
  const highPriorityTasksCount = tasks.filter(
    (task) => !task.completed && task.priority === 'High'
  ).length;

  const progressPercentage =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const todayLocalKey = toLocalDateKey(new Date());
  const overdueIncompleteTasks = tasks.filter(
    (task) => !task.completed && task.dueDate && task.dueDate < todayLocalKey
  ).length;

  const last7Days = [];
  const last7DayMap = {};
  const nowDate = new Date();
  for (let offset = 6; offset >= 0; offset--) {
    const dayDate = new Date(
      nowDate.getFullYear(),
      nowDate.getMonth(),
      nowDate.getDate() - offset
    );
    const key = toLocalDateKey(dayDate);
    const entry = {
      key,
      label: dayDate.toLocaleDateString('en-IN', { weekday: 'short' }),
      shortDate: `${dayDate.getDate()}/${dayDate.getMonth() + 1}`,
      created: 0,
      completed: 0
    };
    last7Days.push(entry);
    last7DayMap[key] = entry;
  }

  let tasksCreatedLast7Days = 0;
  let tasksCompletedLast7Days = 0;
  tasks.forEach((task) => {
    const createdKey = parseTimestampToLocalDateKey(task.createdAt);
    if (createdKey && last7DayMap[createdKey]) {
      last7DayMap[createdKey].created += 1;
      tasksCreatedLast7Days += 1;
    }

    if (task.completed) {
      const completedKey = parseTimestampToLocalDateKey(task.completedAt);
      if (completedKey && last7DayMap[completedKey]) {
        last7DayMap[completedKey].completed += 1;
        tasksCompletedLast7Days += 1;
      }
    }
  });

  const maxChartValue = Math.max(
    1,
    ...last7Days.map((day) => Math.max(day.created, day.completed))
  );
  const hasChartActivity = last7Days.some((day) => day.created > 0 || day.completed > 0);

  const categoryNameSet = new Set(
    storedTaskCategories.map((c) => (c.name || '').trim()).filter(Boolean)
  );
  tasks.forEach((task) => {
    const name = task.category && task.category.trim() ? task.category.trim() : 'Uncategorized';
    categoryNameSet.add(name);
  });

  const categoryAnalytics = [...categoryNameSet].map((categoryName) => {
    const matching = tasks.filter((task) => {
      const taskCat =
        task.category && task.category.trim() ? task.category.trim() : 'Uncategorized';
      return taskCat === categoryName;
    });
    const catTotal = matching.length;
    const catCompleted = matching.filter((task) => task.completed).length;
    const catPercent = catTotal > 0 ? Math.round((catCompleted / catTotal) * 100) : 0;
    return {
      name: categoryName,
      total: catTotal,
      completed: catCompleted,
      percent: catPercent
    };
  });

  const dashboardCategoryNames =
    categoryNameSet.size > 0
      ? [...categoryNameSet].filter((name) => name !== 'Uncategorized')
      : ['Work', 'Personal', 'Vehicles', 'Bills', 'Appointments', 'College'];

  const handleAddCategoryFromDashboard = async (categoryName) => {
    const trimmed = categoryName.trim();
    if (!currentUserId) {
      throw new Error('Authentication required. Please log in again.');
    }
    const sessionUserId = currentUserId;
    const sessionId = getActiveSessionId();

    const existing = storedTaskCategories.find(
      (c) => (c.name || '').trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (existing) {
      return existing.name;
    }

    const serverCats = await getUserRecords('taskCategories', sessionUserId);
    if (!isSameActiveSession(sessionUserId, sessionId)) {
      return trimmed;
    }
    const serverMatch = serverCats.find(
      (c) => (c.name || '').trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (serverMatch) {
      setStoredTaskCategories(serverCats);
      return serverMatch.name;
    }

    const created = await createUserRecord(
      'taskCategories',
      {
        id: `cat-${sessionUserId}-${Date.now()}`,
        name: trimmed
      },
      sessionUserId
    );
    if (isSameActiveSession(sessionUserId, sessionId)) {
      setStoredTaskCategories((prev) => [...prev, created]);
    }
    return created.name;
  };

  const handleCreateCalendarTask = async (newTask) => {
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
    setCalendarTaskDate(null);
  };

  const isTasksWaiting =
    !propTasks &&
    Boolean(currentUserId) &&
    (tasksLoading || (loadedUserId !== currentUserId && !tasksError));
  const hasInitialRecords =
    hasLoadedData && (Boolean(propTasks) || loadedUserId === currentUserId);
  const isInitialLoading =
    (dataLoading || isTasksWaiting) && !hasInitialRecords && !dataError && !tasksError;
  const isInitialError = Boolean(dataError || tasksError) && !hasInitialRecords;

  return (
    <div className="page-dashboard">
      <header className="page-header">
        <div className="header-title-group">
          <h1 className="page-title">LifePilot</h1>
          <p className="page-subtitle">
            Welcome back. Keep your personal life organized, calm, and on track.
          </p>
        </div>

        <div className="dashboard-view-switcher" role="tablist" aria-label="Dashboard Views">
          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'overview'}
            className={`dashboard-view-btn ${activeView === 'overview' ? 'active' : ''}`}
            onClick={() => setActiveView('overview')}
          >
            📊 Overview
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'calendar'}
            className={`dashboard-view-btn ${activeView === 'calendar' ? 'active' : ''}`}
            onClick={() => setActiveView('calendar')}
          >
            📅 Calendar View
          </button>
        </div>
      </header>

      {(dataError || tasksError || actionError) && (
        <div
          role="alert"
          style={{
            color: 'var(--color-error)',
            backgroundColor: 'var(--color-error-bg)',
            padding: '10px 14px',
            borderRadius: 'var(--radius-btn)',
            fontSize: '13px',
            fontWeight: 600,
            marginBottom: '12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap'
          }}
        >
          <span>⚠️ {actionError || dataError || tasksError}</span>
          {(dataError || tasksError) && (
            <button
              type="button"
              className="btn-secondary"
              onClick={handleRetryDashboard}
              disabled={dataLoading || tasksLoading}
              style={{ flexShrink: 0, padding: '6px 12px', fontSize: '12px' }}
            >
              {dataLoading || tasksLoading ? 'Retrying...' : 'Retry'}
            </button>
          )}
        </div>
      )}

      {(dataLoading || tasksLoading) && !isInitialLoading && (
        <div
          style={{
            fontSize: '12.5px',
            color: 'var(--color-text-secondary)',
            marginBottom: '8px'
          }}
        >
          Loading your dashboard records from JSON Server...
        </div>
      )}

      {isInitialLoading ? (
        <div className="empty-tasks-card">
          <p className="empty-tasks-title">Loading dashboard...</p>
          <p className="empty-tasks-description">
            Fetching your dashboard records from JSON Server.
          </p>
        </div>
      ) : isInitialError ? (
        <div className="empty-tasks-card">
          <p className="empty-tasks-title">Unable to load dashboard data</p>
          <p className="empty-tasks-description">
            JSON Server could not be reached. Start the server and click Retry to load your records.
          </p>
          <button
            type="button"
            className="btn-primary"
            onClick={handleRetryDashboard}
            disabled={dataLoading || tasksLoading}
          >
            {dataLoading || tasksLoading ? 'Retrying...' : 'Retry'}
          </button>
        </div>
      ) : (
        <>
          <section className="stats-row life-overview-stats" aria-label="Life Administration Overview">
            <StatCard
              label="Financial Commitments"
              number={unpaidBills.length + activeSubs.length}
              subtitle={`₹${unpaidBillsSum.toLocaleString('en-IN')} pending bills • ${activeSubs.length} subs`}
              badge={unpaidBills.length > 0 ? `${unpaidBills.length} Unpaid` : 'Settled'}
              onClick={() => onNavigate && onNavigate('payments')}
              variant="teal"
            />
            <StatCard
              label="Vehicles & Assets"
              number={storedVehicles.length}
              subtitle={
                vehicleAlertsCount > 0
                  ? `${vehicleAlertsCount} need compliance check`
                  : 'All compliant'
              }
              badge={vehicleAlertsCount > 0 ? 'Action Req' : 'Active'}
              onClick={() => onNavigate && onNavigate('vehicles')}
              variant="sky"
            />
            <StatCard
              label="Document Vault"
              number={storedDocs.length}
              subtitle={
                expiringDocsCount > 0
                  ? `${expiringDocsCount} approaching expiry`
                  : 'All valid & verified'
              }
              badge={expiringDocsCount > 0 ? 'Expiring' : 'Protected'}
              onClick={() => onNavigate && onNavigate('documents-warranties')}
              variant="purple"
            />
            <StatCard
              label="Healthcare & Appts"
              number={storedAppts.length}
              subtitle={nextApptText}
              badge={storedAppts.length > 0 ? 'Scheduled' : 'None'}
              onClick={() => onNavigate && onNavigate('appointments')}
              variant="peach"
            />
            <StatCard
              label="Priority Responsibilities"
              number={pendingTasks}
              subtitle={`${highPriorityTasksCount} high priority • ${completedTasks} completed`}
              badge={highPriorityTasksCount > 0 ? 'High Focus' : 'Under Control'}
              onClick={() => onNavigate && onNavigate('tasks')}
              variant="indigo"
            />
          </section>

          {activeView === 'calendar' ? (
            <InteractiveCalendar
              tasks={tasks}
              allEvents={allEvents}
              festivals={festivals}
              festivalsLoading={festivalsLoading}
              onNavigate={onNavigate}
              onEditTask={onEditTask}
              onQuickAddTask={(dateKey) => setCalendarTaskDate(dateKey || todayLocalKey)}
            />
          ) : (
            <>
              <section className="dashboard-grid-row">
                <div className="dashboard-card progress-card">
                  <div className="card-header-compact">
                    <div>
                      <span className="card-sub-label">Overview</span>
                      <h3 className="card-heading">Task Completion</h3>
                    </div>
                  </div>

                  <div className="progress-ring-wrapper">
                    <div
                      className="progress-ring"
                      style={{
                        background: `conic-gradient(#2f7d6c ${progressPercentage * 3.6}deg, #dbe6ec 0deg)`
                      }}
                      aria-label={`Task completion ${progressPercentage}%`}
                    >
                      <div className="progress-ring-inner">
                        <span className="progress-percentage">{progressPercentage}%</span>
                        <span className="progress-ring-caption">Complete</span>
                      </div>
                    </div>
                  </div>

                  <div className="progress-card-footer">
                    <span className="progress-status-text">
                      {completedTasks} of {totalTasks} tasks completed
                    </span>
                    <span className="progress-remaining-text">
                      {pendingTasks} remaining
                    </span>
                  </div>
                </div>

                <div className="dashboard-card notification-card">
                  <div className="card-header-compact">
                    <div>
                      <span className="card-sub-label">Attention</span>
                      <h3 className="card-heading">Approaching Deadlines</h3>
                    </div>
                    <span
                      className={`task-badge ${deadlineAlerts.length > 0 ? 'deadline-today' : 'status-completed'}`}
                    >
                      {deadlineAlerts.length}{' '}
                      {deadlineAlerts.length === 1 ? 'Alert' : 'Alerts'}
                    </span>
                  </div>

                  {deadlineAlerts.length > 0 ? (
                    <div className="notification-content">
                      <div className="notification-list">
                        {deadlineAlerts.slice(0, 3).map((item) => (
                          <div
                            key={item.id}
                            className="notification-item"
                            onClick={() => onNavigate && onNavigate(item.route)}
                            style={{ cursor: 'pointer' }}
                            title={`Click to open ${item.module}`}
                          >
                            <div className="notification-item-info">
                              <span className="notification-item-title">
                                {item.title}
                              </span>
                              <span className="notification-item-category">
                                <span
                                  className="task-badge status-pending"
                                  style={{
                                    padding: '1px 5px',
                                    fontSize: '9.5px',
                                    marginRight: '5px'
                                  }}
                                >
                                  {item.module}
                                </span>
                                {item.formattedDate}
                              </span>
                            </div>
                            <span
                              className={`notification-item-badge ${item.diffDays < 0 ? 'priority-high' : ''}`}
                            >
                              {item.statusLabel}
                            </span>
                          </div>
                        ))}
                      </div>
                      {deadlineAlerts.length > 3 && (
                        <span className="notification-more-text">
                          + {deadlineAlerts.length - 3} more urgent items requiring attention
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="notification-empty">
                      <p className="notification-empty-text">
                        You're all caught up. No urgent deadlines within 3 days.
                      </p>
                    </div>
                  )}

                  <div className="focus-footer">
                    <span className="focus-meta-text">
                      {allEvents.filter((event) => !event.isHoliday).length} total scheduled deadlines across all LifePilot modules
                    </span>
                  </div>
                </div>
              </section>

              <SmartActionCenter
                tasks={tasks}
                allEvents={allEvents.filter((event) => !event.isHoliday)}
                onToggleComplete={handleToggleComplete}
                onEditTask={onEditTask}
                onNavigate={onNavigate}
              />

              <section className="productivity-analytics-card" aria-label="Productivity Analytics">
                <div className="analytics-card-header">
                  <div>
                    <span className="card-sub-label">Analytics</span>
                    <h2 className="analytics-main-title">Productivity Analytics</h2>
                  </div>
                  <span className="analytics-header-pill">
                    {completedTasks} Completed • {pendingTasks} Pending
                  </span>
                </div>

                <div className="analytics-metrics-grid">
                  <div className="analytics-metric-card">
                    <span className="analytics-metric-label">Completion Rate</span>
                    <strong className="analytics-metric-value">{progressPercentage}%</strong>
                    <span className="analytics-metric-sub">
                      {completedTasks} of {totalTasks} tasks
                    </span>
                  </div>
                  <div className="analytics-metric-card">
                    <span className="analytics-metric-label">Completed (7D)</span>
                    <strong className="analytics-metric-value">{tasksCompletedLast7Days}</strong>
                    <span className="analytics-metric-sub">Finished in last 7 days</span>
                  </div>
                  <div className="analytics-metric-card">
                    <span className="analytics-metric-label">Created (7D)</span>
                    <strong className="analytics-metric-value">{tasksCreatedLast7Days}</strong>
                    <span className="analytics-metric-sub">Added in last 7 days</span>
                  </div>
                  <div className="analytics-metric-card">
                    <span className="analytics-metric-label">Pending / Overdue</span>
                    <strong className="analytics-metric-value">{pendingTasks}</strong>
                    <span className="analytics-metric-sub">
                      {overdueIncompleteTasks} overdue right now
                    </span>
                  </div>
                </div>

                <div className="analytics-panels-grid">
                  <div className="analytics-inner-panel">
                    <div className="analytics-panel-header">
                      <h3 className="card-heading">7-Day Created vs Completed</h3>
                      <div className="chart-legend">
                        <span className="chart-legend-item">
                          <span className="chart-legend-swatch swatch-created" />
                          Created
                        </span>
                        <span className="chart-legend-item">
                          <span className="chart-legend-swatch swatch-completed" />
                          Completed
                        </span>
                      </div>
                    </div>

                    <div className="seven-day-chart" role="img" aria-label="Seven day tasks created and completed bar chart">
                      {last7Days.map((day) => {
                        const createdHeight = Math.round((day.created / maxChartValue) * 100);
                        const completedHeight = Math.round((day.completed / maxChartValue) * 100);

                        return (
                          <div key={day.key} className="chart-day-col">
                            <div className="chart-bars-pair">
                              <div className="chart-bar-wrap">
                                <div className="chart-bar-track">
                                  <div
                                    className="chart-bar-fill bar-created"
                                    style={{ height: `${createdHeight}%` }}
                                    title={`${day.label} (${day.shortDate}): ${day.created} created`}
                                  />
                                </div>
                              </div>
                              <div className="chart-bar-wrap">
                                <div className="chart-bar-track">
                                  <div
                                    className="chart-bar-fill bar-completed"
                                    style={{ height: `${completedHeight}%` }}
                                    title={`${day.label} (${day.shortDate}): ${day.completed} completed`}
                                  />
                                </div>
                              </div>
                            </div>
                            <span className="chart-day-label">{day.label}</span>
                            <span className="chart-day-date">
                              {day.created}/{day.completed}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {!hasChartActivity && (
                      <p className="analytics-empty-note">
                        No timestamped task activity in the last 7 days.
                      </p>
                    )}
                  </div>

                  <div className="analytics-inner-panel">
                    <div className="analytics-panel-header">
                      <h3 className="card-heading">Category-Wise Analytics</h3>
                      <span className="progress-remaining-text">
                        {categoryAnalytics.length} categories
                      </span>
                    </div>

                    {categoryAnalytics.length > 0 ? (
                      <div className="category-analytics-list">
                        {categoryAnalytics.map((cat) => (
                          <div key={cat.name} className="category-analytics-row">
                            <div className="category-analytics-meta">
                              <span className="category-analytics-name">{cat.name}</span>
                              <span className="category-analytics-count">
                                {cat.completed}/{cat.total} ({cat.percent}%)
                              </span>
                            </div>
                            <div className="analytics-category-bar-track">
                              <div
                                className="analytics-category-bar-fill"
                                style={{ width: `${cat.percent}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="analytics-empty-note">
                        No task categories or tasks available yet.
                      </p>
                    )}
                  </div>
                </div>
              </section>

              <section className="dashboard-section" aria-label="Active Tasks">
                <div className="section-header-row">
                  <div className="section-header">
                    <h2 className="section-title">Active Tasks</h2>
                    <p className="section-desc">
                      Recent personal responsibilities requiring attention
                    </p>
                  </div>
                  {onNavigate && (
                    <button
                      type="button"
                      className="btn-link-action"
                      onClick={() => onNavigate('tasks')}
                    >
                      View All Tasks →
                    </button>
                  )}
                </div>

                {previewTasks.length > 0 ? (
                  <div className="task-preview-grid">
                    {previewTasks.map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        documents={storedDocs}
                        onToggleComplete={handleToggleComplete}
                        onDeleteTask={handleDeleteTask}
                        onEditTask={onEditTask}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="empty-tasks-card">
                    <p>
                      No tasks available. Go to the Tasks page to create your first task.
                    </p>
                  </div>
                )}
              </section>
            </>
          )}
        </>
      )}

      <TaskModal
        isOpen={Boolean(calendarTaskDate)}
        onClose={() => setCalendarTaskDate(null)}
        editingTask={null}
        initialDueDate={calendarTaskDate || ''}
        onAddTask={handleCreateCalendarTask}
        categories={dashboardCategoryNames}
        onAddCategory={handleAddCategoryFromDashboard}
        documents={storedDocs}
      />
    </div>
  );
}

export default Dashboard;
