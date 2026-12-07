import { env } from '../config/env.js';
import { AppError } from './AppError.js';

export function validateTimezone(tz) {
  const zone = tz || env.BUSINESS_TIMEZONE || 'Africa/Cairo';
  try {
    Intl.DateTimeFormat('en-US', { timeZone: zone }).format(new Date());
    return zone;
  } catch {
    throw new AppError(`Invalid timezone: ${zone}`, 400, { code: 'INVALID_TIMEZONE' });
  }
}

// Compute the UTC instant corresponding to YYYY-MM-DD 00:00:00.000 in `timeZone`
function getZonedStartOfDayUtc(dateStr, timeZone) {
  const match = String(dateStr).trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) {
    const parsed = new Date(dateStr);
    if (Number.isNaN(parsed.getTime())) {
      throw new AppError(`Invalid date: ${dateStr}`, 400, { code: 'INVALID_DATE' });
    }
    return parsed;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  // Approximate UTC midnight, then compute exact offset for that instant in `timeZone`
  const utcGuess = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(utcGuess);

  const map = Object.fromEntries(parts.map((p) => [p.type, Number(p.value)]));
  const zonedAsUtc = Date.UTC(
    map.year,
    map.month - 1,
    map.day,
    map.hour,
    map.minute,
    map.second
  );
  const offsetMs = zonedAsUtc - utcGuess.getTime();
  return new Date(utcGuess.getTime() - offsetMs);
}

// Returns half-open UTC boundaries [startUtc, endExclusiveUtc) for inclusive YYYY-MM-DD dates in business timezone
export function resolveDateRange({ startDate, endDate, timezone } = {}) {
  const tz = validateTimezone(timezone);

  const now = new Date();
  const todayStr = formatDateInTimezone(now, tz);
  const monthStartStr = `${todayStr.slice(0, 7)}-01`;

  const effectiveStart = startDate || monthStartStr;
  const effectiveEnd = endDate || todayStr;

  const startUtc = getZonedStartOfDayUtc(effectiveStart, tz);

  // Add 1 calendar day to effectiveEnd for exclusive upper bound (avoids midnight overlap/gaps)
  const endStartUtc = getZonedStartOfDayUtc(effectiveEnd, tz);
  if (startUtc > endStartUtc) {
    throw new AppError('Start date cannot be after end date', 400, {
      code: 'INVALID_DATE_RANGE',
    });
  }

  const endExclusiveUtc = new Date(endStartUtc.getTime() + 24 * 60 * 60 * 1000);

  return {
    timezone: tz,
    startDate: effectiveStart,
    endDate: effectiveEnd,
    startUtc,
    endExclusiveUtc,
  };
}

export function formatDateInTimezone(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(date));
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

export function escapeCsvCell(value) {
  if (value === null || value === undefined) return '';
  let str = String(value);
  // Prevent CSV formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsv(headers, rows) {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  // Prepend UTF-8 BOM for proper Arabic rendering in Excel
  return `\uFEFF${[headerLine, ...dataLines].join('\r\n')}`;
}
