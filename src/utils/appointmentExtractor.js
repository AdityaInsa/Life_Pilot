
import { normalizeDate } from './pdfExtractor.js';

export const APPOINTMENT_CATEGORIES = [
  'Medical',
  'Vehicle Service',
  'Work / Interview',
  'Education / College',
  'Home Services / Maintenance',
  'Personal',
  'Other'
];

export const CATEGORY_ICONS = {
  'Medical': '🩺',
  'Vehicle Service': '🚗',
  'Work / Interview': '💼',
  'Education / College': '🎓',
  'Home Services / Maintenance': '🛠️',
  'Personal': '👤',
  'Other': '📅',
  'Doctor': '🩺',
  'Dentist': '🩺',
  'Service Center': '🚗',
  'College': '🎓',
  'Bank': '💼'
};

export const CATEGORY_COLORS = {
  'Medical': { bg: 'rgba(239, 68, 68, 0.12)', text: '#ef4444', border: 'rgba(239, 68, 68, 0.25)' },
  'Vehicle Service': { bg: 'rgba(245, 158, 11, 0.12)', text: '#f59e0b', border: 'rgba(245, 158, 11, 0.25)' },
  'Work / Interview': { bg: 'rgba(59, 130, 246, 0.12)', text: '#3b82f6', border: 'rgba(59, 130, 246, 0.25)' },
  'Education / College': { bg: 'rgba(139, 92, 246, 0.12)', text: '#8b5cf6', border: 'rgba(139, 92, 246, 0.25)' },
  'Home Services / Maintenance': { bg: 'rgba(16, 185, 129, 0.12)', text: '#10b981', border: 'rgba(16, 185, 129, 0.25)' },
  'Personal': { bg: 'rgba(236, 72, 153, 0.12)', text: '#ec4899', border: 'rgba(236, 72, 153, 0.25)' },
  'Other': { bg: 'rgba(107, 114, 128, 0.12)', text: '#6b7280', border: 'rgba(107, 114, 128, 0.25)' }
};


export function normalizeCategoryName(cat) {
  if (!cat) return 'Other';
  const c = String(cat).trim().toLowerCase();
  if (c.includes('doctor') || c.includes('dentist') || c.includes('medic') || c.includes('health') || c.includes('clinic')) {
    return 'Medical';
  }
  if (c.includes('vehicle') || c.includes('car') || c.includes('bike') || c.includes('service center')) {
    return 'Vehicle Service';
  }
  if (c.includes('interview') || c.includes('work') || c.includes('job') || c.includes('bank')) {
    return 'Work / Interview';
  }
  if (c.includes('college') || c.includes('education') || c.includes('university') || c.includes('school')) {
    return 'Education / College';
  }
  if (c.includes('home') || c.includes('appliance') || c.includes('maintenance') || c.includes('repair')) {
    return 'Home Services / Maintenance';
  }
  if (c.includes('personal')) {
    return 'Personal';
  }
  if (APPOINTMENT_CATEGORIES.includes(cat)) {
    return cat;
  }
  return 'Other';
}


export function formatDateIso(dateObj) {
  if (!dateObj || isNaN(dateObj.getTime())) return '';
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}


const WORD_TO_NUMBER = {
  one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fourteen: 14, fifteen: 15,
  twenty: 20, thirty: 30
};


