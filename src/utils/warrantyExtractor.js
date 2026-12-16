
import { normalizeDate } from './pdfExtractor.js';


export const KNOWN_BRANDS = [
  'Apple', 'Samsung', 'Sony', 'Dell', 'HP', 'Lenovo', 'LG', 'Bosch',
  'Whirlpool', 'Philips', 'Honda', 'Toyota', 'Asus', 'Acer', 'OnePlus',
  'Xiaomi', 'Canon', 'Nikon', 'Bose', 'Dyson', 'Panasonic', 'Hitachi',
  'Siemens', 'Logitech', 'Boat', 'JBL', 'Realme', 'Motorola', 'Microsoft',
  'Voltas', 'Havells', 'Godrej', 'Bajaj', 'IFB', 'Carrier', 'Daikin'
];


export function parseDurationString(durationStr) {
  if (!durationStr || typeof durationStr !== 'string') return null;
  const clean = durationStr.trim().toLowerCase();

  const wordNumbers = {
    one: 1, two: 2, three: 3, four: 4, five: 5,
    six: 6, seven: 7, eight: 8, nine: 9, ten: 10
  };

  const digitMatch = clean.match(/(\d+)\s*(year|yr|yrs|years|month|months|mo|mos)/);
  if (digitMatch) {
    const val = parseInt(digitMatch[1], 10);
    const isYear = digitMatch[2].startsWith('y');
    return {
      value: val,
      unit: isYear ? 'years' : 'months',
      text: `${val} ${isYear ? (val === 1 ? 'Year' : 'Years') : (val === 1 ? 'Month' : 'Months')}`
    };
  }

  const wordMatch = clean.match(/(one|two|three|four|five|six|seven|eight|nine|ten)\s*(year|yr|yrs|years|month|months|mo|mos)/);
  if (wordMatch && wordNumbers[wordMatch[1]]) {
    const val = wordNumbers[wordMatch[1]];
    const isYear = wordMatch[2].startsWith('y');
    return {
      value: val,
      unit: isYear ? 'years' : 'months',
      text: `${val} ${isYear ? (val === 1 ? 'Year' : 'Years') : (val === 1 ? 'Month' : 'Months')}`
    };
  }

  return null;
}


export function calculateWarrantyExpiry(startDateStr, duration) {
  if (!startDateStr) return null;

  const parsedDuration = typeof duration === 'string'
    ? parseDurationString(duration)
    : duration;

  if (!parsedDuration || !parsedDuration.value) return null;

  const normalizedStart = normalizeDate(startDateStr) || startDateStr;
  const parts = normalizedStart.split('-');
  if (parts.length !== 3) return null;

  const startYear = parseInt(parts[0], 10);
  const startMonth = parseInt(parts[1], 10) - 1;
  const startDay = parseInt(parts[2], 10);

  if (isNaN(startYear) || isNaN(startMonth) || isNaN(startDay)) return null;

  const calcDate = new Date(startYear, startMonth, startDay);

  if (parsedDuration.unit === 'years') {
    calcDate.setFullYear(calcDate.getFullYear() + parsedDuration.value);
  } else if (parsedDuration.unit === 'months') {
    calcDate.setMonth(calcDate.getMonth() + parsedDuration.value);
  }

  const expYear = calcDate.getFullYear();
  const expMonth = String(calcDate.getMonth() + 1).padStart(2, '0');
  const expDay = String(calcDate.getDate()).padStart(2, '0');
  const calculatedExpiryDate = `${expYear}-${expMonth}-${expDay}`;

  return {
    calculatedExpiryDate,
    explanation: `Calculated as ${parsedDuration.text} from start date (${normalizedStart})`
  };
}


