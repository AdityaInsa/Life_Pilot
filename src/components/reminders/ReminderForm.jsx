import { useState } from 'react';

function ReminderForm({ onAddReminder }) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [category, setCategory] = useState('Personal');
  const [priority, setPriority] = useState('Medium');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!title.trim() || !date) {
      setError('Reminder title and due date are required.');
      return;
    }

    const newReminder = {
      id: `rem-${Date.now()}`,
      title: title.trim(),
      date,
      category,
      priority,
      completed: false,
      linkedModule: category !== 'Personal' ? category : null
    };

    setIsSubmitting(true);
    setError('');
    try {
      await onAddReminder(newReminder);
      setTitle('');
      setDate('');
      setCategory('Personal');
      setPriority('Medium');
    } catch (err) {
      setError(err.message || 'Unable to save reminder to JSON Server.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="reminder-form-card">
      <h3 className="form-heading">Add New Reminder</h3>
      <p className="form-subheading">Create a reminder for important upcoming deadlines or events.</p>

      {error && (
        <div
          role="alert"
          style={{
            color: 'var(--color-error)',
            backgroundColor: 'var(--color-error-bg)',
            padding: '8px 10px',
            borderRadius: 'var(--radius-btn)',
            fontSize: '12px',
            marginBottom: '10px',
            fontWeight: 600
          }}
        >
          ⚠️ {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="reminder-form">
        <div className="form-field">
          <label htmlFor="reminder-title" className="form-label">
            Reminder Title <span className="required-star">*</span>
          </label>
          <input
            id="reminder-title"
            type="text"
            className="form-input"
            placeholder="e.g. Renew driver's license"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </div>

        <div className="form-row">
          <div className="form-field">
            <label htmlFor="reminder-category" className="form-label">
              Category
            </label>
            <select
              id="reminder-category"
              className="form-select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="Personal">Personal</option>
              <option value="Vehicles">Vehicles</option>
              <option value="Documents">Documents</option>
              <option value="Bills">Bills</option>
              <option value="Appointments">Appointments</option>
              <option value="Subscriptions">Subscriptions</option>
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="reminder-priority" className="form-label">
              Priority
            </label>
            <select
              id="reminder-priority"
              className="form-select"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
            >
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>
        </div>

        <div className="form-field">
          <label htmlFor="reminder-date" className="form-label">
            Due Date <span className="required-star">*</span>
          </label>
          <input
            id="reminder-date"
            type="date"
            className="form-input"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </div>

        <button type="submit" className="btn-submit-reminder" disabled={isSubmitting}>
          {isSubmitting ? 'Adding...' : 'Add Reminder'}
        </button>
      </form>
    </section>
  );
}

export default ReminderForm;
