import { parseStoryTimeParts } from './time.js';

const MS_PER_DAY = 86_400_000;
const CN_COUNT = ['', '一', '两', '三', '四', '五', '六', '七', '八', '九', '十', '十一'];

function pad2(num) {
  return String(num).padStart(2, '0');
}

function toUtcDayIndex({ year, month, day }) {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(0, 0, 0, 0);
  return Math.round(date.getTime() / MS_PER_DAY);
}

function computeRoundedMonths(evt, ref) {
  let months = (ref.year - evt.year) * 12 + (ref.month - evt.month);
  let remDays;
  if (ref.day < evt.day) {
    months -= 1;
    const prevAnchor = new Date(0);
    // Clamp month-end overflow (e.g. Jan 31 -> Feb 28) when computing remaining days.
    const daysInPrevMonth = new Date(Date.UTC(ref.year, ref.month - 1, 0)).getUTCDate();
    prevAnchor.setUTCFullYear(ref.year, ref.month - 2, Math.min(evt.day, daysInPrevMonth));
    remDays = toUtcDayIndex(ref) - toUtcDayIndex({
      year: prevAnchor.getUTCFullYear(),
      month: prevAnchor.getUTCMonth() + 1,
      day: prevAnchor.getUTCDate(),
    });
  } else {
    remDays = ref.day - evt.day;
  }
  if (remDays >= 15) {
    months += 1;
  }
  return months;
}

function computeCompletedYears(evt, ref) {
  let years = ref.year - evt.year;
  if (ref.month < evt.month || (ref.month === evt.month && ref.day < evt.day)) {
    years -= 1;
  }
  return Math.max(1, years);
}

function formatYearLabel(years) {
  if (years <= 11) {
    return `${CN_COUNT[years]}年前`;
  }
  return `${years}年前`;
}

export function formatRelativeStoryTime(eventTime, referenceTime) {
  const raw = String(eventTime ?? '').trim();
  if (!raw) return '';

  const evt = parseStoryTimeParts(raw);
  const ref = parseStoryTimeParts(referenceTime);
  if (!evt || !ref) return raw;

  const diffDays = toUtcDayIndex(ref) - toUtcDayIndex(evt);
  if (diffDays < 0) return raw;

  if (diffDays === 0) {
    return `今天 ${pad2(evt.hour)}:${pad2(evt.minute)}`;
  }
  if (diffDays === 1) return '昨天';
  if (diffDays === 2) return '前天';
  if (diffDays <= 5) return '几天前';
  if (diffDays <= 11) return '一周前';
  if (diffDays <= 20) return '半月前';
  if (diffDays < 30) return '一个月前';

  if (diffDays < 365) {
    const months = computeRoundedMonths(evt, ref);
    if (months <= 1) return '一个月前';
    if (months === 6) return '半年前';
    if (months >= 12) return '一年前';
    return `${CN_COUNT[months]}个月前`;
  }

  return formatYearLabel(computeCompletedYears(evt, ref));
}