export function extractWarrantyInfo(rawText = '', fileName = '') {
  if (!rawText || !rawText.trim()) {
    return {
      productName: fileName ? fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ') : '',
      brand: '',
      purchaseDate: '',
      warrantyStartDate: '',
      warrantyDuration: '',
      warrantyExpiry: '',
      expirySource: 'none',
      expiryExplanation: '',
      serialNumber: '',
      seller: '',
      notes: '',
      analysisMode: 'pdf-text'
    };
  }

  const text = rawText.replace(/\r\n/g, '\n');
  const lower = text.toLowerCase();

  let brand = '';
  const brandKeywords = [
    /(?:Brand|Manufacturer|Make)\s*[:]\s*([A-Za-z0-9\s&-]{2,30})/i,
    /(?:Manufactured by|Marketed by|Brand Name)\s*[:]\s*([A-Za-z0-9\s&-]{2,30})/i
  ];
  for (const reg of brandKeywords) {
    const match = text.match(reg);
    if (match && match[1]) {
      const candidate = match[1].split('\n')[0].trim();
      if (candidate.length >= 2 && candidate.length <= 30) {
        brand = candidate;
        break;
      }
    }
  }

  if (!brand) {
    for (const b of KNOWN_BRANDS) {
      const brandRegex = new RegExp(`\\b${b}\\b`, 'i');
      if (brandRegex.test(text) || brandRegex.test(fileName)) {
        brand = b;
        break;
      }
    }
  }

  let productName = '';
  const productKeywords = [
    /(?:Product(?:\s*Name)?|Item(?:\s*Description)?|Asset(?:\s*Name)?|Model(?:\s*Name)?|Device(?:\s*Name)?)\s*[:]\s*([^\n\r]{3,60})/i,
    /(?:Description of Goods|Particulars|Product Details)\s*[:]\s*([^\n\r]{3,60})/i
  ];
  for (const reg of productKeywords) {
    const match = text.match(reg);
    if (match && match[1]) {
      const candidate = match[1].split('\n')[0].trim();
      if (candidate.length >= 3 && !/^(name|description|code|date|total|amount)/i.test(candidate)) {
        productName = candidate;
        break;
      }
    }
  }

  if (!productName) {
    if (brand) {
      const brandFollowRegex = new RegExp(`${brand}\\s+([A-Za-z0-9\\s"'-]{3,45})`, 'i');
      const match = text.match(brandFollowRegex);
      if (match && match[0]) {
        productName = match[0].split('\n')[0].trim();
      }
    }
  }

  if (!productName && fileName) {
    productName = fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  }

  let purchaseDate = '';
  const purchaseDateRegexes = [
    /(?:Date of Purchase|Purchase Date|Invoice Date|Bill Date|Order Date|Purchased on)\s*[:-]\s*([0-9]{1,4}[\s/.-]+[A-Za-z0-9]+[\s/.-]+[0-9]{2,4})/i,
    /(?:Date)\s*[:-]\s*([0-9]{1,4}[\s/.-]+[A-Za-z0-9]+[\s/.-]+[0-9]{2,4})/i
  ];
  for (const reg of purchaseDateRegexes) {
    const match = text.match(reg);
    if (match && match[1]) {
      const norm = normalizeDate(match[1]);
      if (norm) {
        purchaseDate = norm;
        break;
      }
    }
  }

  let warrantyDuration = '';
  const durationRegexes = [
    /([0-9]+\s*(?:Year|Yr|Yrs|Years|Month|Months|Mo|Mos))\s*(?:Manufacturer\s*)?(?:Warranty|Guarantee|Coverage|Protection)/i,
    /(?:Warranty|Guarantee|Coverage)(?:\s*(?:Period|Duration|Terms))?\s*[:-]\s*([0-9]+\s*(?:Year|Yr|Yrs|Years|Month|Months|Mo|Mos))/i,
    /(?:Warranty|Guarantee|Coverage)\s*[:-]\s*([^\n\r]{3,30})/i
  ];
  for (const reg of durationRegexes) {
    const match = text.match(reg);
    if (match && match[1]) {
      const parsed = parseDurationString(match[1]);
      if (parsed) {
        warrantyDuration = parsed.text;
        break;
      }
    }
  }

  let warrantyStartDate = '';
  const startRegexes = [
    /(?:Warranty Start(?: Date)?|Valid From|Coverage Start|Starts On)\s*[:-]\s*([0-9]{1,4}[\s/.-]+[A-Za-z0-9]+[\s/.-]+[0-9]{2,4})/i
  ];
  for (const reg of startRegexes) {
    const match = text.match(reg);
    if (match && match[1]) {
      const norm = normalizeDate(match[1]);
      if (norm) {
        warrantyStartDate = norm;
        break;
      }
    }
  }
  if (!warrantyStartDate && purchaseDate) {
    warrantyStartDate = purchaseDate;
  }

  let explicitExpiryDate = '';
  const expiryRegexes = [
    /(?:Warranty Expir(?:y|ation)|Expires On|Valid Until|Valid Thru|Valid Through|Warranty End(?: Date)?|Coverage End)\s*[:-]\s*([0-9]{1,4}[\s/.-]+[A-Za-z0-9]+[\s/.-]+[0-9]{2,4})/i,
    /(?:Expiry Date|End Date)\s*[:-]\s*([0-9]{1,4}[\s/.-]+[A-Za-z0-9]+[\s/.-]+[0-9]{2,4})/i
  ];
  for (const reg of expiryRegexes) {
    const match = text.match(reg);
    if (match && match[1]) {
      const norm = normalizeDate(match[1]);
      if (norm) {
        explicitExpiryDate = norm;
        break;
      }
    }
  }

  let finalExpiryDate = '';
  let expirySource = 'none';
  let expiryExplanation = '';

  if (explicitExpiryDate) {
    finalExpiryDate = explicitExpiryDate;
    expirySource = 'explicit';
    expiryExplanation = 'Extracted directly from document text';
  } else if (warrantyStartDate && warrantyDuration) {
    const calc = calculateWarrantyExpiry(warrantyStartDate, warrantyDuration);
    if (calc) {
      finalExpiryDate = calc.calculatedExpiryDate;
      expirySource = 'calculated';
      expiryExplanation = calc.explanation;
    }
  }

  let serialNumber = '';
  const serialRegexes = [
    /(?:Serial\s*(?:No|Number|#)|S\/N|IMEI|Asset\s*(?:Tag|ID|No)|Product\s*ID)\s*[:-]\s*([A-Z0-9-]{5,30})/i,
    /(?:S\/No|Serial)\s*[:-]\s*([A-Z0-9-]{5,30})/i
  ];
  for (const reg of serialRegexes) {
    const match = text.match(reg);
    if (match && match[1]) {
      const candidate = match[1].trim();
      if (!/^(number|none|date|total)/i.test(candidate)) {
        serialNumber = candidate;
        break;
      }
    }
  }

  let seller = '';
  const sellerRegexes = [
    /(?:Sold by|Seller|Store|Dealer|Retailer|Vendor|Authorized Partner|Merchant)\s*[:-]\s*([A-Za-z0-9\s.,&'-]{3,40})/i
  ];
  for (const reg of sellerRegexes) {
    const match = text.match(reg);
    if (match && match[1]) {
      seller = match[1].split('\n')[0].trim();
      break;
    }
  }

  let notes = '';
  if (lower.includes('applecare+')) {
    notes = 'AppleCare+ extended coverage included';
  } else if (lower.includes('accidental damage')) {
    notes = 'Includes accidental damage protection';
  } else if (lower.includes('comprehensive')) {
    notes = 'Comprehensive parts and labor coverage';
  } else if (warrantyDuration) {
    notes = `${warrantyDuration} manufacturer warranty`;
  }

  return {
    productName: productName.trim(),
    brand: brand.trim(),
    purchaseDate,
    warrantyStartDate,
    warrantyDuration,
    warrantyExpiry: finalExpiryDate,
    expirySource,
    expiryExplanation,
    serialNumber: serialNumber.trim(),
    seller: seller.trim(),
    notes: notes.trim(),
    analysisMode: 'pdf-text'
  };
}


export function getWarrantyDemoPresets() {
  return [
    {
      id: 'preset-apple',
      name: 'MacBook Air M2 Invoice (AppleCare+)',
      productName: 'Apple MacBook Air 13" M2',
      brand: 'Apple',
      purchaseDate: '2025-09-10',
      warrantyStartDate: '2025-09-10',
      warrantyDuration: '3 Years',
      warrantyExpiry: '2028-09-10',
      expirySource: 'calculated',
      expiryExplanation: 'Calculated as 3 Years from purchase date (2025-09-10)',
      serialNumber: 'C02G80UYQ05D',
      seller: 'Apple Store Online',
      notes: 'AppleCare+ comprehensive hardware and accidental damage protection',
      fileName: 'apple_macbook_air_m2_invoice_applecare.pdf',
      fileSize: 148500
    },
    {
      id: 'preset-samsung',
      name: 'Samsung 55" Neo QLED 4K TV Warranty Card',
      productName: 'Samsung 55" Neo QLED 4K Smart TV',
      brand: 'Samsung',
      purchaseDate: '2025-11-20',
      warrantyStartDate: '2025-11-20',
      warrantyDuration: '2 Years',
      warrantyExpiry: '2027-11-20',
      expirySource: 'explicit',
      expiryExplanation: 'Extracted directly from warranty certificate (Valid Until: 2027-11-20)',
      serialNumber: 'SAM-QN55-90B74X',
      seller: 'Reliance Digital',
      notes: 'Standard 1-year comprehensive + 1-year panel warranty coverage',
      fileName: 'samsung_qled_tv_warranty_certificate.pdf',
      fileSize: 132000
    },
    {
      id: 'preset-bosch',
      name: 'Bosch Series 6 Washing Machine Guarantee',
      productName: 'Bosch Series 6 Front Load Washing Machine',
      brand: 'Bosch',
      purchaseDate: '2026-01-15',
      warrantyStartDate: '2026-01-15',
      warrantyDuration: '2 Years',
      warrantyExpiry: '2028-01-15',
      expirySource: 'calculated',
      expiryExplanation: 'Calculated as 2 Years from installation date (2026-01-15)',
      serialNumber: 'WAJ2426MIN-0982',
      seller: 'Croma Electronics',
      notes: '2-year comprehensive appliance warranty with 10-year EcoSilence motor guarantee',
      fileName: 'bosch_washing_machine_extended_guarantee.pdf',
      fileSize: 164000
    },
    {
      id: 'preset-sony',
      name: 'Sony WH-1000XM5 Headphones Receipt',
      productName: 'Sony WH-1000XM5 Wireless Headphones',
      brand: 'Sony',
      purchaseDate: '2025-12-05',
      warrantyStartDate: '2025-12-05',
      warrantyDuration: '1 Year',
      warrantyExpiry: '2026-12-05',
      expirySource: 'calculated',
      expiryExplanation: 'Calculated as 1 Year from purchase date (2025-12-05)',
      serialNumber: 'SN-5089241-XM5',
      seller: 'Sony Center Retail',
      notes: '1-year limited manufacturer warranty against manufacturing defects',
      fileName: 'sony_headphones_purchase_receipt.jpg',
      fileSize: 92000
    }
  ];
}


export function getWarrantyDemoForFile(fileName = 'document.png') {
  const lower = fileName.toLowerCase();
  const presets = getWarrantyDemoPresets();

  let match = presets[0];
  if (lower.includes('samsung') || lower.includes('tv') || lower.includes('screen')) {
    match = presets[1];
  } else if (lower.includes('bosch') || lower.includes('wash') || lower.includes('appliance')) {
    match = presets[2];
  } else if (lower.includes('sony') || lower.includes('headphone') || lower.includes('audio')) {
    match = presets[3];
  } else if (lower.includes('apple') || lower.includes('macbook') || lower.includes('laptop')) {
    match = presets[0];
  }

  return {
    ...match,
    productName: match.productName,
    fileName,
    analysisMode: 'image-demo',
    notes: `${match.notes} (Simulated OCR from scanned document: ${fileName})`
  };
}
