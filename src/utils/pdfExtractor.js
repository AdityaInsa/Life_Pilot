import * as pdfjsLib from 'pdfjs-dist';

if (typeof window !== 'undefined') {
  try {
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.mjs',
      import.meta.url
    ).href;
  } catch (err) {
    console.warn('PDF.js worker initialization notice:', err);
  }
}


export function normalizeDate(str) {
  if (!str) return '';
  str = String(str).trim();

  const isoMatch = str.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (isoMatch) {
    const y = isoMatch[1];
    const m = isoMatch[2].padStart(2, '0');
    const d = isoMatch[3].padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  const dmyMatch = str.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (dmyMatch) {
    const d = dmyMatch[1].padStart(2, '0');
    const m = dmyMatch[2].padStart(2, '0');
    const y = dmyMatch[3];
    return `${y}-${m}-${d}`;
  }

  const monthNames = {
    jan: '01', january: '01',
    feb: '02', february: '02',
    mar: '03', march: '03',
    apr: '04', april: '04',
    may: '05',
    jun: '06', june: '06',
    jul: '07', july: '07',
    aug: '08', august: '08',
    sep: '09', september: '09',
    oct: '10', october: '10',
    nov: '11', november: '11',
    dec: '12', december: '12'
  };

  const textMonthMatch = str.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (textMonthMatch) {
    const d = textMonthMatch[1].padStart(2, '0');
    const mon = textMonthMatch[2].toLowerCase();
    const y = textMonthMatch[3];
    if (monthNames[mon]) {
      return `${y}-${monthNames[mon]}-${d}`;
    }
  }

  const usTextMonthMatch = str.match(/^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})$/);
  if (usTextMonthMatch) {
    const mon = usTextMonthMatch[1].toLowerCase();
    const d = usTextMonthMatch[2].padStart(2, '0');
    const y = usTextMonthMatch[3];
    if (monthNames[mon]) {
      return `${y}-${monthNames[mon]}-${d}`;
    }
  }

  return '';
}


export function findDateAfterKeyword(text, keywords) {
  for (const kw of keywords) {
    const regex = new RegExp(
      `(?:${kw})[\\s:-]+([0-9]{1,4}[\\s/.-]+[A-Za-z0-9]+[\\s/.-]+[0-9]{2,4})`,
      'i'
    );
    const match = text.match(regex);
    if (match && match[1]) {
      const normalized = normalizeDate(match[1]);
      if (normalized) return normalized;
    }
  }
  return '';
}


export async function extractTextFromPdf(file) {
  if (!file) {
    throw new Error('No PDF file provided.');
  }

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  let combinedText = '';

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    const pageText = textContent.items
      .map(item => item.str)
      .filter(str => str && str.trim().length > 0)
      .join(' ');

    combinedText += pageText + '\n';
  }

  const cleanText = combinedText.trim();
  if (!cleanText) {
    throw new Error(
      'Text extraction could not find readable text in this PDF. It appears to be a scanned image or empty document. For this version, please upload a text-based PDF or enter the details manually.'
    );
  }

  return cleanText;
}


