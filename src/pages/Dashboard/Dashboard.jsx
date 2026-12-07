import { useState, useMemo, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { toggleTaskComplete, deleteTask } from '../../redux/tasksSlice';
import StatCard from '../../components/common/StatCard/StatCard';
import TaskCard from '../../components/tasks/TaskCard';
import InteractiveCalendar from '../../components/dashboard/InteractiveCalendar';
import SmartActionCenter from '../../components/dashboard/SmartActionCenter';
import { getAllDashboardEvents } from '../../utils/dashboardEvents';
import { fetchFestivals } from '../../services/festivalService';
import { getExpiryStatus } from '../../data/initialData.js';
import './Dashboard.css';

function getStoredList(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function Dashboard({ tasks: propTasks, onToggleComplete, onDeleteTask, onNavigate, onEditTask }) {
  const dispatch = useDispatch();
  const reduxTasks = useSelector((state) => state.tasks.tasks);
  const tasks = propTasks || reduxTasks;

  const handleToggleComplete = (id) => {
    dispatch(toggleTaskComplete(id));
    if (onToggleComplete) {
      onToggleComplete(id);
    }
  };

  const handleDeleteTask = (id) => {
    dispatch(deleteTask(id));
    if (onDeleteTask) {
      onDeleteTask(id);
    }
  };

  const [activeView, setActiveView] = useState('overview');
  const [refreshKey, setRefreshKey] = useState(0);
  const [festivals, setFestivals] = useState([]);
  const [festivalsLoading, setFestivalsLoading] = useState(true);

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
    const handleStorageOrFocus = () => {
      setRefreshKey((previous) => previous + 1);
    };

    window.addEventListener('storage', handleStorageOrFocus);
    window.addEventListener('focus', handleStorageOrFocus);

    return () => {
      window.removeEventListener('storage', handleStorageOrFocus);
      window.removeEventListener('focus', handleStorageOrFocus);
    };
  }, []);

  const allEvents = useMemo(() => {
    void refreshKey;
    return getAllDashboardEvents(tasks, new Date(), festivals);
  }, [tasks, refreshKey, festivals]);

  const deadlineAlerts = allEvents.filter(
    (event) => !event.isHoliday && !event.completed && event.diffDays !== null && event.diffDays <= 3
  );

  const storedBills = getStoredList('lifeadmin_bills');
  const storedSubs = getStoredList('lifeadmin_subscriptions');
  const storedVehicles = getStoredList('lifeadmin_vehicles');
  const storedDocs = getStoredList('lifeadmin_documents');
  const storedAppts = getStoredList('lifeadmin_appointments');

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
                <span className="progress-percentage">{progressPercentage}%</span>
              </div>

              <div className="progress-bar-container">
                <div
                  className="progress-bar-fill"
                  style={{ width: `${progressPercentage}%` }}
                ></div>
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
    </div>
  );
}

export default Dashboard;
