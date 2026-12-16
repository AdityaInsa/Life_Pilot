export function getDateOffset(daysOffset = 0, baseDate = new Date()) {
  const d = new Date(baseDate);
  d.setDate(d.getDate() + daysOffset);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export const DEFAULT_DEMO_CATEGORIES = [
  'Work',
  'Personal',
  'Vehicles',
  'Bills',
  'Appointments',
  'College'
];

export function getDemoUser() {
  return {
    id: 'usr-aarav-verma',
    name: 'Aarav Verma',
    email: 'aarav.verma@example.in',
    city: 'Ludhiana, Punjab',
    profession: 'Software Engineer',
    phone: '+91 98765 43210'
  };
}

export function ensureDemoCredentialsInitialized() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }

  try {
    const existingUsersRaw = window.localStorage.getItem('lifepilot_users');
    let usersList = [];
    if (existingUsersRaw) {
      try {
        const parsed = JSON.parse(existingUsersRaw);
        if (Array.isArray(parsed)) usersList = parsed;
      } catch {
        usersList = [];
      }
    }

    const demoUser = getDemoUser();
    const hasDemoUser = usersList.some(
      (u) => (u.email || '').toLowerCase() === demoUser.email.toLowerCase()
    );

    if (!hasDemoUser) {
      usersList.push({
        id: demoUser.id,
        name: demoUser.name,
        email: demoUser.email,
        password: 'password123'
      });
      window.localStorage.setItem('lifepilot_users', JSON.stringify(usersList));
    }
  } catch (err) {
    console.warn('[sampleData] Could not initialize demo credentials:', err);
  }
}
