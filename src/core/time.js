export const STORY_TIME_FORMAT = 'YYYY-MM-DD HH:mm';

const DATE_TIME_RE =
  /^(\d{1,4})\s*[-/年]\s*(\d{1,2})\s*[-/月]\s*(\d{1,2})\s*(?:日\s*)?(?:[T\s]+(\d{1,2})(?:\s*[:：]\s*(\d{1,2})|\s*[时点]\s*(?:(\d{1,2})\s*分?)?)?)?$/;

function pad(num, width) {
  return String(num).padStart(width, '0');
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
    !Number.isInteger(year) || year < 0 ||
    month < 1 || month > 12 ||
    day < 1 || day > 31 ||
    hour < 0 || hour > 23 ||
    minute < 0 || minute > 59
  ) {
    return null;
  }

  const check = new Date(0);
  check.setUTCFullYear(year, month - 1, day);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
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
