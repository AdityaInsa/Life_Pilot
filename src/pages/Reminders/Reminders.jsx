import { useState, useEffect } from 'react';
import ReminderList from '../../components/reminders/ReminderList';
import ReminderForm from '../../components/reminders/ReminderForm';
import StatCard from '../../components/common/StatCard/StatCard';
import { getInitialReminders } from '../../utils/sampleData';
import './Reminders.css';

function Reminders() {
  const [reminders, setReminders] = useState(() => {
    const saved = localStorage.getItem('lifeadmin_reminders');
    if (saved !== null) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch {
        return getInitialReminders();
      }
    }
    return getInitialReminders();
  });

  useEffect(() => {
    localStorage.setItem('lifeadmin_reminders', JSON.stringify(reminders));
  }, [reminders]);

  const handleAddReminder = (newReminder) => {
    setReminders((prevReminders) => [newReminder, ...prevReminders]);
  };

  const handleToggleReminder = (reminderId) => {
    setReminders((prevReminders) =>
      prevReminders.map((reminder) =>
        reminder.id === reminderId
          ? { ...reminder, completed: !reminder.completed }
          : reminder
      )
    );
  };

  const handleDeleteReminder = (reminderId) => {
    setReminders((prevReminders) =>
      prevReminders.filter((reminder) => reminder.id !== reminderId)
    );
  };

  const totalReminders = reminders.length;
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

      <div className="reminders-layout">
        <main className="reminders-main-column">
          <section className="reminders-section">
            <div className="section-header">
              <h2 className="section-title">All Reminders</h2>
              <p className="section-desc">
                A timely view of all your pending and completed reminders
              </p>
            </div>
            <ReminderList
              reminders={reminders}
              onToggleReminder={handleToggleReminder}
              onDeleteReminder={handleDeleteReminder}
            />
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
