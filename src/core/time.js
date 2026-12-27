export const STORY_TIME_FORMAT = 'YYYY-MM-DD HH:mm';
export const BIRTHDAY_FORMAT = 'YYYY-MM-DD';

const DATE_TIME_RE =
  /^(\d{1,4})\s*[-/年]\s*(\d{1,2})\s*[-/月]\s*(\d{1,2})\s*(?:日\s*)?(?:[T\s]+(\d{1,2})(?:\s*[:：]\s*(\d{1,2})|\s*[时点]\s*(?:(\d{1,2})\s*分?)?)?)?$/;

const BIRTHDAY_PREFIX_RE = /^生日\s*[:：]?\s*(?=\d)/;
const BIRTHDAY_FULL_RE = /^(\d{1,4})\s*[-/年]\s*(\d{1,2})\s*[-/月]\s*(\d{1,2})\s*日?$/;
const BIRTHDAY_MONTH_DAY_RE = /^(\d{1,2})\s*[-/月]\s*(\d{1,2})\s*日?$/;

function pad(num, width) {
  return String(num).padStart(width, '0');
}

function isValidCalendarDate(year, month, day) {
  if (!Number.isInteger(year) || year < 0 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const check = new Date(0);
  check.setUTCFullYear(year, month - 1, day);
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
}

export function parseStoryTimeParts(raw) {
  const text = String(raw ?? '').trim();
  if (!text) return null;
  const match = text.match(DATE_TIME_RE);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = match[4] !== undefined ? Number(match[4]) : 0;
  const minuteRaw = match[5] ?? match[6];
  const minute = minuteRaw !== undefined ? Number(minuteRaw) : 0;

  if (
    hour < 0 || hour > 23 ||
    minute < 0 || minute > 59 ||
    !isValidCalendarDate(year, month, day)
  ) {
    return null;
  }

  return { year, month, day, hour, minute };
}

export function normalizeStoryTime(raw) {
  const text = String(raw ?? '').trim();
  if (!text) return '';
  const parts = parseStoryTimeParts(text);
  if (!parts) return text;
  return `${pad(parts.year, 4)}-${pad(parts.month, 2)}-${pad(parts.day, 2)} ${pad(parts.hour, 2)}:${pad(parts.minute, 2)}`;
}

export function parseBirthdayParts(raw) {
  const text = String(raw ?? '').trim().replace(BIRTHDAY_PREFIX_RE, '');
  if (!text) return null;

  const fullMatch = text.match(BIRTHDAY_FULL_RE);
  if (fullMatch) {
    const year = Number(fullMatch[1]);
    const month = Number(fullMatch[2]);
    const day = Number(fullMatch[3]);
    if (!isValidCalendarDate(year, month, day)) return null;
    return { kind: 'full', year, month, day };
  }

  const mdMatch = text.match(BIRTHDAY_MONTH_DAY_RE);
  if (mdMatch) {
    const month = Number(mdMatch[1]);
    const day = Number(mdMatch[2]);
    // Validate against leap year 2000 so 02-29 is accepted for month-day birthdays.
    if (!isValidCalendarDate(2000, month, day)) return null;
    return { kind: 'monthDay', month, day };
  }

  return null;
}

export function normalizeBirthday(raw) {
  const text = String(raw ?? '').trim();
  if (!text) return '';
  const parts = parseBirthdayParts(text);
  if (!parts) return text;
  if (parts.kind === 'full') {
    return `${pad(parts.year, 4)}-${pad(parts.month, 2)}-${pad(parts.day, 2)}`;
  }
  return `${pad(parts.month, 2)}-${pad(parts.day, 2)}`;
}

export function computeAge(birthday, referenceTime) {
  const birth = parseBirthdayParts(birthday);
  if (!birth || birth.kind !== 'full') return null;
  const ref = parseStoryTimeParts(referenceTime);
  if (!ref) return null;
  let age = ref.year - birth.year;
  if (ref.month < birth.month || (ref.month === birth.month && ref.day < birth.day)) {
    age -= 1;
  }
  return age >= 0 ? age : null;
}
