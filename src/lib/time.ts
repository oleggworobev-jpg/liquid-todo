/**
 * Time helpers.
 *
 * Every calendar computation here is local-time on purpose: the user thinks in
 * "yesterday", not in UTC offsets. `dayKey` strings ('YYYY-MM-DD') are the unit
 * of storage and comparison, which makes period filtering a plain string range
 * and keeps daylight-saving shifts out of the maths.
 */

const DAY_MS = 86_400_000;

/** 'sv-SE' formats as 'YYYY-MM-DD', which sorts lexicographically. */
const DAY_FORMATTER = new Intl.DateTimeFormat('sv-SE', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const WEEKDAY_FORMATTER = new Intl.DateTimeFormat('ru-RU', { weekday: 'short' });
/** Month + 2-digit year without the "г." suffix: 'нояб. 26'. */
const MONTH_FORMATTER = new Intl.DateTimeFormat('ru-RU', { month: 'short' });
const YEAR_FORMATTER = new Intl.DateTimeFormat('ru-RU', { year: '2-digit' });
const CLOCK_FORMATTER = new Intl.DateTimeFormat('ru-RU', {
  hour: '2-digit',
  minute: '2-digit',
});
const DATE_FORMATTER = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
});

/** Local calendar day of a timestamp. */
export function dayKeyOf(timestamp: number): string {
  return DAY_FORMATTER.format(new Date(timestamp));
}

/** Local midnight of a 'YYYY-MM-DD' key. */
export function dayKeyToMs(key: string): number {
  const [year, month, day] = String(key ?? '').split('-').map(Number);
  if (!Number.isFinite(year)) return Date.now();
  return new Date(year, (month ?? 1) - 1, day ?? 1).getTime();
}

/** Local midnight of today. */
export function startOfDay(timestamp: number = Date.now()): number {
  return dayKeyToMs(dayKeyOf(timestamp));
}

/** Monday-based week start, as in the Russian calendar. */
export function startOfWeek(timestamp: number = Date.now()): number {
  const base = startOfDay(timestamp);
  const weekday = new Date(base).getDay(); // 0 = Sunday
  const offset = weekday === 0 ? 6 : weekday - 1;
  return dayKeyToMs(addDays(dayKeyOf(base), -offset));
}

export function startOfMonth(timestamp: number = Date.now()): number {
  const date = new Date(timestamp);
  return new Date(date.getFullYear(), date.getMonth(), 1).getTime();
}

/** Day-key arithmetic that survives DST because it re-reads local midnight. */
export function addDays(key: string, amount: number): string {
  const date = new Date(dayKeyToMs(key));
  date.setDate(date.getDate() + amount);
  return dayKeyOf(date.getTime());
}

export function addMonths(key: string, amount: number): string {
  const date = new Date(dayKeyToMs(key));
  date.setMonth(date.getMonth() + amount, 1);
  return dayKeyOf(date.getTime());
}

/** Every day key in [from, to], inclusive. */
export function eachDay(from: string, to: string): string[] {
  const days: string[] = [];
  let cursor = from;
  let guard = 0;
  while (cursor <= to && guard < 4000) {
    days.push(cursor);
    cursor = addDays(cursor, 1);
    guard += 1;
  }
  return days;
}

/** Difference in whole local days. */
export function daysBetween(from: string, to: string): number {
  return Math.round((dayKeyToMs(to) - dayKeyToMs(from)) / DAY_MS);
}

/* ------------------------------------------------------------------ */
/* Formatting                                                           */
/* ------------------------------------------------------------------ */

/** '2 ч 15 мин', '45 мин', '—' for nothing tracked. */
export function formatDuration(ms: number): string {
  const totalMinutes = Math.floor(Math.max(0, ms) / 60_000);
  if (totalMinutes <= 0) return ms > 0 ? '< 1 мин' : '0 мин';

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours === 0) return `${minutes} мин`;
  if (minutes === 0) return `${hours} ч`;
  return `${hours} ч ${minutes} мин`;
}

/** Compact variant for chips: '2ч 15м', '45м'. */
export function formatDurationShort(ms: number): string {
  const totalMinutes = Math.floor(Math.max(0, ms) / 60_000);
  if (totalMinutes <= 0) return ms > 0 ? '<1м' : '0м';

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours === 0) return `${minutes}м`;
  if (minutes === 0) return `${hours}ч`;
  return `${hours}ч ${minutes}м`;
}

/** Axis labels for charts need to stay tiny. */
export function formatDurationAxis(ms: number): string {
  const totalMinutes = Math.floor(ms / 60_000);
  if (totalMinutes < 60) return `${totalMinutes}м`;
  const hours = totalMinutes / 60;
  return hours >= 10 ? `${Math.round(hours)}ч` : `${hours.toFixed(1).replace('.', ',')}ч`;
}

/** '14:05' */
export function formatClock(timestamp: number): string {
  return CLOCK_FORMATTER.format(new Date(timestamp));
}

/** '30 ноября' */
export function formatDate(timestamp: number): string {
  return DATE_FORMATTER.format(new Date(timestamp));
}

/** Chart label for a day key: weekday for a week, day number for a month. */
export function formatDayShort(key: string, style: 'weekday' | 'day' | 'month'): string {
  const date = new Date(dayKeyToMs(key));
  if (style === 'weekday') return WEEKDAY_FORMATTER.format(date).replace('.', '');
  if (style === 'month') {
    // Two formatters instead of one: the combined pattern renders 'нояб. 26 г.',
    // whose two-letter tail is noise on a six-pixel axis.
    const month = MONTH_FORMATTER.format(date).replace('.', '');
    return `${month} ${YEAR_FORMATTER.format(date)}`;
  }
  return String(date.getDate());
}

/** 'Сегодня', 'Вчера', or a full date — used as the journal day heading. */
export function formatDayHeading(key: string, today: string): string {
  if (!key) return '';
  if (key === today) return 'Сегодня';
  if (today && key === addDays(today, -1)) return 'Вчера';
  return formatDate(dayKeyToMs(key));
}
