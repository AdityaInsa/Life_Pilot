/**
 * festivalService.js â€” Calendarific Public Holiday & Festival Integration for LifeAdmin
 *
 * Integrates with Calendarific API v2 (https://calendarific.com/api-documentation)
 * Features:
 * - Year-specific holiday fetching for India (IN)
 * - Year-keyed caching in localStorage (lifeadmin_calendarific_holidays_${year}) with 30-day TTL
 * - Safe response validation and deduplication
 * - Graceful network, rate-limit (429), and authentication error handling
 * - Zero credentials leakage in error messages or client bundles
 * - Strict year-boundary integrity: never reuses dates from one year in another
 */

export const CALENDARIFIC_CACHE_PREFIX = 'lifeadmin_calendarific_holidays_';
export const CALENDARIFIC_CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
export const CALENDARIFIC_PROXY_ENDPOINT = (import.meta.env.VITE_PROXY_BASE_URL || '') + '/api/calendarific';
export const CALENDARIFIC_ATTRIBUTION_TEXT = 'Powered by Calendarific';

// In-memory cache for ultra-fast tab / month switching within the same session
const inMemoryCache = new Map();

/**
 * Validates Calendarific API response payload according to official specification.
 * Expected shape: { meta: { code: 200 }, response: { holidays: [...] } }
 * @param {any} payload
 * @returns {boolean}
 */
export function isValidCalendarificPayload(payload) {
  if (!payload || typeof payload !== 'object') return false;
  if (!payload.meta || typeof payload.meta !== 'object') return false;
  if (payload.meta.code !== 200) return false;
  if (!payload.response || typeof payload.response !== 'object') return false;
  return Array.isArray(payload.response.holidays);
}

/**
 * Classifies the religion or category based on holiday name, description, and types.
 * @param {string} name
 * @param {string} description
 * @param {Array<string>} types
 * @param {boolean} isNational
 * @returns {string}
 */
export function classifyHolidayReligion(name = '', description = '', types = [], isNational = false) {
  // Do not include generic 'holiday' token in classification text
  const cleanTypes = types.map((t) => t.replace(/holiday/gi, ''));
  const text = `${name} ${description} ${cleanTypes.join(' ')}`.toLowerCase();

  // Explicit national days take priority if isNational is true
  if (isNational || /\b(republic|independence|gandhi)\b/i.test(name)) {
    if (!/\b(diwali|deepavali|holi|dussehra|eid|ramzan|christmas|good friday|guru nanak|buddha|mahavir)\b/i.test(name)) {
      return 'national';
    }
  }

  if (/\b(christmas|good friday|easter|maundy|christian|advent)\b/i.test(text)) {
    return 'christian';
  }
  if (/\b(ramzan|ramadan|eid|muharram|bakrid|milad|islamic|muslim)\b/i.test(text)) {
    return 'islam';
  }
  if (/\b(guru nanak|guru gobind|vaisakhi|baisakhi|sikh|gurpurab|lohri)\b/i.test(text)) {
    return 'sikh';
  }
  if (/\b(mahavir|paryushana|jain)\b/i.test(text)) {
    return 'jain';
  }
  if (/\b(buddha|vesak|buddhist)\b/i.test(text)) {
    return 'buddhist';
  }
  if (/\b(diwali|deepavali|holi|holika|dussehra|dasara|navratri|durga|shiva|shivratri|ganesh|ganesha|krishna|janmashtami|pongal|sankranti|onam|vasant|raksha|rakhi|ugadi|gudi|bihu|kartik|maha shivratri)\b/i.test(text)) {
    return 'hindu';
  }
  if (/\b(republic|independence|gandhi|national)\b/i.test(text)) {
    return 'national';
  }

  return 'cultural';
}

/**
 * Normalizes a raw Calendarific holiday object into LifeAdmin's internal shape.
 * @param {Object} raw
 * @param {number|string} requestedYear
 * @param {number} index
 * @returns {Object|null}
 */
