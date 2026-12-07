import {
  getInitialTasks,
  getInitialBills,
  getInitialSubscriptions,
  getInitialAppointments,
  getInitialReminders,
  getInitialVehicles,
  getInitialWarranties,
  getInitialDocuments
} from './sampleData.js';


export function parseDate(dateStr) {
  if (!dateStr) return null;
  const s = String(dateStr).trim();

  const mIso = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (mIso) {
    const d = new Date(parseInt(mIso[1], 10), parseInt(mIso[2], 10) - 1, parseInt(mIso[3], 10));
    d.setHours(0, 0, 0, 0);
    return isNaN(d.getTime()) ? null : d;
  }

  const mDmy = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (mDmy) {
    const d = new Date(parseInt(mDmy[3], 10), parseInt(mDmy[2], 10) - 1, parseInt(mDmy[1], 10));
    d.setHours(0, 0, 0, 0);
    return isNaN(d.getTime()) ? null : d;
  }

  const d = new Date(s);
  if (!isNaN(d.getTime())) {
    d.setHours(0, 0, 0, 0);
    return d;
  }

  return null;
}


export function formatDisplayDate(dateInput) {
  const d = dateInput instanceof Date ? dateInput : parseDate(dateInput);
  if (!d) return String(dateInput || '—');

  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const day = String(d.getDate()).padStart(2, '0');
  const month = months[d.getMonth()];
  const year = d.getFullYear();

  return `${day} ${month} ${year}`;
}


export function calculateDiffDays(targetDate, baseDate = new Date()) {
  const target = targetDate instanceof Date ? targetDate : parseDate(targetDate);
  if (!target) return null;

  const today = new Date(baseDate);
  today.setHours(0, 0, 0, 0);

  const diffTime = target.getTime() - today.getTime();
  return Math.round(diffTime / (1000 * 60 * 60 * 24));
}


export function getEventStatusDetails(diffDays, module, time = '', isCompleted = false) {
  if (isCompleted) {
    return { type: 'completed', label: 'Completed', badgeClass: 'status-completed' };
  }

  if (diffDays === null || diffDays === undefined) {
    return { type: 'unknown', label: 'Scheduled', badgeClass: 'status-pending' };
  }

  if (diffDays < 0) {
    const daysAgo = Math.abs(diffDays);
    return {
      type: 'overdue',
      label: daysAgo === 1 ? 'Overdue (1 day)' : `Overdue (${daysAgo} days)`,
      badgeClass: 'priority-high'
    };
  }

  if (diffDays === 0) {
    let label = 'Due Today';
    if (module === 'Appointments' && time) {
      label = `Today at ${time}`;
    } else if (['Documents', 'Warranties', 'Vehicles'].includes(module)) {
      label = 'Expires Today';
    } else if (module === 'Subscriptions') {
      label = 'Renews Today';
    }
    return { type: 'today', label, badgeClass: 'priority-medium' };
  }

  if (diffDays === 1) {
    let label = 'Due Tomorrow';
    if (module === 'Appointments' && time) {
      label = `Tomorrow at ${time}`;
    } else if (['Documents', 'Warranties', 'Vehicles'].includes(module)) {
      label = 'Expires Tomorrow';
    } else if (module === 'Subscriptions') {
      label = 'Renews Tomorrow';
    }
    return { type: 'tomorrow', label, badgeClass: 'priority-medium' };
  }

  if (diffDays <= 7) {
    let label = `Due in ${diffDays} days`;
    if (['Documents', 'Warranties', 'Vehicles'].includes(module)) {
      label = `Expiring in ${diffDays} days`;
    } else if (module === 'Subscriptions') {
      label = `Renews in ${diffDays} days`;
    }
    return { type: 'soon', label, badgeClass: 'priority-medium' };
  }

  if (diffDays <= 30 && ['Documents', 'Warranties', 'Vehicles'].includes(module)) {
    return {
      type: 'soon',
      label: `Expiring in ${diffDays} days`,
      badgeClass: 'priority-medium'
    };
  }

  return {
    type: 'upcoming',
    label: `In ${diffDays} days`,
    badgeClass: 'status-pending'
  };
}


function safeGetLocalStorage(key, fallback) {
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (err) {
    console.warn(`Could not read ${key} from localStorage:`, err);
  }
  return fallback;
}


