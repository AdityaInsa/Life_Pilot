/**
 * sampleData.js
 * Centralized, realistic, coherent demonstration dataset for LifePilot.
 *
 * Persona:
 * - Aarav Verma, young working professional (Software Engineer) living in Ludhiana, Punjab, India.
 * - Vehicle: Hyundai i20 Asta (Registration: PB-10-DF-4821).
 * - Fictional, realistic Indian context (PSPCL, Airtel Xstream, Ludhiana RTO, Dr. Sethi's Dental Clinic, Fortis Hospital, etc.).
 * - Indian Rupees (₹), dynamic dates relative to current date, no duplicates.
 */

export const CURRENT_DEMO_VERSION = '3.0';

export function getDateOffset(daysOffset = 0, baseDate = new Date()) {
  const d = new Date(baseDate);
  d.setDate(d.getDate() + daysOffset);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export const SAMPLE_TASK_IDS = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);

export const DEFAULT_DEMO_CATEGORIES = [
  'Work',
  'Personal',
  'Vehicles',
  'Bills',
  'Appointments',
  'College'
];

export const DEMO_STORAGE_KEYS = [
  'tasks',
  'lifeadmin_bills',
  'lifeadmin_subscriptions',
  'lifeadmin_vehicles',
  'lifeadmin_documents',
  'lifeadmin_warranties',
  'lifeadmin_appointments',
  'lifeadmin_reminders',
  'categories',
  'lifepilot_demo_version'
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

/**
 * 1. TASKS: 10 distinct tasks (mixture of pending, in-progress, completed, overdue, upcoming).
 */
export function getInitialTasks(baseDate = new Date()) {
  return [
    {
      id: 1,
      title: 'Finalize quarterly sprint release deliverables',
      category: 'Work',
      priority: 'High',
      dueDate: getDateOffset(1, baseDate),
      completed: false,
      isSample: true,
      notes: 'Review client pull requests and draft technical release notes for deployment.'
    },
    {
      id: 2,
      title: 'Prepare client architectural presentation slides',
      category: 'Work',
      priority: 'Medium',
      dueDate: getDateOffset(5, baseDate),
      completed: false,
      isSample: true,
      notes: 'Draft slide deck summarizing cloud migration milestones for Monday sync.'
    },
    {
      id: 3,
      title: 'Book railway tickets for family trip to Amritsar',
      category: 'Personal',
      priority: 'Medium',
      dueDate: getDateOffset(7, baseDate),
      completed: false,
      isSample: true,
      notes: 'Reserve Vande Bharat Express executive seats on IRCTC for weekend visit.'
    },
    {
      id: 4,
      title: 'Submit mutual fund SIP tax exemption proofs',
      category: 'Personal',
      priority: 'Low',
      dueDate: getDateOffset(11, baseDate),
      completed: false,
      isSample: true,
      notes: 'Upload ELSS investment statements to company HR payroll portal for 80C.'
    },
    {
      id: 5,
      title: 'Compare motor insurance renewal quotes on PolicyBazaar',
      category: 'Vehicles',
      priority: 'High',
      dueDate: getDateOffset(4, baseDate),
      completed: false,
      vehicleId: 1,
      isSample: true,
      notes: 'Evaluate ICICI Lombard and HDFC ERGO comprehensive plans before current policy expires in 10 days.'
    },
    {
      id: 6,
      title: 'Schedule winter wardrobe dry cleaning',
      category: 'Personal',
      priority: 'Low',
      dueDate: getDateOffset(16, baseDate),
      completed: false,
      isSample: true,
      notes: 'Drop woollen suits and winter coats at Model Town dry cleaners.'
    },
    {
      id: 7,
      title: 'Verify quarterly credit score and report on CIBIL',
      category: 'Personal',
      priority: 'High',
      dueDate: getDateOffset(-2, baseDate),
      completed: false,
      isSample: true,
      notes: 'Check updated credit score and dispute any duplicate loan inquiries.'
    },
    {
      id: 8,
      title: 'Submit monthly expense reimbursement receipts',
      category: 'Work',
      priority: 'Medium',
      dueDate: getDateOffset(-4, baseDate),
      completed: true,
      completedAt: getDateOffset(-4, baseDate),
      isSample: true,
      notes: 'Submitted home broadband and official client travel expense receipts.'
    },
    {
      id: 9,
      title: 'Scan and backup physical lease agreement to digital vault',
      category: 'Personal',
      priority: 'Low',
      dueDate: getDateOffset(-6, baseDate),
      completed: true,
      completedAt: getDateOffset(-6, baseDate),
      documentId: 6,
      isSample: true,
      notes: 'Digitized signed apartment lease agreement and verified copy in Document Vault.'
    },
    {
      id: 10,
      title: 'Inspect car tyre pressure and windshield washer fluid',
      category: 'Vehicles',
      priority: 'Low',
      dueDate: getDateOffset(-8, baseDate),
      completed: true,
      completedAt: getDateOffset(-8, baseDate),
      vehicleId: 1,
      isSample: true,
      notes: 'Checked cold tyre pressure (33 PSI) at Shell petrol pump.'
    }
  ];
}

/**
 * 2. BILLS: 5 bills (INR ₹, realistic amounts, 3 pending, 1 overdue, 1 paid).
 */
export function getInitialBills(baseDate = new Date()) {
  return [
    {
      id: 1,
      name: 'PSPCL Electricity Bill',
      category: 'Utilities',
      amount: 2850,
      dueDate: getDateOffset(2, baseDate),
      status: 'Pending',
      recurring: true,
      notes: 'Punjab State Power Corporation domestic bi-monthly tariff - Account #4001928371',
      isSample: true
    },
    {
      id: 2,
      name: 'Airtel Xstream Fiber Broadband',
      category: 'Internet',
      amount: 1179,
      dueDate: getDateOffset(6, baseDate),
      status: 'Pending',
      recurring: true,
      notes: '200 Mbps unlimited fiber connection - Ludhiana South circle',
      isSample: true
    },
    {
      id: 3,
      name: 'Model Town Apartment Rent',
      category: 'Housing',
      amount: 14500,
      dueDate: getDateOffset(-1, baseDate),
      status: 'Overdue',
      recurring: true,
      notes: 'Monthly residential rent for 2BHK flat, Model Town, Ludhiana',
      isSample: true
    },
    {
      id: 4,
      name: 'Jio Postpaid Plus Plan',
      category: 'Utilities',
      amount: 471,
      dueDate: getDateOffset(-5, baseDate),
      status: 'Paid',
      recurring: true,
      notes: '75GB data rollover postpaid family plan - paid via UPI',
      isSample: true
    },
    {
      id: 5,
      name: 'HDFC Regalia Credit Card Bill',
      category: 'Credit Card',
      amount: 8420,
      dueDate: getDateOffset(12, baseDate),
      status: 'Pending',
      recurring: true,
      notes: 'Monthly statement payment due via NetBanking / UPI auto-debit',
      isSample: true
    }
  ];
}

/**
 * 3. SUBSCRIPTIONS: 4 active realistic services in INR.
 */
export function getInitialSubscriptions(baseDate = new Date()) {
  return [
    {
      id: 1,
      name: 'Spotify Premium',
      category: 'Music',
      price: 119,
      billingCycle: 'Monthly',
      nextRenewal: getDateOffset(4, baseDate),
      status: 'Active',
      notes: 'Individual ad-free music streaming plan',
      isSample: true
    },
    {
      id: 2,
      name: 'Netflix Standard HD',
      category: 'Entertainment',
      price: 499,
      billingCycle: 'Monthly',
      nextRenewal: getDateOffset(18, baseDate),
      status: 'Active',
      notes: '2-screen 1080p video streaming plan',
      isSample: true
    },
    {
      id: 3,
      name: 'GitHub Copilot Pro',
      category: 'Software',
      price: 850,
      billingCycle: 'Monthly',
      nextRenewal: getDateOffset(25, baseDate),
      status: 'Active',
      notes: 'Individual developer AI coding subscription',
      isSample: true
    },
    {
      id: 4,
      name: "Gold's Gym Membership Ludhiana",
      category: 'Fitness',
      price: 2500,
      billingCycle: 'Monthly',
      nextRenewal: getDateOffset(8, baseDate),
      status: 'Active',
      notes: 'Monthly gym & fitness center access - Mall Road branch, Ludhiana',
      isSample: true
    }
  ];
}

/**
 * 4. APPOINTMENTS: 4 realistic appointments (3 upcoming, 1 completed past).
 */
export function getInitialAppointments(baseDate = new Date()) {
  return [
    {
      id: 1,
      title: 'Routine Dental Scaling & Polish',
      category: 'Dentist',
      date: getDateOffset(3, baseDate),
      time: '10:30',
      location: "Dr. Sethi's Dental Clinic, Model Town, Ludhiana",
      notes: 'Bi-annual routine teeth cleaning and oral health checkup',
      status: 'Upcoming',
      isSample: true
    },
    {
      id: 2,
      title: 'Hyundai Periodic Vehicle Service',
      category: 'Service Center',
      date: getDateOffset(14, baseDate),
      time: '09:00',
      location: 'Joshi Hyundai Workshop, GT Road, Ludhiana',
      notes: '15,000 km periodic service, synthetic engine oil replacement and brake inspection',
      status: 'Upcoming',
      vehicleId: 1,
      isSample: true
    },
    {
      id: 3,
      title: 'Annual Preventive Health Checkup',
      category: 'Doctor',
      date: getDateOffset(28, baseDate),
      time: '08:30',
      location: 'Fortis Hospital, Chandigarh Road, Ludhiana',
      notes: 'Fasting lipid profile, CBC, vitamin levels and physician consultation',
      status: 'Upcoming',
      isSample: true
    },
    {
      id: 4,
      title: 'Bank KYC Update & NetBanking Token',
      category: 'Bank',
      date: getDateOffset(-3, baseDate),
      time: '11:30',
      location: 'HDFC Bank, Ferozepur Road Branch, Ludhiana',
      notes: 'Updated biometric KYC and linked corporate email address',
      status: 'Completed',
      isSample: true
    }
  ];
}

/**
 * 5. REMINDERS: 6 actionable reminders linked to relevant modules.
 */
export function getInitialReminders(baseDate = new Date()) {
  return [
    {
      id: 'rem-1',
      title: 'Review apartment rent transfer receipt',
      date: getDateOffset(0, baseDate),
      category: 'Bills',
      priority: 'High',
      completed: false,
      isSample: true,
      linkedModule: 'Bills',
      linkedId: 3,
      notes: 'Apartment rent was due yesterday; verify bank transfer clearance.'
    },
    {
      id: 'rem-2',
      title: 'Confirm morning dental appointment slot',
      date: getDateOffset(2, baseDate),
      category: 'Appointments',
      priority: 'Medium',
      completed: false,
      isSample: true,
      linkedModule: 'Appointments',
      linkedId: 1,
      notes: "Reply to Dr. Sethi's dental clinic SMS confirmation."
    },
    {
      id: 'rem-3',
      title: 'Check car insurance zero-dep quote comparisons',
      date: getDateOffset(4, baseDate),
      category: 'Vehicles',
      priority: 'High',
      completed: false,
      isSample: true,
      linkedModule: 'Vehicles',
      linkedId: 1,
      notes: 'Insurance expires in 10 days; finalize policy before the weekend.'
    },
    {
      id: 'rem-4',
      title: 'Airtel fiber broadband auto-pay reminder',
      date: getDateOffset(5, baseDate),
      category: 'Bills',
      priority: 'Low',
      completed: false,
      isSample: true,
      linkedModule: 'Bills',
      linkedId: 2,
      notes: 'Ensure UPI auto-debit account has sufficient funds for ₹1,179 bill.'
    },
    {
      id: 'rem-5',
      title: 'Review Spotify student plan vs individual renewal',
      date: getDateOffset(3, baseDate),
      category: 'Subscriptions',
      priority: 'Low',
      completed: false,
      isSample: true,
      linkedModule: 'Subscriptions',
      linkedId: 1,
      notes: 'Monthly auto-renewal scheduled on debit card.'
    },
    {
      id: 'rem-6',
      title: 'Fasting instructions for Fortis health checkup',
      date: getDateOffset(27, baseDate),
      category: 'Appointments',
      priority: 'Medium',
      completed: false,
      isSample: true,
      linkedModule: 'Appointments',
      linkedId: 3,
      notes: '10-hour overnight fasting required before morning blood sample collection.'
    }
  ];
}

/**
 * 6. VEHICLES: 1 vehicle (Hyundai i20 Asta, PB-10-DF-4821).
 */
export function getInitialVehicles(baseDate = new Date()) {
  return [
    {
      id: 1,
      name: 'Hyundai i20 Asta',
      vehicleNumber: 'PB-10-DF-4821',
      type: 'Car',
      purchaseDate: '2023-04-15',
      serviceDate: getDateOffset(14, baseDate),
      insuranceExpiry: getDateOffset(10, baseDate),
      pucExpiry: getDateOffset(22, baseDate),
      insuranceDocId: 4,
      rcDocId: 3,
      isSample: true
    }
  ];
}

/**
 * 7. WARRANTIES: 4 product warranties (appliances & electronics with serial numbers).
 */
export function getInitialWarranties(baseDate = new Date()) {
  return [
    {
      id: 1,
      productName: 'Apple MacBook Pro 14" M3',
      category: 'Electronics',
      purchaseDate: getDateOffset(-300, baseDate),
      warrantyExpiry: getDateOffset(65, baseDate),
      seller: 'Imagine Apple Reseller, MBD Mall, Ludhiana',
      serialNumber: 'C02G41ABMD6M',
      notes: '1-year Apple limited warranty coverage for primary work laptop',
      vehicleId: null,
      documentId: null,
      isSample: true
    },
    {
      id: 2,
      productName: 'Samsung 43" Crystal 4K UHD TV',
      category: 'Electronics',
      purchaseDate: getDateOffset(-180, baseDate),
      warrantyExpiry: getDateOffset(185, baseDate),
      seller: 'Reliance Digital, Wave Mall, Ludhiana',
      serialNumber: 'SAM-UHD-43-9821',
      notes: 'Comprehensive 1-year panel and parts manufacturer warranty',
      vehicleId: null,
      documentId: null,
      isSample: true
    },
    {
      id: 3,
      productName: 'Daikin 1.5 Ton 5-Star Inverter AC',
      category: 'Appliances',
      purchaseDate: getDateOffset(-400, baseDate),
      warrantyExpiry: getDateOffset(330, baseDate),
      seller: 'Croma Electronics, Ferozepur Road, Ludhiana',
      serialNumber: 'DKN-FTKF50-8472',
      notes: '5-year comprehensive warranty on inverter compressor',
      vehicleId: null,
      documentId: null,
      isSample: true
    },
    {
      id: 4,
      productName: 'Sony WH-1000XM5 Wireless Headphones',
      category: 'Electronics',
      purchaseDate: getDateOffset(-250, baseDate),
      warrantyExpiry: getDateOffset(115, baseDate),
      seller: 'Sony Center, Model Town, Ludhiana',
      serialNumber: 'SNY-XM5-10492',
      notes: '1-year domestic warranty against driver defects and electronics failure',
      vehicleId: null,
      documentId: null,
      isSample: true
    }
  ];
}

/**
 * 8. DOCUMENTS: 6 documents (DL, Passport, RC, Motor Insurance, Health Insurance, Lease Agreement).
 */
export function getInitialDocuments(baseDate = new Date()) {
  return [
    {
      id: 1,
      name: 'Driving Licence',
      type: 'Identity',
      documentNumber: 'PB-10-2020-0045892',
      holderName: 'Aarav Verma',
      issueDate: '2020-03-12',
      expiryDate: getDateOffset(240, baseDate),
      vehicleId: null,
      notes: 'Punjab Transport Department smart card driving licence for LMV & MCWG',
      isSample: true
    },
    {
      id: 2,
      name: 'Passport',
      type: 'Travel',
      documentNumber: 'T8492015',
      holderName: 'Aarav Verma',
      issueDate: '2021-08-10',
      expiryDate: getDateOffset(1100, baseDate),
      vehicleId: null,
      notes: '36-page regular Indian passport issued by RPO Chandigarh',
      isSample: true
    },
    {
      id: 3,
      name: 'Hyundai i20 Registration Certificate (RC)',
      type: 'Vehicle',
      documentNumber: 'RC-PB10-DF-4821',
      holderName: 'Aarav Verma',
      vehicleDetails: 'Hyundai i20 Asta (PB-10-DF-4821)',
      issueDate: '2023-04-15',
      expiryDate: getDateOffset(3000, baseDate),
      vehicleId: 1,
      notes: 'Official Ludhiana RTO smart card vehicle registration certificate',
      isSample: true
    },
    {
      id: 4,
      name: 'ICICI Lombard Motor Comprehensive Insurance',
      type: 'Vehicle',
      documentNumber: 'ICICI-LOMB-MOT-98314',
      holderName: 'Aarav Verma',
      vehicleDetails: 'Hyundai i20 Asta (PB-10-DF-4821)',
      issueDate: getDateOffset(-355, baseDate),
      expiryDate: getDateOffset(10, baseDate),
      vehicleId: 1,
      notes: 'Zero-depreciation motor insurance policy with roadside assistance and engine protect',
      isSample: true
    },
    {
      id: 5,
      name: 'HDFC ERGO Optima Secure Health Insurance',
      type: 'Medical',
      documentNumber: 'HDFC-ERGO-HLT-55102',
      holderName: 'Aarav Verma',
      issueDate: getDateOffset(-290, baseDate),
      expiryDate: getDateOffset(75, baseDate),
      vehicleId: null,
      notes: '₹10 Lakh cashless hospitalization health cover with 2x restore benefit',
      isSample: true
    },
    {
      id: 6,
      name: 'Residential Apartment Lease Agreement',
      type: 'Financial',
      documentNumber: 'AGR-LDH-2025-042',
      holderName: 'Aarav Verma',
      issueDate: getDateOffset(-305, baseDate),
      expiryDate: getDateOffset(60, baseDate),
      vehicleId: null,
      notes: '11-month registered lease agreement for 2BHK flat, Model Town, Ludhiana',
      isSample: true
    }
  ];
}

/**
 * Explicit demo data reset function:
 * Safely replaces demo data in localStorage without wiping unrelated preferences or Calendarific cache.
 */
export function resetDemoData(baseDate = new Date()) {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }

  const tasks = getInitialTasks(baseDate);
  const bills = getInitialBills(baseDate);
  const subscriptions = getInitialSubscriptions(baseDate);
  const vehicles = getInitialVehicles(baseDate);
  const documents = getInitialDocuments(baseDate);
  const warranties = getInitialWarranties(baseDate);
  const appointments = getInitialAppointments(baseDate);
  const reminders = getInitialReminders(baseDate);

  try {
    window.localStorage.setItem('tasks', JSON.stringify(tasks));
    window.localStorage.setItem('lifeadmin_bills', JSON.stringify(bills));
    window.localStorage.setItem('lifeadmin_subscriptions', JSON.stringify(subscriptions));
    window.localStorage.setItem('lifeadmin_vehicles', JSON.stringify(vehicles));
    window.localStorage.setItem('lifeadmin_documents', JSON.stringify(documents));
    window.localStorage.setItem('lifeadmin_warranties', JSON.stringify(warranties));
    window.localStorage.setItem('lifeadmin_appointments', JSON.stringify(appointments));
    window.localStorage.setItem('lifeadmin_reminders', JSON.stringify(reminders));
    window.localStorage.setItem('categories', JSON.stringify(DEFAULT_DEMO_CATEGORIES));
    window.localStorage.setItem('lifepilot_demo_version', CURRENT_DEMO_VERSION);

    // Seed demo user session if no user is currently logged in
    const existingUser = window.localStorage.getItem('lifepilot_current_user');
    if (!existingUser) {
      window.localStorage.setItem('lifepilot_current_user', JSON.stringify(getDemoUser()));
    }

    // Ensure demo user exists in registered users table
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

    // Broadcast reset event for reactive UI update
    window.dispatchEvent(new Event('storage'));
    window.dispatchEvent(new CustomEvent('lifepilot_data_reset', { detail: { version: CURRENT_DEMO_VERSION } }));
  } catch (err) {
    console.error('[sampleData] Failed to reset demo data:', err);
  }
}

/**
 * Ensures that demo data is initialized for the current demo version.
 * Runs once per version; idempotent and safe across page refreshes and React StrictMode.
 */
export function ensureDemoDataInitialized(force = false, baseDate = new Date()) {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }

  try {
    const currentVersion = window.localStorage.getItem('lifepilot_demo_version');
    if (force || currentVersion !== CURRENT_DEMO_VERSION) {
      resetDemoData(baseDate);
    }
  } catch (err) {
    console.warn('[sampleData] Could not check or initialize demo data version:', err);
  }
}
