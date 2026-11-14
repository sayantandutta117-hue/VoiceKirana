const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const compactInrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

/**
 * Safely parse numeric API values (numbers or numeric strings) into a finite JS number.
 * Rejects booleans, arbitrary objects, arrays, NaN, and Infinity.
 */
export function parseSafeNumber(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === 'string') {
    const cleaned = value.replace(/,/g, '').trim();
    if (!cleaned) return null;
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function toSafeNumber(value, fallback = 0) {
  const parsed = parseSafeNumber(value);
  return parsed === null ? fallback : parsed;
}

export function formatINR(value) {
  const num = toSafeNumber(value, 0);
  return inrFormatter.format(num);
}

export function formatINRCompact(value) {
  const num = toSafeNumber(value, 0);
  return compactInrFormatter.format(num);
}

export function formatSafePercentage(value, decimals = 1) {
  const num = parseSafeNumber(value);
  if (num === null) return '0.0%';
  const safeDecimals = Number.isInteger(decimals) && decimals >= 0 && decimals <= 4 ? decimals : 1;
  return `${num.toFixed(safeDecimals)}%`;
}

export function getTodayISO() {
  const now = new Date();
  return toISODate(now);
}

export function toISODate(dateObj) {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getMonthBoundsISO() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return { startDate: toISODate(start), endDate: toISODate(end) };
}

export function getDatePresetBounds(preset) {
  const now = new Date();
  const today = toISODate(now);

  if (preset === 'week') {
    const start = new Date(now);
    const day = start.getDay();
    const diff = day === 0 ? 6 : day - 1; // Monday start
    start.setDate(start.getDate() - diff);
    return { startDate: toISODate(start), endDate: today };
  }
  if (preset === '7d') {
    const start = new Date(now);
    start.setDate(start.getDate() - 6);
    return { startDate: toISODate(start), endDate: today };
  }
  if (preset === '30d') {
    const start = new Date(now);
    start.setDate(start.getDate() - 29);
    return { startDate: toISODate(start), endDate: today };
  }
  if (preset === 'this_month') {
    return getMonthBoundsISO();
  }
  if (preset === 'last_month') {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const end = new Date(now.getFullYear(), now.getMonth(), 0);
    return { startDate: toISODate(start), endDate: toISODate(end) };
  }
  if (preset === 'this_year') {
    const start = new Date(now.getFullYear(), 0, 1);
    return { startDate: toISODate(start), endDate: today };
  }
  return { startDate: '', endDate: '' };
}

export function formatDisplayDate(isoDate, locale = 'en-IN') {
  if (!isoDate || typeof isoDate !== 'string') return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const dateObj = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(dateObj.getTime())) return isoDate;
  try {
    return new Intl.DateTimeFormat(locale, {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(dateObj);
  } catch {
    return isoDate;
  }
}

export function formatFullCurrentDate(locale = 'en-IN') {
  try {
    return new Intl.DateTimeFormat(locale, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date());
  } catch {
    return getTodayISO();
  }
}

export function getTimeOfDayKey(hour = new Date().getHours()) {
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}