function normalizeTitle(title = '') {
  return title
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .replace(/\b(renew|renewal|check|checkup|due|expiry|policy|bill|payment|review|schedule)\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}


export function formatFestivalEvent(festival, targetYear = new Date().getFullYear(), baseDate = new Date()) {
  if (!festival || typeof festival !== 'object') return null;

  let dateStr = null;
  const numYear = Number(targetYear);

  if (typeof festival.date === 'string' && festival.date.match(/^\d{4}-\d{2}-\d{2}$/)) {
    if (festival.date.startsWith(`${numYear}-`)) {
      dateStr = festival.date;
    }
  } else if (festival.month && festival.day && festival.year === numYear) {
    const m = String(festival.month).padStart(2, '0');
    const d = String(festival.day).padStart(2, '0');
    dateStr = `${numYear}-${m}-${d}`;
  }

  if (!dateStr) return null;

  const d = parseDate(dateStr);
  if (!d) return null;

  const diffDays = calculateDiffDays(d, baseDate);
  const isNational = Boolean(
    festival.isNationalHoliday ||
    festival.national_holiday ||
    (Array.isArray(festival.types) && festival.types.some(t => /national/i.test(t))) ||
    festival.primary_type === 'National holiday' ||
    festival.religion === 'national'
  );
  const moduleName = isNational ? 'National Holiday' : 'Festival';

  let statusType;
  let statusLabel;
  let badgeClass;

  if (diffDays < 0) {
    statusType = 'past';
    statusLabel = 'Observed';
    badgeClass = 'status-completed';
  } else if (diffDays === 0) {
    statusType = 'today';
    statusLabel = 'Today';
    badgeClass = isNational ? 'status-completed' : 'priority-medium';
  } else if (diffDays === 1) {
    statusType = 'tomorrow';
    statusLabel = 'Tomorrow';
    badgeClass = isNational ? 'status-completed' : 'priority-medium';
  } else {
    statusType = 'upcoming';
    statusLabel = `In ${diffDays} days`;
    badgeClass = 'status-pending';
  }

  const holidayName = festival.name || festival.title || 'Holiday';

  return {
    id: `holiday-${festival.id || holidayName.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${numYear}`,
    sourceId: festival.id || holidayName,
    title: holidayName,
    hindiName: festival.hindiName || festival.local_name || '',
    localNames: festival.localNames || festival.local_names || {},
    module: moduleName,
    route: null,
    date: dateStr,
    completed: diffDays < 0,
    priority: isNational ? 'High' : 'Low',
    metaDetails: festival.description || (festival.primary_type ? `${festival.primary_type} • India` : 'Public Observance'),
    actionLabel: null,
    isHoliday: true,
    isNationalHoliday: isNational,
    isRestrictedHoliday: Boolean(festival.isRestrictedHoliday || festival.restricted_holiday),
    fixedDate: Boolean(festival.fixedDate || festival.fixed_date),
    religion: festival.religion || (isNational ? 'national' : 'general'),
    description: festival.description || '',
    types: Array.isArray(festival.types) ? festival.types : [],
    primary_type: festival.primary_type || (isNational ? 'National holiday' : 'Festival'),
    states: festival.states || festival.locations || 'All',
    locations: festival.locations || festival.states || 'All',
    diffDays,
    statusType,
    statusLabel,
    badgeClass,
    formattedDate: formatDisplayDate(d),
    normTitle: normalizeTitle(holidayName)
  };
}


export function getAllDashboardEvents(tasksProp = null, baseDate = new Date(), festivals = []) {
  const rawEvents = [];

  const tasks = Array.isArray(tasksProp) ? tasksProp : safeGetLocalStorage('tasks', getInitialTasks(baseDate));
  tasks.forEach(task => {
    if (task.dueDate) {
      rawEvents.push({
        id: `task-${task.id}`,
        sourceId: task.id,
        title: task.title,
        module: 'Tasks',
        route: 'tasks',
        date: task.dueDate,
        completed: !!task.completed,
        priority: task.priority || 'Medium',
        metaDetails: task.category ? `Category: ${task.category}` : 'Task',
        actionLabel: 'Open Tasks'
      });
    }
  });

  const vehicles = safeGetLocalStorage('lifeadmin_vehicles', getInitialVehicles(baseDate));
  const appointments = safeGetLocalStorage('lifeadmin_appointments', getInitialAppointments(baseDate));

  const documents = safeGetLocalStorage('lifeadmin_documents', getInitialDocuments(baseDate));
  documents.forEach(doc => {
    if (doc.expiryDate) {
      // Avoid duplicate event if this document is a vehicle insurance policy matching the vehicle's insuranceExpiry
      const isDuplicateVehicleInsurance = vehicles.some(
        v => v.insuranceExpiry === doc.expiryDate && (v.insuranceDocId === doc.id || v.id === doc.vehicleId)
      );
      if (isDuplicateVehicleInsurance) {
        return;
      }

      rawEvents.push({
        id: `doc-${doc.id}`,
        sourceId: doc.id,
        title: `${doc.name} Expiry`,
        module: 'Documents',
        route: 'documents',
        date: doc.expiryDate,
        priority: 'High',
        metaDetails: doc.documentNumber ? `Doc No: ${doc.documentNumber}` : (doc.type || 'Document'),
        actionLabel: 'Open Documents'
      });
    }
  });

  vehicles.forEach(v => {
    const vehName = v.name || 'Vehicle';
    const vehNum = v.vehicleNumber ? ` (${v.vehicleNumber})` : '';

    if (v.insuranceExpiry) {
      rawEvents.push({
        id: `veh-ins-${v.id}`,
        sourceId: v.id,
        title: `${vehName} Insurance Expiry`,
        module: 'Vehicles',
        route: 'vehicles',
        date: v.insuranceExpiry,
        priority: 'High',
        metaDetails: `Registration: ${v.vehicleNumber || 'Vehicle'}`,
        actionLabel: 'Open Vehicles'
      });
    }

    if (v.pucExpiry) {
      rawEvents.push({
        id: `veh-puc-${v.id}`,
        sourceId: v.id,
        title: `${vehName} Emission Check (PUC)`,
        module: 'Vehicles',
        route: 'vehicles',
        date: v.pucExpiry,
        priority: 'High',
        metaDetails: `Pollution Under Control${vehNum}`,
        actionLabel: 'Open Vehicles'
      });
    }

    const srvDate = v.serviceDate || v.serviceDue;
    if (srvDate) {
      // If there is already an upcoming service appointment scheduled for this vehicle on this date, skip duplicate
      const hasMatchingServiceAppt = appointments.some(
        a => a.date === srvDate && (a.vehicleId === v.id || a.category === 'Service Center') && a.status !== 'Cancelled'
      );
      if (!hasMatchingServiceAppt) {
        rawEvents.push({
          id: `veh-srv-${v.id}`,
          sourceId: v.id,
          title: `${vehName} Service Due`,
          module: 'Vehicles',
          route: 'vehicles',
          date: srvDate,
          priority: 'Medium',
          metaDetails: `Periodic maintenance${vehNum}`,
          actionLabel: 'Open Vehicles'
        });
      }
    }
  });

  const warranties = safeGetLocalStorage('lifeadmin_warranties', getInitialWarranties(baseDate));
  warranties.forEach(w => {
    const expDate = w.warrantyExpiry || w.expiryDate;
    if (expDate) {
      rawEvents.push({
        id: `warr-${w.id}`,
        sourceId: w.id,
        title: `${w.productName} Warranty Expiry`,
        module: 'Warranties',
        route: 'warranties',
        date: expDate,
        priority: 'Medium',
        metaDetails: w.notes || 'Warranty Coverage',
        actionLabel: 'Open Warranties'
      });
    }
  });

  const bills = safeGetLocalStorage('lifeadmin_bills', getInitialBills(baseDate));
  bills.forEach(b => {
    if (b.status !== 'Paid' && b.dueDate) {
      rawEvents.push({
        id: `bill-${b.id}`,
        sourceId: b.id,
        title: `${b.name} Due`,
        module: 'Bills',
        route: 'bills',
        date: b.dueDate,
        priority: b.status === 'Overdue' ? 'High' : 'Medium',
        metaDetails: `Amount: ₹${b.amount ? Number(b.amount).toLocaleString('en-IN') : '0'} • ${b.category || 'Bill'}`,
        actionLabel: 'Open Bills'
      });
    }
  });

  const subscriptions = safeGetLocalStorage('lifeadmin_subscriptions', getInitialSubscriptions(baseDate));
  subscriptions.forEach(s => {
    const renewalDate = s.nextRenewal || s.renewalDate || s.dueDate;
    if (s.status === 'Active' && renewalDate) {
      rawEvents.push({
        id: `sub-${s.id}`,
        sourceId: s.id,
        title: `${s.name} Billing Renewal`,
        module: 'Subscriptions',
        route: 'subscriptions',
        date: renewalDate,
        priority: 'Low',
        metaDetails: `₹${s.price}/${s.billingCycle || 'month'} • ${s.category || 'Subscription'}`,
        actionLabel: 'Open Subscriptions'
      });
    }
  });

  appointments.forEach(a => {
    if (a.status !== 'Completed' && a.status !== 'Cancelled' && a.date) {
      rawEvents.push({
        id: `apt-${a.id}`,
        sourceId: a.id,
        title: a.title,
        module: 'Appointments',
        route: 'appointments',
        date: a.date,
        time: a.time || '',
        priority: 'High',
        metaDetails: `${a.time ? `${a.time} • ` : ''}${a.location || a.category || 'Appointment'}`,
        actionLabel: 'Open Appointments'
      });
    }
  });

  const reminders = safeGetLocalStorage('lifeadmin_reminders', getInitialReminders(baseDate));
  reminders.forEach(r => {
    const remDate = r.date || r.dueDate;
    if (!r.completed && remDate) {
      rawEvents.push({
        id: `rem-${r.id}`,
        sourceId: r.id,
        title: r.title,
        module: 'Reminders',
        route: 'reminders',
        date: remDate,
        priority: r.priority || 'Medium',
        metaDetails: r.category ? `Category: ${r.category}` : 'Reminder',
        actionLabel: 'Open Reminders'
      });
    }
  });

  const processedEvents = [];
  rawEvents.forEach(item => {
    const d = parseDate(item.date);
    if (!d) return;

    const diffDays = calculateDiffDays(d, baseDate);
    const status = getEventStatusDetails(diffDays, item.module, item.time, item.completed);

    processedEvents.push({
      ...item,
      diffDays,
      statusType: status.type,
      statusLabel: status.label,
      badgeClass: status.badgeClass,
      formattedDate: formatDisplayDate(d),
      normTitle: normalizeTitle(item.title)
    });
  });

  if (Array.isArray(festivals) && festivals.length > 0) {
    const currentYear = baseDate.getFullYear();
    festivals.forEach(fest => {
      const formatted = formatFestivalEvent(fest, currentYear, baseDate);
      if (formatted) {
        processedEvents.push(formatted);
      }
    });
  }

  const finalEvents = [];
  const taskEvents = processedEvents.filter(e => e.module === 'Tasks');
  const appointmentEvents = processedEvents.filter(e => e.module === 'Appointments');
  const billEvents = processedEvents.filter(e => e.module === 'Bills');

  processedEvents.forEach(evt => {
    if (evt.isHoliday) {
      finalEvents.push(evt);
      return;
    }

    if (evt.module === 'Reminders') {
      const matchingTask = taskEvents.find(t => {
        const titleMatch = t.normTitle && evt.normTitle && (
          t.normTitle.includes(evt.normTitle) ||
          evt.normTitle.includes(t.normTitle)
        );
        const dateMatch = Math.abs(t.diffDays - evt.diffDays) <= 1;
        return titleMatch && dateMatch;
      });

      if (matchingTask) {
        matchingTask.linkedInfo = `Linked Reminder: ${evt.title}`;
        return;
      }

      const matchingAppt = appointmentEvents.find(a => {
        const dateMatch = a.diffDays === evt.diffDays;
        const titleMatch = a.normTitle && evt.normTitle && (
          a.normTitle.includes(evt.normTitle) ||
          evt.normTitle.includes(a.normTitle)
        );
        return dateMatch && titleMatch;
      });

      if (matchingAppt) {
        matchingAppt.linkedInfo = `Linked Reminder: ${evt.title}`;
        return;
      }

      const matchingBill = billEvents.find(b => {
        const dateMatch = b.diffDays === evt.diffDays;
        const titleMatch = b.normTitle && evt.normTitle && (
          b.normTitle.includes(evt.normTitle) ||
          evt.normTitle.includes(b.normTitle)
        );
        return dateMatch && titleMatch;
      });

      if (matchingBill) {
        matchingBill.linkedInfo = `Linked Reminder: ${evt.title}`;
        return;
      }
    }

    if (evt.module === 'Vehicles' || evt.module === 'Warranties') {
      const matchingTask = taskEvents.find(t => {
        const titleMatch = t.normTitle && evt.normTitle && (
          t.normTitle.includes(evt.normTitle) ||
          evt.normTitle.includes(t.normTitle)
        );
        const dateProximity = Math.abs(t.diffDays - evt.diffDays) <= 35;
        return titleMatch && dateProximity;
      });

      if (matchingTask) {
        matchingTask.linkedInfo = `Linked to ${evt.module}: ${evt.title}`;
      }
    }

    finalEvents.push(evt);
  });

  finalEvents.sort((a, b) => a.diffDays - b.diffDays);

  return finalEvents;
}
