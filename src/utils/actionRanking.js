import { calculateDiffDays, formatDisplayDate } from './dashboardEvents.js';


export function calculateActionScore(diffDays, priority = 'Medium', dateStr = null, timeStr = '') {
  const priorityMap = { High: 35, Medium: 20, Low: 10 };
  const priorityWeight = priorityMap[priority] || 20;

  if (diffDays === null || diffDays === undefined || !dateStr) {
    return {
      totalScore: 100 + priorityWeight,
      priorityWeight,
      urgencyTier: 'no-date',
      urgencyLabel: 'No Deadline',
      badgeClass: 'urgency-no-date',
      tierRank: 6
    };
  }

  if (diffDays < 0) {
    const daysAgo = Math.abs(diffDays);
    const overdueScore = 1000 + Math.min(daysAgo, 30) * 10 + priorityWeight;
    return {
      totalScore: overdueScore,
      priorityWeight,
      urgencyTier: 'overdue',
      urgencyLabel: daysAgo === 1 ? 'Overdue (1 day)' : `Overdue (${daysAgo} days)`,
      badgeClass: 'urgency-overdue',
      tierRank: 1
    };
  }

  if (diffDays === 0) {
    return {
      totalScore: 800 + priorityWeight,
      priorityWeight,
      urgencyTier: 'today',
      urgencyLabel: timeStr ? `Today at ${timeStr}` : 'Due Today',
      badgeClass: 'urgency-today',
      tierRank: 2
    };
  }

  if (diffDays === 1) {
    return {
      totalScore: 650 + priorityWeight,
      priorityWeight,
      urgencyTier: 'tomorrow',
      urgencyLabel: timeStr ? `Tomorrow at ${timeStr}` : 'Due Tomorrow',
      badgeClass: 'urgency-tomorrow',
      tierRank: 3
    };
  }

  if (diffDays === 2) {
    return {
      totalScore: 500 + priorityWeight,
      priorityWeight,
      urgencyTier: 'in-2-days',
      urgencyLabel: 'Due in 2 days',
      badgeClass: 'urgency-in-2-days',
      tierRank: 4
    };
  }

  if (diffDays <= 7) {
    return {
      totalScore: 350 + priorityWeight - (diffDays * 10),
      priorityWeight,
      urgencyTier: 'soon',
      urgencyLabel: `Due in ${diffDays} days`,
      badgeClass: 'urgency-soon',
      tierRank: 5
    };
  }

  if (diffDays <= 30) {
    return {
      totalScore: 180 + priorityWeight - diffDays,
      priorityWeight,
      urgencyTier: 'upcoming',
      urgencyLabel: `In ${diffDays} days`,
      badgeClass: 'urgency-upcoming',
      tierRank: 6
    };
  }

  return {
    totalScore: 50 + priorityWeight - Math.min(diffDays, 40),
    priorityWeight,
    urgencyTier: 'distant',
    urgencyLabel: `In ${diffDays} days`,
    badgeClass: 'urgency-distant',
    tierRank: 7
  };
}


export function getRankedActionItems(tasks = [], allEvents = [], baseDate = new Date()) {
  const candidates = [];
  const seenActionKeys = new Set();

  tasks.forEach(task => {
    if (task.completed) return;

    const diffDays = task.dueDate ? calculateDiffDays(task.dueDate, baseDate) : null;
    const scoreData = calculateActionScore(diffDays, task.priority, task.dueDate);
    const actionKey = `task-${task.id}`;
    seenActionKeys.add(actionKey);

    candidates.push({
      id: actionKey,
      sourceId: task.id,
      isTask: true,
      taskRef: task,
      title: task.title,
      module: 'Tasks',
      route: 'tasks',
      date: task.dueDate || null,
      formattedDate: task.dueDate ? formatDisplayDate(task.dueDate) : 'No due date',
      diffDays,
      priority: task.priority || 'Medium',
      category: task.category || 'General',
      metaDetails: task.category ? `Category: ${task.category}` : 'Task',
      completed: false,
      score: scoreData
    });
  });

  allEvents.forEach(evt => {
    if (evt.module === 'Tasks') return;
    if (evt.isHoliday) return;
    if (evt.completed) return;

    const actionKey = `${evt.module}-${evt.sourceId || evt.id}`;
    if (seenActionKeys.has(actionKey)) return;
    seenActionKeys.add(actionKey);

    const norm = (evt.title || '').toLowerCase().trim();
    const isDuplicateOfTask = candidates.some(c => {
      const cNorm = (c.title || '').toLowerCase().trim();
      return (cNorm.includes(norm) || norm.includes(cNorm)) && c.diffDays === evt.diffDays;
    });
    if (isDuplicateOfTask) return;

    const diffDays = evt.diffDays !== undefined ? evt.diffDays : (evt.date ? calculateDiffDays(evt.date, baseDate) : null);
    const scoreData = calculateActionScore(diffDays, evt.priority, evt.date, evt.time);

    candidates.push({
      id: evt.id,
      sourceId: evt.sourceId,
      isTask: false,
      taskRef: null,
      title: evt.title,
      module: evt.module,
      route: evt.route,
      date: evt.date || null,
      formattedDate: evt.formattedDate || (evt.date ? formatDisplayDate(evt.date) : 'Scheduled'),
      diffDays,
      priority: evt.priority || 'Medium',
      time: evt.time || '',
      category: evt.module,
      metaDetails: evt.metaDetails || '',
      completed: false,
      score: scoreData,
      actionLabel: evt.actionLabel || `Open ${evt.module}`
    });
  });

  candidates.sort((a, b) => {
    if (b.score.totalScore !== a.score.totalScore) {
      return b.score.totalScore - a.score.totalScore;
    }
    if (a.diffDays !== null && b.diffDays !== null && a.diffDays !== b.diffDays) {
      return a.diffDays - b.diffDays;
    }
    if (a.diffDays !== null && b.diffDays === null) return -1;
    if (a.diffDays === null && b.diffDays !== null) return 1;
    if (b.score.priorityWeight !== a.score.priorityWeight) {
      return b.score.priorityWeight - a.score.priorityWeight;
    }
    return a.title.localeCompare(b.title);
  });

  return candidates;
}