export function normalizeCalendarificHoliday(raw, requestedYear, index = 0) {
  if (!raw || typeof raw !== 'object' || !raw.name) return null;

  // Resolve ISO date string (YYYY-MM-DD)
  let dateStr = null;
  if (typeof raw.date === 'string') {
    dateStr = raw.date.split('T')[0];
  } else if (raw.date?.iso) {
    dateStr = String(raw.date.iso).split('T')[0];
  } else if (raw.date?.datetime) {
    const y = raw.date.datetime.year || requestedYear;
    const m = String(raw.date.datetime.month).padStart(2, '0');
    const d = String(raw.date.datetime.day).padStart(2, '0');
    dateStr = `${y}-${m}-${d}`;
  }

  if (!dateStr || !dateStr.match(/^\d{4}-\d{2}-\d{2}$/)) {
    return null;
  }

  // Ensure date belongs to the requested year (strict boundary check)
  const eventYear = parseInt(dateStr.slice(0, 4), 10);
  if (eventYear !== parseInt(requestedYear, 10)) {
    return null;
  }

  const rawTypes = Array.isArray(raw.type)
    ? raw.type
    : typeof raw.type === 'string'
    ? [raw.type]
    : [raw.primary_type || 'Holiday'];

  // In India, the three official Gazetted National Holidays are Republic Day, Independence Day, and Gandhi Jayanti.
  // Other Gazetted holidays (Holi, Diwali, Eid, Christmas) are religious/cultural festivals.
  const isNational = /\b(republic day|independence day|mahatma gandhi jayanti|gandhi jayanti)\b/i.test(raw.name) ||
    (/\bnational\b/i.test(raw.primary_type || '') && !/hinduism|islam|christianity|sikhism|jainism|buddhism/i.test(rawTypes.join(' ')));

  const isRestricted = rawTypes.some((t) => /restricted/i.test(t)) ||
    /restricted/i.test(raw.primary_type || '');

  const religion = classifyHolidayReligion(raw.name, raw.description || '', rawTypes, isNational);

  return {
    id: `cal-${requestedYear}-${index}-${raw.urlid || raw.name.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
    name: raw.name,
    date: dateStr,
    year: eventYear,
    month: parseInt(dateStr.slice(5, 7), 10),
    day: parseInt(dateStr.slice(8, 10), 10),
    description: raw.description || '',
    types: rawTypes,
    primary_type: raw.primary_type || rawTypes[0] || 'Holiday',
    isNationalHoliday: isNational,
    isRestrictedHoliday: isRestricted,
    religion,
    locations: raw.locations || 'All',
    states: raw.states || 'All',
    country: raw.country?.name || 'India'
  };
}

/**
 * Deduplicates holidays sharing the same normalized name and date.
 * @param {Array} list
 * @returns {Array}
 */
export function deduplicateHolidays(list) {
  if (!Array.isArray(list)) return [];

  const seen = new Set();
  const result = [];

  list.forEach(item => {
    if (!item || !item.name || !item.date) return;
    const norm = `${item.name.toLowerCase().replace(/[^a-z0-9]/g, '')}_${item.date}`;
    if (seen.has(norm)) return;
    seen.add(norm);
    result.push(item);
  });

  return result;
}

/**
 * Reads cached holidays for a specific year from localStorage.
 * @param {number|string} year
 * @param {boolean} allowExpired
 * @returns {{ data: Array, isFresh: boolean, timestamp: number } | null}
 */
export function getCachedHolidays(year, allowExpired = false) {
  if (typeof window === 'undefined' || !window.localStorage) return null;

  const numYear = Number(year);
  if (isNaN(numYear)) return null;

  // Check in-memory cache first
  if (inMemoryCache.has(numYear)) {
    const memEntry = inMemoryCache.get(numYear);
    const age = Date.now() - (memEntry.timestamp || 0);
    const isFresh = age < CALENDARIFIC_CACHE_TTL_MS;
    if (isFresh || allowExpired) {
      return { data: memEntry.data, isFresh, timestamp: memEntry.timestamp };
    }
  }

  try {
    const key = `${CALENDARIFIC_CACHE_PREFIX}${numYear}`;
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;

    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.data)) return null;

    // Strict safety check: cached data MUST match requested year
    if (Number(parsed.year) !== numYear) return null;

    const age = Date.now() - (parsed.timestamp || 0);
    const isFresh = age < CALENDARIFIC_CACHE_TTL_MS;

    if (isFresh || allowExpired) {
      inMemoryCache.set(numYear, { data: parsed.data, timestamp: parsed.timestamp || 0 });
      return {
        data: parsed.data,
        isFresh,
        timestamp: parsed.timestamp || 0
      };
    }
  } catch (err) {
    console.warn('[festivalService] Could not parse cached holidays for year', numYear, err);
  }

  return null;
}

/**
 * Stores verified holidays for a specific year in localStorage and in-memory cache.
 * @param {number|string} year
 * @param {Array} holidays
 */
export function setCachedHolidays(year, holidays) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  const numYear = Number(year);
  if (isNaN(numYear) || !Array.isArray(holidays)) return;

  try {
    const entry = {
      timestamp: Date.now(),
      year: numYear,
      data: holidays
    };
    inMemoryCache.set(numYear, entry);
    window.localStorage.setItem(`${CALENDARIFIC_CACHE_PREFIX}${numYear}`, JSON.stringify(entry));
  } catch (err) {
    console.warn('[festivalService] Failed to cache holidays in localStorage for year', numYear, err);
  }
}

/**
 * Asynchronously fetches Indian holidays and festivals from Calendarific for a given year.
 * - Prioritizes fresh cached data.
 * - Requests via secure development proxy (/api/calendarific?country=IN&year=YYYY).
 * - On network/API failure (rate limits, missing key), falls back to cached data.
 * - Never returns dates from a different year.
 * - Never throws; returns clean status object.
 *
 * @param {number|string} [year=new Date().getFullYear()]
 * @param {Object} [options={}]
 * @param {boolean} [options.forceRefresh=false]
 * @returns {Promise<{ data: Array, source: 'cache'|'api'|'empty', error?: string }>}
 */
export async function fetchFestivals(year = new Date().getFullYear(), { forceRefresh = false } = {}) {
  const targetYear = parseInt(year, 10) || new Date().getFullYear();

  // 1. Check existing cache if forceRefresh is false
  if (!forceRefresh) {
    const cached = getCachedHolidays(targetYear, false);
    if (cached && cached.isFresh && Array.isArray(cached.data)) {
      return {
        data: cached.data,
        source: 'cache'
      };
    }
  }

  // 2. Fetch from secure dev proxy
  try {
    const endpoint = `${CALENDARIFIC_PROXY_ENDPOINT}?country=IN&year=${targetYear}`;
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        Accept: 'application/json'
      }
    });

    const payload = await response.json();

    if (!response.ok || !isValidCalendarificPayload(payload)) {
      const errorType = payload?.meta?.error_type || `HTTP_${response.status}`;
      const errorMsg = payload?.meta?.error_detail || 'Calendarific API request failed.';
      throw new Error(`[${errorType}] ${errorMsg}`);
    }

    const rawHolidays = payload.response.holidays;
    const normalized = rawHolidays
      .map((h, i) => normalizeCalendarificHoliday(h, targetYear, i))
      .filter(Boolean);

    const deduplicated = deduplicateHolidays(normalized);

    // Save to cache for this specific year
    setCachedHolidays(targetYear, deduplicated);

    return {
      data: deduplicated,
      source: 'api'
    };
  } catch (error) {
    // Sanitize error message to ensure no credentials or raw tokens are ever logged
    const safeError = error.message.replace(/api_key=[^&]+/g, 'api_key=REDACTED');
    console.warn(`[festivalService] Could not fetch holidays for ${targetYear}:`, safeError);

    // 3. Fallback to any stale cached data for THIS year
    const staleCache = getCachedHolidays(targetYear, true);
    if (staleCache && Array.isArray(staleCache.data) && staleCache.data.length > 0) {
      return {
        data: staleCache.data,
        source: 'cache',
        error: safeError
      };
    }

    // 4. Return clean empty state if neither API nor cache has data
    return {
      data: [],
      source: 'empty',
      error: safeError
    };
  }
}