export function calculateFollowUpDate(visitDateStr, instruction) {
  if (!visitDateStr || !instruction || typeof instruction !== 'string') {
    return null;
  }

  const visitDate = new Date(visitDateStr);
  if (isNaN(visitDate.getTime())) {
    return null;
  }

  const clean = instruction.trim().toLowerCase();

  const daysMatch = clean.match(/(?:after|in|within|for)?\s*(\d+)\s*days?/i);
  if (daysMatch) {
    const days = parseInt(daysMatch[1], 10);
    if (!isNaN(days) && days > 0 && days <= 365) {
      const target = new Date(visitDate);
      target.setDate(target.getDate() + days);
      return {
        followUpDate: formatDateIso(target),
        daysOffset: days,
        description: `${days} days after visit`
      };
    }
  }

  const wordDaysMatch = clean.match(/(?:after|in|within)?\s*([a-z]+)\s*days?/i);
  if (wordDaysMatch && WORD_TO_NUMBER[wordDaysMatch[1]]) {
    const days = WORD_TO_NUMBER[wordDaysMatch[1]];
    const target = new Date(visitDate);
    target.setDate(target.getDate() + days);
    return {
      followUpDate: formatDateIso(target),
      daysOffset: days,
      description: `${days} days after visit`
    };
  }

  const weeksMatch = clean.match(/(?:after|in|within)?\s*(\d+)\s*weeks?/i);
  if (weeksMatch) {
    const weeks = parseInt(weeksMatch[1], 10);
    if (!isNaN(weeks) && weeks > 0 && weeks <= 52) {
      const days = weeks * 7;
      const target = new Date(visitDate);
      target.setDate(target.getDate() + days);
      return {
        followUpDate: formatDateIso(target),
        daysOffset: days,
        description: `${weeks} week${weeks > 1 ? 's' : ''} (${days} days) after visit`
      };
    }
  }

  const monthsMatch = clean.match(/(?:after|in|within)?\s*(\d+)\s*months?/i);
  if (monthsMatch) {
    const months = parseInt(monthsMatch[1], 10);
    if (!isNaN(months) && months > 0 && months <= 12) {
      const target = new Date(visitDate);
      target.setMonth(target.getMonth() + months);
      const diffMs = target.getTime() - visitDate.getTime();
      const days = Math.round(diffMs / (1000 * 60 * 60 * 24));
      return {
        followUpDate: formatDateIso(target),
        daysOffset: days,
        description: `${months} month${months > 1 ? 's' : ''} after visit`
      };
    }
  }

  const explicitDateMatch = clean.match(/(?:on|by|at)?\s*([0-9]{1,4}[-/. ][A-Za-z0-9]+[-/. ][0-9]{2,4})/);
  if (explicitDateMatch) {
    const parsed = normalizeDate(explicitDateMatch[1]);
    if (parsed) {
      const target = new Date(parsed);
      if (!isNaN(target.getTime())) {
        const diffMs = target.getTime() - visitDate.getTime();
        const days = Math.round(diffMs / (1000 * 60 * 60 * 24));
        return {
          followUpDate: parsed,
          daysOffset: days > 0 ? days : 0,
          description: `Explicit date specified on document`
        };
      }
    }
  }

  return null;
}


export function detectCategoryFromText(text = '') {
  const lower = text.toLowerCase();

  let scores = {
    'Medical': 0,
    'Vehicle Service': 0,
    'Work / Interview': 0,
    'Education / College': 0,
    'Home Services / Maintenance': 0,
    'Personal': 0
  };

  const medicalWords = ['doctor', 'dr.', 'physician', 'clinic', 'hospital', 'prescription', 'patient', 'rx', 'diagnosis', 'treatment', 'consultation', 'dosage', 'tablet', 'syrup', 'opd'];
  medicalWords.forEach(w => { if (lower.includes(w)) scores['Medical'] += 2; });

  const vehicleWords = ['vehicle', 'car', 'bike', 'motor', 'service center', 'workshop', 'honda', 'hyundai', 'maruti', 'toyota', 'odometer', 'engine oil', 'wheel alignment', 'chassis', 'registration', 'puc'];
  vehicleWords.forEach(w => { if (lower.includes(w)) scores['Vehicle Service'] += 2; });

  const workWords = ['interview', 'candidate', 'recruiter', 'job', 'position', 'resume', 'hiring', 'zoom.us', 'meet.google', 'teams.microsoft', 'hr interview', 'technical round', 'ctc'];
  workWords.forEach(w => { if (lower.includes(w)) scores['Work / Interview'] += 2; });

  const collegeWords = ['college', 'university', 'professor', 'prof.', 'semester', 'department', 'viva', 'assignment', 'hall ticket', 'lab 302', 'admit card', 'examination', 'campus'];
  collegeWords.forEach(w => { if (lower.includes(w)) scores['Education / College'] += 2; });

  const homeWords = ['appliance', 'technician', 'urban company', 'repair', 'plumbing', 'electrical', 'carpenter', 'refrigerator', 'washing machine', 'deep clean', 'warranty claim'];
  homeWords.forEach(w => { if (lower.includes(w)) scores['Home Services / Maintenance'] += 2; });

  let highestScore = 0;
  let detectedCategory = 'Personal';

  for (const [cat, score] of Object.entries(scores)) {
    if (score > highestScore) {
      highestScore = score;
      detectedCategory = cat;
    }
  }

  return highestScore >= 2 ? detectedCategory : 'Other';
}


