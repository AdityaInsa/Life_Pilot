import { useState, useRef, useEffect } from 'react';
import { parseDate, formatDisplayDate, formatFestivalEvent } from '../../utils/dashboardEvents';
import { fetchFestivals } from '../../services/festivalService';
import './InteractiveCalendar.css';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

function toDateKey(year, month, day) {
  const y = year;
  const m = String(month + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function InteractiveCalendar({
  tasks = [],
  allEvents = [],
  festivals = [],
  festivalsLoading = false,
  onNavigate,
  onEditTask,
  onQuickAddTask
}) {
  const today = new Date();
  const currentRealYear = today.getFullYear();
  const todayKey = toDateKey(currentRealYear, today.getMonth(), today.getDate());

  const [currentYear, setCurrentYear] = useState(() => currentRealYear);
  const [currentMonth, setCurrentMonth] = useState(() => today.getMonth());
  const [selectedDate, setSelectedDate] = useState(() => todayKey);
  const [moduleFilter, setModuleFilter] = useState('All');

  const handlePrevMonth = () => {
    let newYear = currentYear;
    let newMonth = currentMonth - 1;
    if (newMonth < 0) {
      newMonth = 11;
      newYear -= 1;
    }
    setCurrentMonth(newMonth);
    setCurrentYear(newYear);

    if (newYear === today.getFullYear() && newMonth === today.getMonth()) {
      setSelectedDate(todayKey);
    } else {
      setSelectedDate(toDateKey(newYear, newMonth, 1));
    }
  };

  const handleNextMonth = () => {
    let newYear = currentYear;
    let newMonth = currentMonth + 1;
    if (newMonth > 11) {
      newMonth = 0;
      newYear += 1;
    }
    setCurrentMonth(newMonth);
    setCurrentYear(newYear);

    if (newYear === today.getFullYear() && newMonth === today.getMonth()) {
      setSelectedDate(todayKey);
    } else {
      setSelectedDate(toDateKey(newYear, newMonth, 1));
    }
  };

  const handleGoToToday = () => {
    const now = new Date();
    setCurrentYear(now.getFullYear());
    setCurrentMonth(now.getMonth());
    const key = toDateKey(now.getFullYear(), now.getMonth(), now.getDate());
    setSelectedDate(key);
  };

  const [loadedHolidaysByYear, setLoadedHolidaysByYear] = useState({});
  const [loadingYearHolidays, setLoadingYearHolidays] = useState(false);
  const [holidaySource, setHolidaySource] = useState('idle');
  const [holidayErrorsByYear, setHolidayErrorsByYear] = useState({});
  const requestedYearsRef = useRef(new Set());

  // Derive active holiday list for currentYear:
  // If we already loaded it for currentYear, use it.
  // Otherwise if currentYear is today's year and initial festivals were passed from Dashboard, use them.
  // Otherwise empty array while loading.
  const yearHolidays = loadedHolidaysByYear[currentYear]
    ? loadedHolidaysByYear[currentYear]
    : currentYear === currentRealYear && Array.isArray(festivals) && festivals.length > 0
      ? festivals
      : [];

  // Dynamically load holidays when navigating to a year not yet fetched
  useEffect(() => {
    let isMounted = true;

    // If current year is already fulfilled by Dashboard props, register it
    if (currentYear === currentRealYear && Array.isArray(festivals) && festivals.length > 0) {
      requestedYearsRef.current.add(currentYear);
      return;
    }

    // If Dashboard is still loading the current year's festivals, wait
    if (currentYear === currentRealYear && festivalsLoading) {
      return;
    }

    if (requestedYearsRef.current.has(currentYear)) {
      return;
    }

    setLoadingYearHolidays(true);
    fetchFestivals(currentYear)
      .then((res) => {
        if (!isMounted) return;
        requestedYearsRef.current.add(currentYear);
        const list = res?.data || [];
        setLoadedHolidaysByYear((prev) => ({ ...prev, [currentYear]: list }));
        setHolidaySource(res?.source || 'empty');
        setHolidayErrorsByYear((prev) => ({ ...prev, [currentYear]: res?.error || null }));
      })
      .catch((err) => {
        if (!isMounted) return;
        requestedYearsRef.current.add(currentYear);
        console.warn(`[InteractiveCalendar] Could not load holidays for ${currentYear}:`, err.message);
        setLoadedHolidaysByYear((prev) => ({ ...prev, [currentYear]: [] }));
        setHolidaySource('empty');
        setHolidayErrorsByYear((prev) => ({
          ...prev,
          [currentYear]: err.message || 'Unable to load holidays.'
        }));
      })
      .finally(() => {
        if (isMounted) setLoadingYearHolidays(false);
      });

    return () => {
      isMounted = false;
    };
  }, [currentYear, currentRealYear, festivals, festivalsLoading]);

  const handleRetryHolidays = async () => {
    if (loadingYearHolidays) return;
    const targetYear = currentYear;
    requestedYearsRef.current.delete(targetYear);
    setLoadingYearHolidays(true);
    setHolidayErrorsByYear((prev) => ({ ...prev, [targetYear]: null }));

    try {
      const res = await fetchFestivals(targetYear, { forceRefresh: true });
      requestedYearsRef.current.add(targetYear);
      const list = res?.data || [];
      setLoadedHolidaysByYear((prev) => ({ ...prev, [targetYear]: list }));
      setHolidaySource(res?.source || 'empty');
      setHolidayErrorsByYear((prev) => ({ ...prev, [targetYear]: res?.error || null }));
    } catch (err) {
      requestedYearsRef.current.add(targetYear);
      setHolidayErrorsByYear((prev) => ({
        ...prev,
        [targetYear]: err.message || 'Unable to load holidays.'
      }));
    } finally {
      setLoadingYearHolidays(false);
    }
  };

  const activeYearHolidays =
    Array.isArray(yearHolidays) && yearHolidays.length > 0
      ? yearHolidays.map((f) => formatFestivalEvent(f, currentYear, today)).filter(Boolean)
      : [];

  const eventsByDate = {};
  const personalEvents = allEvents.filter((evt) => !evt.isHoliday);
  let combinedEvents;
  if (moduleFilter === 'All') {
    combinedEvents = [...personalEvents, ...activeYearHolidays];
  } else if (moduleFilter === 'Holidays') {
    combinedEvents = [...activeYearHolidays];
  } else if (moduleFilter === 'Payments') {
    combinedEvents = personalEvents.filter(
      (evt) => evt.module === 'Bills' || evt.module === 'Subscriptions'
    );
  } else {
    combinedEvents = personalEvents.filter((evt) => evt.module === moduleFilter);
  }

  combinedEvents.forEach((evt) => {
    if (!evt.date) return;
    const parsed = parseDate(evt.date);
    if (!parsed) return;

    const dateKey = toDateKey(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
    if (!eventsByDate[dateKey]) {
      eventsByDate[dateKey] = [];
    }
    eventsByDate[dateKey].push(evt);
  });

  const calendarCells = [];

  const daysInCurrentMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

  const firstDayIndex = new Date(currentYear, currentMonth, 1).getDay();

  const daysInPrevMonth = new Date(currentYear, currentMonth, 0).getDate();

  for (let i = firstDayIndex - 1; i >= 0; i--) {
    const prevDay = daysInPrevMonth - i;
    const prevYear = currentMonth === 0 ? currentYear - 1 : currentYear;
    const prevMonth = currentMonth === 0 ? 11 : currentMonth - 1;
    const dateKey = toDateKey(prevYear, prevMonth, prevDay);

    calendarCells.push({
      day: prevDay,
      year: prevYear,
      month: prevMonth,
      dateKey,
      isCurrentMonth: false,
      isToday: dateKey === todayKey,
      isSelected: dateKey === selectedDate,
      events: eventsByDate[dateKey] || []
    });
  }

  for (let day = 1; day <= daysInCurrentMonth; day++) {
    const dateKey = toDateKey(currentYear, currentMonth, day);

    calendarCells.push({
      day,
      year: currentYear,
      month: currentMonth,
      dateKey,
      isCurrentMonth: true,
      isToday: dateKey === todayKey,
      isSelected: dateKey === selectedDate,
      events: eventsByDate[dateKey] || []
    });
  }

  const totalCellsNeeded = Math.ceil(calendarCells.length / 7) * 7;
  const trailingCount = totalCellsNeeded - calendarCells.length;
  for (let day = 1; day <= trailingCount; day++) {
    const nextYear = currentMonth === 11 ? currentYear + 1 : currentYear;
    const nextMonth = currentMonth === 11 ? 0 : currentMonth + 1;
    const dateKey = toDateKey(nextYear, nextMonth, day);

    calendarCells.push({
      day,
      year: nextYear,
      month: nextMonth,
      dateKey,
      isCurrentMonth: false,
      isToday: dateKey === todayKey,
      isSelected: dateKey === selectedDate,
      events: eventsByDate[dateKey] || []
    });
  }

  const selectedDateEvents = eventsByDate[selectedDate] || [];

  const parsedSelectedDate = parseDate(selectedDate);
  const weekdayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const selectedDateFormatted = parsedSelectedDate
    ? `${weekdayNames[parsedSelectedDate.getDay()]}, ${formatDisplayDate(parsedSelectedDate)}`
    : selectedDate;

  let currentMonthEventsCount = 0;
  const currentMonthPrefix = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`;
  Object.entries(eventsByDate).forEach(([key, evts]) => {
    if (key.startsWith(currentMonthPrefix)) {
      currentMonthEventsCount += evts.length;
    }
  });

  const activeHolidayError = holidayErrorsByYear[currentYear] || null;
  const isMissingCalendarificConfig =
    typeof activeHolidayError === 'string' &&
    (activeHolidayError.includes('missing_api_key') ||
      activeHolidayError.includes('CALENDARIFIC_API_KEY'));

  return (
    <div className="interactive-calendar-wrapper">
      
      <div className="calendar-controls-card">
        <div className="calendar-header-row">
          <div className="calendar-title-group">
            <h2 className="calendar-month-heading">
              {MONTH_NAMES[currentMonth]} {currentYear}
            </h2>
            <span className="summary-chip calendar-events-count-chip">
              {currentMonthEventsCount} {currentMonthEventsCount === 1 ? 'Item' : 'Items'} this month
            </span>
            {loadingYearHolidays || festivalsLoading ? (
              <span className="summary-chip calendar-loading-chip">
                ⏳ Loading holidays...
              </span>
            ) : holidaySource === 'cache' ? (
              <span className="summary-chip calendar-cache-chip" title="Showing locally cached holidays for this year">
                ⚡ Cached {currentYear}
              </span>
            ) : null}
          </div>

          <div className="calendar-nav-buttons">
            <select
              className="calendar-module-filter"
              aria-label="Filter calendar by module"
              value={moduleFilter}
              onChange={(e) => setModuleFilter(e.target.value)}
            >
              <option value="All">All Events</option>
              <option value="Tasks">Tasks</option>
              <option value="Vehicles">Vehicles</option>
              <option value="Documents">Documents</option>
              <option value="Warranties">Warranties</option>
              <option value="Payments">Payments</option>
              <option value="Appointments">Appointments</option>
              <option value="Reminders">Reminders</option>
              <option value="Holidays">Festivals & Holidays</option>
            </select>
            <button
              type="button"
              className="btn-calendar-nav"
              onClick={handlePrevMonth}
              title="Previous Month"
              aria-label="Previous Month"
            >
              ‹ Prev
            </button>
            <button
              type="button"
              className="btn-calendar-today"
              onClick={handleGoToToday}
              title="Go to Today"
            >
              Today
            </button>
            <button
              type="button"
              className="btn-calendar-nav"
              onClick={handleNextMonth}
              title="Next Month"
              aria-label="Next Month"
            >
              Next ›
            </button>
          </div>
        </div>

        {activeHolidayError && activeYearHolidays.length === 0 && !loadingYearHolidays && (
          <div
            className="calendar-status-banner info-banner"
            role="status"
            style={{ flexWrap: 'wrap', justifyContent: 'space-between' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: '1 1 240px' }}>
              <span className="status-banner-icon">{isMissingCalendarificConfig ? '💡' : '⚠️'}</span>
              <span className="status-banner-text">
                {isMissingCalendarificConfig ? (
                  <>
                    Calendarific API key setup: Set <code>CALENDARIFIC_API_KEY</code> in{' '}
                    <code>.env.local</code> to fetch live holidays for {currentYear}. Personal
                    schedule and tasks remain active.
                  </>
                ) : (
                  <>
                    Unable to load holidays for {currentYear}. Please try again. Personal schedule
                    and tasks remain active.
                  </>
                )}
              </span>
            </div>
            <button
              type="button"
              className="btn-secondary"
              onClick={handleRetryHolidays}
              disabled={loadingYearHolidays}
              style={{ flexShrink: 0, padding: '5px 12px', fontSize: '12px' }}
            >
              Retry Holidays
            </button>
          </div>
        )}

        <div className="calendar-legend-bar" aria-label="Calendar event legend">
          <span className="legend-item"><span className="legend-dot event-dot-national-holiday" /> National Holiday</span>
          <span className="legend-item"><span className="legend-dot event-dot-festival" /> Cultural Festival</span>
          <span className="legend-item"><span className="legend-dot event-dot-tasks" /> Tasks</span>
          <span className="legend-item"><span className="legend-dot event-dot-bills" /> Commitments</span>
        </div>
      </div>

      
      <div className="calendar-main-layout">
        
        <div className="calendar-grid-card">
          
          <div className="calendar-weekdays-row">
            {WEEKDAYS.map(day => (
              <div key={day} className="calendar-weekday-header">
                {day}
              </div>
            ))}
          </div>

          
          <div className="calendar-days-grid" role="grid" aria-label="Monthly Calendar">
            {calendarCells.map((cell) => {
              const hasEvents = cell.events.length > 0;

              return (
                <button
                  type="button"
                  key={cell.dateKey}
                  className={`calendar-day-cell ${
                    cell.isCurrentMonth ? 'current-month' : 'other-month'
                  } ${cell.isToday ? 'is-today' : ''} ${
                    cell.isSelected ? 'is-selected' : ''
                  } ${hasEvents ? 'has-events' : ''}`}
                  onClick={() => {
                    setSelectedDate(cell.dateKey);
                    if (!cell.isCurrentMonth) {
                      setCurrentYear(cell.year);
                      setCurrentMonth(cell.month);
                    }
                  }}
                  title={`${cell.dateKey} — ${cell.events.length} event(s)`}
                >
                  <div className="calendar-day-header">
                    <span className="calendar-day-number">{cell.day}</span>
                    {cell.isToday && (
                      <span className="calendar-today-tag">Today</span>
                    )}
                  </div>

                  
                  {hasEvents && (
                    <div className="calendar-day-events">
                      <div className="calendar-event-dots">
                        {cell.events.slice(0, 3).map((evt) => {
                          let dotClass = `event-dot-${(evt.module || 'task').toLowerCase().replace(/\s+/g, '-')}`;
                          if (evt.isNationalHoliday) {
                            dotClass = 'event-dot-national-holiday';
                          } else if (evt.isHoliday) {
                            dotClass = 'event-dot-festival';
                          }

                          return (
                            <span
                              key={`${evt.id}-${evt.module}`}
                              className={`event-dot ${dotClass}`}
                              title={`${evt.module}: ${evt.title}`}
                            />
                          );
                        })}
                        {cell.events.length > 3 && (
                          <span className="event-dot-plus" title={`+${cell.events.length - 3} more`}>
                            +{cell.events.length - 3}
                          </span>
                        )}
                      </div>
                      <span className="calendar-event-count-badge">
                        {cell.events.length} {cell.events.length === 1 ? 'item' : 'items'}
                      </span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        
        <aside className="calendar-details-panel">
          <div className="details-header">
            <div>
              <span className="details-sub-label">Selected Date Schedule</span>
              <h3 className="details-date-title">{selectedDateFormatted}</h3>
            </div>
            <div className="details-header-actions">
              {selectedDate === todayKey && (
                <span className="task-badge deadline-today">Today</span>
              )}
              {onQuickAddTask && (
                <button
                  type="button"
                  className="btn-primary btn-calendar-add-task"
                  onClick={() => onQuickAddTask(selectedDate)}
                >
                  + Add Task
                </button>
              )}
            </div>
          </div>

          <div className="details-content-area">
            {selectedDateEvents.length > 0 ? (
              <div className="selected-events-list">
                <div className="events-count-banner">
                  {selectedDateEvents.length} {selectedDateEvents.length === 1 ? 'item scheduled' : 'items scheduled'}
                </div>

                {selectedDateEvents.map((evt) => {
                  if (evt.isHoliday) {
                    return (
                      <article
                        key={evt.id}
                        className={`calendar-event-card holiday-card ${
                          evt.isNationalHoliday ? 'national-holiday-card' : 'festival-card'
                        }`}
                      >
                        <div className="event-card-top">
                          <div className="event-badges-group">
                            <span
                              className={`task-badge ${
                                evt.isNationalHoliday ? 'badge-national-holiday' : 'badge-festival'
                              }`}
                            >
                              {evt.isNationalHoliday ? '🇮🇳 National Holiday' : '✨ Cultural Festival'}
                            </span>
                            {evt.religion && evt.religion !== 'national' && (
                              <span className="task-badge badge-religion">
                                {evt.religion.charAt(0).toUpperCase() + evt.religion.slice(1)}
                              </span>
                            )}
                            {evt.fixedDate && (
                              <span className="task-badge badge-fixed-date" title="Observed on same date every year">
                                Fixed Date
                              </span>
                            )}
                          </div>
                          <span className={`task-badge ${evt.badgeClass || 'status-pending'}`}>
                            {evt.statusLabel}
                          </span>
                        </div>

                        <div className="event-card-content">
                          <div className="holiday-title-header">
                            <h4 className="event-card-title">{evt.title}</h4>
                            {evt.hindiName && (
                              <span className="holiday-hindi-title" lang="hi" title="Hindi name">
                                {evt.hindiName}
                              </span>
                            )}
                          </div>
                          {evt.description && (
                            <p className="event-card-meta holiday-description">{evt.description}</p>
                          )}
                          {evt.locations && evt.locations !== 'All' && (
                            <div className="holiday-states-meta">
                              <span className="holiday-states-label">Locations:</span>{' '}
                              <span className="holiday-states-list">
                                {Array.isArray(evt.locations) ? evt.locations.join(', ') : String(evt.locations)}
                              </span>
                            </div>
                          )}
                        </div>
                      </article>
                    );
                  }

                  const isTask = evt.module === 'Tasks';

                  return (
                    <article key={evt.id} className="calendar-event-card">
                      <div className="event-card-top">
                        <div className="event-badges-group">
                          <span className="task-badge status-pending event-module-badge">
                            {evt.module}
                          </span>
                          <span className={`task-badge ${evt.badgeClass || 'status-pending'}`}>
                            {evt.statusLabel}
                          </span>
                        </div>
                        {evt.time && (
                          <span className="event-time-pill">⏰ {evt.time}</span>
                        )}
                      </div>

                      <div className="event-card-content">
                        <h4 className="event-card-title">{evt.title}</h4>
                        {evt.metaDetails && (
                          <p className="event-card-meta">{evt.metaDetails}</p>
                        )}
                      </div>

                      <div className="event-card-footer-action">
                        {isTask && onEditTask ? (
                          <button
                            type="button"
                            className="btn-secondary event-action-button"
                            onClick={() => {
                              const found = tasks.find(t => t.id === evt.sourceId);
                              if (found) {
                                onEditTask(found);
                              } else if (onNavigate) {
                                onNavigate('tasks');
                              }
                            }}
                          >
                            ✏️ Edit Task
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn-secondary event-action-button"
                            onClick={() => onNavigate && onNavigate(evt.route)}
                          >
                            Open {evt.module} →
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="empty-date-state">
                <div className="empty-date-icon">📅</div>
                <h4 className="empty-date-title">No items scheduled</h4>
                <p className="empty-date-desc">
                  There are no tasks, appointments, renewals, or deadlines scheduled for this date.
                </p>
                {onNavigate && (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => onNavigate('tasks')}
                  >
                    View All Tasks →
                  </button>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>

      <footer className="calendar-attribution-footer">
        <span className="calendar-attribution-text">
          Holiday data powered by{' '}
          <a
            href="https://calendarific.com"
            target="_blank"
            rel="noopener noreferrer"
            className="calendar-attribution-link"
          >
            Calendarific
          </a>
        </span>
      </footer>
    </div>
  );
}
