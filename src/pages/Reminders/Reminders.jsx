import { useState, useEffect, useCallback } from 'react';
import ReminderList from '../../components/reminders/ReminderList';
import ReminderForm from '../../components/reminders/ReminderForm';
import StatCard from '../../components/common/StatCard/StatCard';
import {
  getCurrentUser,
  getUserRecords,
  createUserRecord,
  updateUserRecord,
  deleteUserRecord,
  getActiveSessionId,
  isSameActiveSession
} from '../../services/api';
import './Reminders.css';

const REMINDERS_PER_PAGE = 6;

function Reminders() {
  const currentUser = getCurrentUser();
  const currentUserId = currentUser?.id || null;

  const [reminders, setReminders] = useState([]);
  const [isLoading, setIsLoading] = useState(Boolean(currentUserId));
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [pendingIds, setPendingIds] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);

  const loadRemindersData = useCallback(async (userId) => {
    return getUserRecords('reminders', userId);
  }, []);

  useEffect(() => {
    if (!currentUserId) return;

    let ignore = false;
    const sessionId = getActiveSessionId();
    loadRemindersData(currentUserId)
      .then((data) => {
        if (!ignore && isSameActiveSession(currentUserId, sessionId)) {
          setReminders(data);
          setLoadError('');
        }
      })
      .catch((err) => {
        if (!ignore && isSameActiveSession(currentUserId, sessionId)) {
          setLoadError(err.message || 'Unable to load reminders from JSON Server.');
        }
      })
      .finally(() => {
        if (!ignore && isSameActiveSession(currentUserId, sessionId)) setIsLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [currentUserId, loadRemindersData]);

  const handleRetryReminders = async () => {
    if (!currentUserId || isLoading) return;
    const sessionUserId = currentUserId;
    const sessionId = getActiveSessionId();
    setIsLoading(true);
    setLoadError('');

    try {
      const data = await loadRemindersData(sessionUserId);
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      setReminders(data);
      setLoadError('');
    } catch (err) {
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      setLoadError(err.message || 'Unable to load reminders from JSON Server.');
    } finally {
      if (isSameActiveSession(sessionUserId, sessionId)) {
        setIsLoading(false);
      }
    }
  };

  const handleAddReminder = async (newReminder) => {
    if (!currentUserId) {
      throw new Error('Authentication required. Please log in again.');
    }
    const sessionUserId = currentUserId;
    const sessionId = getActiveSessionId();
    setActionError('');
    const savedReminder = await createUserRecord('reminders', newReminder, sessionUserId);
    if (!isSameActiveSession(sessionUserId, sessionId)) return savedReminder;
    setReminders((prevReminders) => [savedReminder, ...prevReminders]);
    setCurrentPage(1);
    return savedReminder;
  };

  const handleToggleReminder = async (reminderId) => {
    if (!currentUserId || pendingIds.includes(reminderId)) return;
    const target = reminders.find((r) => String(r.id) === String(reminderId));
    if (!target) return;

    const sessionUserId = currentUserId;
    const sessionId = getActiveSessionId();
    setPendingIds((prev) => [...prev, reminderId]);
    setActionError('');

    try {
      const updatedReminder = await updateUserRecord(
        'reminders',
        reminderId,
        { completed: !target.completed },
        sessionUserId,
        target
      );
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      setReminders((prevReminders) =>
        prevReminders.map((reminder) =>
          String(reminder.id) === String(reminderId) ? updatedReminder : reminder
        )
      );
    } catch (err) {
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      setActionError(err.message || 'Unable to update reminder on JSON Server.');
    } finally {
      setPendingIds((prev) => prev.filter((id) => id !== reminderId));
    }
  };

  const handleDeleteReminder = async (reminderId) => {
    if (!currentUserId || pendingIds.includes(reminderId)) return;
    const target = reminders.find((r) => String(r.id) === String(reminderId));
    if (!target) return;

    const sessionUserId = currentUserId;
    const sessionId = getActiveSessionId();
    setPendingIds((prev) => [...prev, reminderId]);
    setActionError('');

    try {
      await deleteUserRecord('reminders', reminderId, sessionUserId, target);
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      setReminders((prevReminders) =>
        prevReminders.filter((reminder) => String(reminder.id) !== String(reminderId))
      );
      const nextTotalPages = Math.max(
        1,
        Math.ceil((reminders.length - 1) / REMINDERS_PER_PAGE)
      );
      setCurrentPage((prev) => Math.min(prev, nextTotalPages));
    } catch (err) {
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      setActionError(err.message || 'Unable to delete reminder from JSON Server.');
    } finally {
      setPendingIds((prev) => prev.filter((id) => id !== reminderId));
    }
  };

  const totalReminders = reminders.length;
  const totalPages = Math.ceil(totalReminders / REMINDERS_PER_PAGE);
  const safeCurrentPage = totalPages > 0 ? Math.min(currentPage, totalPages) : 1;
  const startIndex = (safeCurrentPage - 1) * REMINDERS_PER_PAGE;
  const paginatedReminders = reminders.slice(startIndex, startIndex + REMINDERS_PER_PAGE);
  const pendingReminders = reminders.filter((r) => !r.completed).length;
  const highPriorityReminders = reminders.filter(
    (r) => r.priority === 'High' && !r.completed
  ).length;
  const completedReminders = reminders.filter((r) => r.completed).length;

  return (
    <div className="reminders-page">
      <header className="page-header">
        <div className="header-title-group">
          <h1 className="page-title">Reminders</h1>
          <p className="page-subtitle">
            Keep track of the things you don't want to forget.
          </p>
        </div>
      </header>

      <section className="stats-row" aria-label="Reminder Statistics">
        <StatCard label="Total Reminders" number={totalReminders} />
        <StatCard label="Pending" number={pendingReminders} />
        <StatCard
          label="High Priority"
          number={highPriorityReminders}
          variant="peach"
        />
        <StatCard
          label="Completed"
          number={completedReminders}
          variant="teal"
        />
      </section>

      {(loadError || actionError) && (
        <div
          role="alert"
          style={{
            color: 'var(--color-error)',
            backgroundColor: 'var(--color-error-bg)',
            padding: '10px 14px',
            borderRadius: 'var(--radius-btn)',
            fontSize: '13px',
            fontWeight: 600,
            marginBottom: '14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap'
          }}
        >
          <span>⚠️ {loadError || actionError}</span>
          {loadError && (
            <button
              type="button"
              className="btn-secondary"
              onClick={handleRetryReminders}
              disabled={isLoading}
              style={{ flexShrink: 0, padding: '6px 12px', fontSize: '12px' }}
            >
              {isLoading ? 'Retrying...' : 'Retry'}
            </button>
          )}
        </div>
      )}

      <div className="reminders-layout">
        <main className="reminders-main-column">
          <section className="reminders-section">
            <div className="section-header">
              <h2 className="section-title">All Reminders</h2>
              <p className="section-desc">
                A timely view of all your pending and completed reminders
              </p>
            </div>
            {isLoading && reminders.length === 0 ? (
              <div className="empty-tasks-card">
                <p>Loading reminders from JSON Server...</p>
              </div>
            ) : loadError && reminders.length === 0 ? (
              <div className="empty-tasks-card">
                <p style={{ marginBottom: '10px' }}>Unable to load reminders from JSON Server.</p>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={handleRetryReminders}
                  disabled={isLoading}
                >
                  {isLoading ? 'Retrying...' : 'Retry'}
                </button>
              </div>
            ) : (
              <>
                <ReminderList
                  reminders={paginatedReminders}
                  onToggleReminder={handleToggleReminder}
                  onDeleteReminder={handleDeleteReminder}
                />

                {totalReminders > REMINDERS_PER_PAGE && (
                  <nav
                    aria-label="Reminders pagination"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      flexWrap: 'wrap',
                      marginTop: '14px',
                      padding: '10px 14px',
                      backgroundColor: 'var(--color-bg-card)',
                      border: '1px solid var(--color-border)',
                      borderRadius: 'var(--radius-card)'
                    }}
                  >
                    <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text-secondary)' }}>
                      Page {safeCurrentPage} of {totalPages} ({totalReminders} reminders)
                    </span>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => setCurrentPage(safeCurrentPage - 1)}
                        disabled={safeCurrentPage <= 1}
                      >
                        ← Previous
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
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
          </section>
        </main>

        <aside className="reminders-aside-column">
          <ReminderForm onAddReminder={handleAddReminder} />
        </aside>
      </div>
    </div>
  );
}

export default Reminders;