export function extractAppointmentInfo(rawText = '') {
  if (!rawText || !rawText.trim()) {
    return {
      category: 'Other',
      title: '',
      provider: '',
      date: '',
      time: '10:00',
      location: '',
      meetingLink: '',
      referenceNumber: '',
      instructions: '',
      calculatedFollowUpDate: null,
      notes: ''
    };
  }

  const text = rawText.replace(/\r\n/g, '\n');
  const detectedCategory = detectCategoryFromText(text);

  let provider = '';
  if (detectedCategory === 'Medical') {
    const drMatch = text.match(/(?:Doctor|Dr\.?|Physician|Consultant)\s*[:-]?\s*([A-Za-z. ]{2,35})/i) ||
                    text.match(/(?:Dr\.\s+[A-Za-z. ]{2,30})/i);
    if (drMatch) {
      provider = (drMatch[1] || drMatch[0]).trim();
      if (!provider.toLowerCase().startsWith('dr.') && !provider.toLowerCase().startsWith('dr ')) {
        provider = `Dr. ${provider}`;
      }
      provider = provider.replace(/\s*,\s*(?:MD|MBBS|MS|BDS|MDS|FRCS|MRCP|DNB).*$/i, '');
    }
  } else if (detectedCategory === 'Vehicle Service') {
    const srvMatch = text.match(/(?:Workshop|Service Center|Dealership|Dealer)\s*[:-]?\s*([A-Za-z0-9&.,' ]{3,45})/i) ||
                     text.match(/([A-Za-z0-9&.,' ]{2,35}\s+(?:Motors|Automotive|Honda|Hyundai|Maruti|Workshop|Service Center))/i);
    if (srvMatch) {
      provider = (srvMatch[1] || srvMatch[0]).trim();
    }
  } else if (detectedCategory === 'Work / Interview') {
    const intMatch = text.match(/(?:Interviewer|Company|Organization|Employer)\s*[:-]?\s*([A-Za-z0-9&.,' ]{3,40})/i) ||
                     text.match(/(?:at|with)\s+([A-Za-z0-9&.,' ]{2,35}\s+(?:Technologies|Tech|Inc|Corp|Solutions|LLC|Pvt Ltd))/i);
    if (intMatch) {
      provider = (intMatch[1] || intMatch[0]).trim();
    }
  } else if (detectedCategory === 'Education / College') {
    const profMatch = text.match(/(?:Professor|Prof\.?|Faculty|Guide|Examiner)\s*[:-]?\s*([A-Za-z. ]{2,35})/i) ||
                      text.match(/(?:Prof\.\s+[A-Za-z. ]{2,30})/i);
    if (profMatch) {
      provider = (profMatch[1] || profMatch[0]).trim();
      if (!provider.toLowerCase().startsWith('prof')) {
        provider = `Prof. ${provider}`;
      }
    }
  } else if (detectedCategory === 'Home Services / Maintenance') {
    const techMatch = text.match(/(?:Technician|Service Provider|Agency|Vendor)\s*[:-]?\s*([A-Za-z0-9&.,' ]{3,40})/i) ||
                      text.match(/(Urban Company|Samsung Care|LG Care|UrbanClap)/i);
    if (techMatch) {
      provider = (techMatch[1] || techMatch[0]).trim();
    }
  }

  if (!provider) {
    const genericProvider = text.match(/(?:Provider|Specialist|Organizer|Host|Contact Person)\s*[:-]?\s*([A-Za-z0-9&.,' ]{3,40})/i);
    if (genericProvider) provider = genericProvider[1].trim();
  }

  let date = '';
  const dateRegexes = [
    /(?:Appointment Date|Interview Date|Service Date|Visit Date|Date of Visit|Scheduled Date|Date)\s*[:-]?\s*([0-9]{1,4}[-/. ][A-Za-z0-9]+[-/. ][0-9]{2,4})/i,
    /(?:Scheduled for|Dated)\s*[:-]?\s*([0-9]{1,4}[-/. ][A-Za-z0-9]+[-/. ][0-9]{2,4})/i
  ];
  for (const reg of dateRegexes) {
    const match = text.match(reg);
    if (match && match[1]) {
      const parsed = normalizeDate(match[1]);
      if (parsed) {
        date = parsed;
        break;
      }
    }
  }

  let time = '';
  const timeMatch = text.match(/(?:Time|Scheduled at|At)\s*[:-]?\s*([0-1]?[0-9]|2[0-3]):([0-5][0-9])\s*(AM|PM)?/i) ||
                    text.match(/([0-1]?[0-9]|2[0-3]):([0-5][0-9])\s*(AM|PM)/i);
  if (timeMatch) {
    let hours = parseInt(timeMatch[1], 10);
    const minutes = timeMatch[2];
    const ampm = timeMatch[3] ? timeMatch[3].toUpperCase() : '';
    if (ampm === 'PM' && hours < 12) hours += 12;
    if (ampm === 'AM' && hours === 12) hours = 0;
    time = `${String(hours).padStart(2, '0')}:${minutes}`;
  }
  if (!time) {
    time = '10:00';
  }

  let meetingLink = '';
  const urlMatch = text.match(/(https?:\/\/[^\s]+(?:zoom\.us|meet\.google\.com|teams\.microsoft\.com)[^\s]*)/i) ||
                   text.match(/(https?:\/\/[^\s]+)/i);
  if (urlMatch) {
    meetingLink = urlMatch[1];
  }

  let location = '';
  const locRegexes = [
    /(?:Location|Venue|Address|Clinic Address|Workshop Address|Place)\s*[:-]?\s*([A-Za-z0-9&.,'#\- ]{4,60})/i,
    /(?:Room|Lab|Floor|Block|Hall)\s*[:-]?\s*([A-Za-z0-9&.,'#\- ]{3,40})/i
  ];
  for (const reg of locRegexes) {
    const match = text.match(reg);
    if (match && match[1]) {
      location = match[1].trim();
      break;
    }
  }
  if (!location && meetingLink) {
    location = 'Online Video Call';
  }

  let referenceNumber = '';
  const refRegexes = [
    /(?:Booking\s*Ref(?:erence)?|Job\s*Card\s*(?:No|#)?|Ref(?:erence)?\s*(?:No|#)?|Rx\s*(?:No|#)?|Slip\s*(?:No|#)?|Token\s*(?:No|#)?|Order\s*(?:No|#)?)[ \t]*[:-][ \t]*([A-Za-z0-9\-#]{3,25})/i,
    /(?:Booking\s*Ref|Job\s*Card|Slip\s*No|Rx\s*No|Ref\s*No)\s*[:-]\s*([A-Za-z0-9\-#]{3,25})/i
  ];
  for (const reg of refRegexes) {
    const match = text.match(reg);
    if (match && match[1]) {
      referenceNumber = match[1].trim();
      break;
    }
  }

  let followUpDirective = '';
  const followUpMatch = text.match(/(?:Follow[- ]?up|Review|Next visit|Re-visit|Consult again)\s+(?:after|in|within|on|by)?\s*[^.\n]{1,60}/i) ||
                        text.match(/(?:Follow[- ]?up|Review|Next visit)[ \t]*[:-][ \t]*[^.\n]{1,60}/i);
  if (followUpMatch) {
    followUpDirective = followUpMatch[0].trim();
  }

  let instructions = followUpDirective;
  if (!instructions) {
    const instrMatch = text.match(/(?:Instructions?|Notes?|Preparation|Advice)[ \t]*[:-][ \t]*([^.\n]{3,80})/i);
    if (instrMatch && instrMatch[1]) {
      instructions = instrMatch[1].trim();
    }
  }

  let calculatedFollowUpDate = null;
  if (detectedCategory === 'Medical' && followUpDirective && date) {
    calculatedFollowUpDate = calculateFollowUpDate(date, followUpDirective);
  }

  let title;
  if (detectedCategory === 'Medical') {
    title = provider ? `Doctor Consultation: ${provider}` : 'Medical Consultation';
  } else if (detectedCategory === 'Vehicle Service') {
    title = provider ? `Vehicle Service: ${provider}` : 'Routine Vehicle Maintenance';
  } else if (detectedCategory === 'Work / Interview') {
    title = provider ? `Interview with ${provider}` : 'Professional Interview';
  } else if (detectedCategory === 'Education / College') {
    title = provider ? `Academic Review: ${provider}` : 'College Project Evaluation';
  } else if (detectedCategory === 'Home Services / Maintenance') {
    title = provider ? `Home Service: ${provider}` : 'Appliance Maintenance Service';
  } else {
    title = provider ? `Appointment with ${provider}` : 'Scheduled Appointment';
  }

  return {
    category: detectedCategory,
    title,
    provider,
    date,
    time,
    location,
    meetingLink,
    referenceNumber,
    instructions,
    calculatedFollowUpDate,
    notes: instructions ? `Instructions: ${instructions}` : ''
  };
}


export function getCategoryDemoData(category = 'Medical', fileName = 'document.pdf') {
  const today = new Date();
  const todayIso = formatDateIso(today);

  switch (category) {
    case 'Medical': {
      const followUpDate = new Date(today);
      followUpDate.setDate(followUpDate.getDate() + 15);
      const followUpIso = formatDateIso(followUpDate);
      return {
        category: 'Medical',
        title: 'Doctor Follow-up: Dr. Sarah Jenkins',
        provider: 'Dr. Sarah Jenkins',
        date: todayIso,
        time: '10:30',
        location: 'City Care Medical Center, Consultation Room 4',
        meetingLink: '',
        referenceNumber: 'SLIP-MED-2026-91',
        instructions: 'Follow up after 15 days for review',
        calculatedFollowUpDate: {
          followUpDate: followUpIso,
          daysOffset: 15,
          description: '15 days after visit (sample template)'
        },
        notes: `Consultation review. Attached slip: ${fileName}. Routine checkup after medication.`
      };
    }

    case 'Vehicle Service': {
      const srvDate = new Date(today);
      srvDate.setDate(srvDate.getDate() + 4);
      const srvIso = formatDateIso(srvDate);
      return {
        category: 'Vehicle Service',
        title: 'Vehicle Periodic Maintenance: Honda City',
        provider: 'Authorized Honda Workshop',
        date: srvIso,
        time: '09:30',
        location: 'Sector 18 Auto Complex, Industrial Area',
        meetingLink: '',
        referenceNumber: 'SVC-HONDA-8821',
        instructions: 'Carry Vehicle Registration (RC), Insurance Policy, and PUC copy',
        calculatedFollowUpDate: null,
        notes: `Periodic 10,000km maintenance service. Document: ${fileName}. Wheel alignment & oil replacement.`
      };
    }

    case 'Work / Interview': {
      const intDate = new Date(today);
      intDate.setDate(intDate.getDate() + 3);
      const intIso = formatDateIso(intDate);
      return {
        category: 'Work / Interview',
        title: 'Senior Frontend Engineer Interview: Acme Corp',
        provider: 'Acme Technologies (HR & Tech Lead)',
        date: intIso,
        time: '15:00',
        location: 'Online Video Call',
        meetingLink: 'https://meet.google.com/abc-defg-hij',
        referenceNumber: 'INT-ACM-4402',
        instructions: 'Prepare résumé, system design portfolio, and review core React concepts',
        calculatedFollowUpDate: null,
        notes: `Round 2 Technical Interview. Confirmation invite: ${fileName}. Link: https://meet.google.com/abc-defg-hij.`
      };
    }

    case 'Education / College': {
      const vivaDate = new Date(today);
      vivaDate.setDate(vivaDate.getDate() + 2);
      const vivaIso = formatDateIso(vivaDate);
      return {
        category: 'Education / College',
        title: 'Final Semester Capstone Project Viva',
        provider: 'Prof. K. Sharma (CS Dept)',
        date: vivaIso,
        time: '14:30',
        location: 'Lab 302, Computer Science Block',
        meetingLink: '',
        referenceNumber: 'VIVA-CS-2026',
        instructions: 'Bring project documentation report, slide presentation, and student ID card',
        calculatedFollowUpDate: null,
        notes: `Capstone Viva Evaluation. Notice: ${fileName}. Demonstrate working React + Vite application.`
      };
    }

    case 'Home Services / Maintenance': {
      const svcDate = new Date(today);
      svcDate.setDate(svcDate.getDate() + 5);
      const svcIso = formatDateIso(svcDate);
      return {
        category: 'Home Services / Maintenance',
        title: 'Appliance Maintenance: Samsung Refrigerator',
        provider: 'Urban Company Authorized Technician',
        date: svcIso,
        time: '11:00',
        location: 'Residential Address (Home)',
        meetingLink: '',
        referenceNumber: 'UC-REP-9102',
        instructions: 'Keep appliance purchase invoice and warranty card ready for inspection',
        calculatedFollowUpDate: null,
        notes: `Routine compressor inspection & coil cleaning. Attached booking slip: ${fileName}.`
      };
    }

    case 'Other': {
      const apptDate = new Date(today);
      apptDate.setDate(apptDate.getDate() + 7);
      const apptIso = formatDateIso(apptDate);
      return {
        category: 'Other',
        title: 'General Consultation: Advisory Services',
        provider: 'City Advisory Services',
        date: apptIso,
        time: '16:00',
        location: 'Main Branch, Office Suite 204',
        meetingLink: '',
        referenceNumber: 'ADV-GEN-5510',
        instructions: 'Bring valid government ID and relevant records',
        calculatedFollowUpDate: null,
        notes: `General appointment. Attached document: ${fileName}.`
      };
    }

    case 'Personal':
    default: {
      const apptDate = new Date(today);
      apptDate.setDate(apptDate.getDate() + 7);
      const apptIso = formatDateIso(apptDate);
      return {
        category: 'Personal',
        title: 'Personal Consultation & Advisory',
        provider: 'City Advisory Services',
        date: apptIso,
        time: '16:00',
        location: 'Main Branch, Office Suite 204',
        meetingLink: '',
        referenceNumber: 'ADV-PER-5510',
        instructions: 'Bring valid government ID and relevant records',
        calculatedFollowUpDate: null,
        notes: `Consultation appointment. Attached document: ${fileName}.`
      };
    }
  }
}