export function parseDocumentInfo(rawText) {
  if (!rawText || !rawText.trim()) {
    return {
      name: '',
      type: 'Other',
      documentNumber: '',
      holderName: '',
      vehicleDetails: '',
      issueDate: '',
      expiryDate: '',
      notes: ''
    };
  }

  const text = rawText.replace(/\r\n/g, '\n');
  const lower = text.toLowerCase();

  let type = 'Other';
  let name = '';

  if (lower.includes('motor insurance') || lower.includes('vehicle insurance') || lower.includes('car insurance') || lower.includes('two wheeler insurance')) {
    type = 'Insurance';
    name = 'Vehicle Insurance';
  } else if (lower.includes('health insurance') || lower.includes('mediclaim')) {
    type = 'Insurance';
    name = 'Health Insurance Policy';
  } else if (lower.includes('insurance policy') || lower.includes('policy schedule') || lower.includes('insurance')) {
    type = 'Insurance';
    name = 'Insurance Policy';
  } else if (lower.includes('driving licence') || lower.includes('driving license') || lower.includes('driver license')) {
    type = 'Identity';
    name = 'Driving Licence';
  } else if (lower.includes('passport')) {
    type = 'Travel';
    name = 'Passport';
  } else if (lower.includes('aadhaar') || lower.includes('aadhar')) {
    type = 'Identity';
    name = 'Aadhaar Card';
  } else if (lower.includes('pan card') || lower.includes('income tax department')) {
    type = 'Identity';
    name = 'PAN Card';
  } else if (lower.includes('puc certificate') || lower.includes('pollution under control')) {
    type = 'Other';
    name = 'PUC Certificate';
  } else if (lower.includes('warranty') || lower.includes('guarantee')) {
    type = 'Other';
    name = 'Warranty Certificate';
  } else if (lower.includes('degree') || lower.includes('marksheet') || lower.includes('university') || lower.includes('diploma') || lower.includes('semester')) {
    type = 'Education';
    name = 'Academic Document';
  }

  let documentNumber = '';
  const docNumRegexes = [
    /(?:Policy\s*(?:No|Number)|Certificate\s*(?:No|Number)|DL\s*(?:No|Number)|Licence\s*(?:No|Number)|Document\s*(?:No|Number)|Passport\s*No|Reg(?:istration)?\s*No)[.:\s]+([A-Z0-9/-]{5,25})/i,
    /(?:No\.|Number)\s*[:]\s*([A-Z0-9/-]{5,25})/i
  ];
  for (const reg of docNumRegexes) {
    const match = text.match(reg);
    if (match && match[1]) {
      documentNumber = match[1].trim();
      break;
    }
  }

  let holderName = '';
  const holderRegexes = [
    /(?:Name of (?:the )?(?:Insured|Policyholder|Holder|Applicant)|Insured Name|Holder Name|Policyholder Name)[.:\s]+([A-Za-z\s.]{2,35}?)(?=\s+(?:Vehicle|Reg|Policy|Address|Make|Model|Date|Mobile|Phone|Email|Father|S\/o|D\/o|W\/o|No\.?|Total|Premium|\n|$))/i,
    /(?:Name of (?:the )?(?:Insured|Policyholder|Holder|Applicant)|Insured Name|Holder Name|Policyholder Name)[.:\s]+([A-Za-z\s.]{2,30})/i,
    /(?:Name)\s*[:]\s*([A-Za-z\s.]{2,25}?)(?=\s+(?:Vehicle|Reg|Policy|Address|Make|Model|Date|Mobile|Phone|Email|No\.?|\n|$))/i,
    /(?:Mr\.|Mrs\.|Ms\.)\s+([A-Za-z\s]{2,25})/i
  ];
  for (const reg of holderRegexes) {
    const match = text.match(reg);
    if (match && match[1]) {
      const candidate = match[1].split('\n')[0].trim();
      if (!/^(of|the|date|address|policy|vehicle|insurance)/i.test(candidate) && candidate.length >= 2) {
        holderName = candidate;
        break;
      }
    }
  }

  let vehicleDetails = '';
  const vehicleRegexes = [
    /(?:Vehicle\s*(?:Regn?|Registration)?\s*(?:No|Number)|Registration\s*Number)[.:\s]+([A-Z0-9\s-]{6,15}?)(?=\s+(?:Make|Model|Engine|Chassis|Date|Policy|Name|\n|$))/i,
    /(?:Vehicle\s*(?:Regn?|Registration)?\s*(?:No|Number)|Registration\s*Number)[.:\s]+([A-Z0-9\s-]{6,15})/i,
    /(?:Make\s*(?:&|\/|and)?\s*Model)[.:\s]+([A-Za-z0-9\s-]{4,25}?)(?=\s+(?:Date|Reg|Policy|Type|Chassis|\n|$))/i,
    /(?:Make\s*(?:&|\/|and)?\s*Model)[.:\s]+([A-Za-z0-9\s-]{4,25})/i
  ];
  for (const reg of vehicleRegexes) {
    const match = text.match(reg);
    if (match && match[1]) {
      const candidate = match[1].split('\n')[0].trim();
      if (candidate.length >= 4) {
        vehicleDetails = candidate;
        break;
      }
    }
  }

  const issueKeywords = [
    'Date of Issue', 'Issue Date', 'Issued On', 'Start Date', 'Period of Insurance From', 'From Date', 'Valid From'
  ];
  const issueDate = findDateAfterKeyword(text, issueKeywords);

  const expiryKeywords = [
    'Date of Expiry', 'Expiry Date', 'Expires On', 'Valid Until', 'Valid Up To', 'Valid Upto', 'Valid Thru', 'Period of Insurance To', 'To Date', 'End Date', 'Due Date'
  ];
  const expiryDate = findDateAfterKeyword(text, expiryKeywords);

  const notesParts = [];
  if (documentNumber) notesParts.push(`Doc No: ${documentNumber}`);
  if (holderName) notesParts.push(`Holder: ${holderName}`);
  if (vehicleDetails) notesParts.push(`Vehicle: ${vehicleDetails}`);
  const notes = notesParts.join(' | ');

  return {
    name: name || 'Uploaded Document',
    type,
    documentNumber,
    holderName,
    vehicleDetails,
    issueDate,
    expiryDate,
    notes
  };
}


export function generateSuggestedTask(docName, docType, expiryDateStr, vehicleDetails = '') {
  if (!expiryDateStr) return null;

  const parts = expiryDateStr.split('-');
  if (parts.length !== 3) return null;

  const expYear = parseInt(parts[0], 10);
  const expMonth = parseInt(parts[1], 10) - 1;
  const expDay = parseInt(parts[2], 10);

  const expDate = new Date(expYear, expMonth, expDay);
  if (isNaN(expDate.getTime())) return null;

  const targetDate = new Date(expYear, expMonth, expDay);
  targetDate.setDate(targetDate.getDate() - 30);

  const y = targetDate.getFullYear();
  const m = String(targetDate.getMonth() + 1).padStart(2, '0');
  const d = String(targetDate.getDate()).padStart(2, '0');
  const suggestedDueDate = `${y}-${m}-${d}`;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const isPast = targetDate < today;

  let title = `Renew ${docName || 'document'}`;
  let category = 'College';

  const lowerName = (docName || '').toLowerCase();
  const lowerType = (docType || '').toLowerCase();

  if (lowerName.includes('insurance') || lowerType.includes('insurance')) {
    if (lowerName.includes('vehicle') || lowerName.includes('car') || lowerName.includes('bike') || vehicleDetails) {
      title = 'Renew vehicle insurance';
      category = 'Vehicles';
    } else {
      title = 'Renew insurance policy';
      category = 'Bills';
    }
  } else if (lowerName.includes('licence') || lowerName.includes('license') || lowerName.includes('driving')) {
    title = 'Renew driving licence';
    category = 'College';
  } else if (lowerName.includes('puc') || lowerName.includes('pollution')) {
    title = 'Renew vehicle PUC certificate';
    category = 'Vehicles';
  } else if (lowerName.includes('warranty') || lowerType.includes('warranty')) {
    title = 'Check or renew warranty';
    category = 'Bills';
  } else if (lowerName.includes('passport')) {
    title = 'Renew passport';
    category = 'College';
  }

  return {
    title,
    category,
    dueDate: suggestedDueDate,
    isPast,
    priority: 'High'
  };
}
