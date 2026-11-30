import type { AnalyticsPeriod, History, TaskSession } from '../types';
import {
  addDays,
  addMonths,
  dayKeyOf,
  daysBetween,
  eachDay,
  formatDayShort,
  startOfMonth,
  startOfWeek,
} from './time';

export type Granularity = 'hour' | 'day' | 'month';

export interface Bucket {
  key: string;
  label: string;
  timeMs: number;
  completed: number;
  /** 'YYYY-MM-DD' for day buckets, 'YYYY-MM' for months, '' for hours. */
  unit: string;
}

export interface TopTask {
  taskId: string;
  title: string;
  timeMs: number;
  share: number;
  sessions: number;
}

export interface JournalDay {
  dayKey: string;
  sessions: TaskSession[];
  timeMs: number;
  completed: number;
}

export interface Stats {
  timeMs: number;
  completed: number;
  /** Days with tracked time (completion clicks alone do not count). */
  activeDays: number;
  /** Days in the whole displayed window, the denominator of "4 из 7". */
  activeDaysTotal: number;
  avgPerTaskMs: number | null;
  buckets: Bucket[];
  granularity: Granularity;
  topTasks: TopTask[];
  journal: JournalDay[];
}

export interface PeriodRange {
  /** Filtering window (elapsed part of the period). */
  from: string;
  to: string;
  /** Chart window (the whole period, including days that are yet to come). */
  bucketFrom: string;
  bucketTo: string;
  granularity: Granularity;
}

/** Inclusive day-key window for a period, plus the chart granularity. */
export function periodRange(
  period: AnalyticsPeriod,
  history: History,
  now: number = Date.now(),
): PeriodRange {
  const today = dayKeyOf(now);

  if (period === 'today') {
    return { from: today, to: today, bucketFrom: today, bucketTo: today, granularity: 'hour' };
  }
  if (period === 'week') {
    // A week chart always shows all seven days: a single column for "Monday"
    // reads as a broken chart, not as "the week has just started".
    const monday = dayKeyOf(startOfWeek(now));
    return {
      from: monday,
      to: today,
      bucketFrom: monday,
      bucketTo: addDays(monday, 6),
      granularity: 'day',
    };
  }
  if (period === 'month') {
    const first = dayKeyOf(startOfMonth(now));
    return {
      from: first,
      to: today,
      bucketFrom: first,
      bucketTo: addDays(addMonths(first, 1), -1),
      granularity: 'day',
    };
  }

  // 'all': start at the first tracked day, fall back to today for empty history.
  let first: string | null = null;
  for (const session of history.sessions) {
    if (!first || session.dayKey < first) first = session.dayKey;
  }
  for (const record of history.completions) {
    if (!first || record.dayKey < first) first = record.dayKey;
  }

  const from = first ?? today;
  // Beyond a month, daily bars stop being readable (day numbers without a
  // month repeat), so switch to monthly buckets.
  const granularity: Granularity = daysBetween(from, today) > 31 ? 'month' : 'day';
  return {
    from,
    to: today,
    bucketFrom: from,
    bucketTo: today,
    granularity,
  };
}

export function isInRange(dayKey: string, range: PeriodRange): boolean {
  return dayKey >= range.from && dayKey <= range.to;
}

function unitOf(dayKey: string, granularity: Granularity): string {
  return granularity === 'month' ? dayKey.slice(0, 7) : dayKey;
}
function buildBuckets(range: PeriodRange, period: AnalyticsPeriod): Bucket[] {
  if (range.granularity === 'hour') {
    return Array.from({ length: 24 }, (_, hour) => ({
      key: `h${hour}`,
      unit: '',
      label: hour % 3 === 0 ? String(hour).padStart(2, '0') : '',
      timeMs: 0,
      completed: 0,
    }));
  }

  if (range.granularity === 'month') {
    const months: Bucket[] = [];
    let cursor = `${range.bucketFrom.slice(0, 7)}-01`;
    const last = `${range.bucketTo.slice(0, 7)}-01`;
    let guard = 0;
    while (cursor <= last && guard < 600) {
      months.push({
        key: cursor.slice(0, 7),
        // Month buckets compare as 'YYYY-MM' so "now" highlighting and the
        // future-day dimming work with plain string comparison.
        unit: cursor.slice(0, 7),
        label: formatDayShort(cursor, 'month'),
        timeMs: 0,
        completed: 0,
      });
      cursor = addMonths(cursor, 1);
      guard += 1;
    }
    return months;
  }

  return eachDay(range.bucketFrom, range.bucketTo).map((dayKey) => ({
    key: dayKey,
    unit: dayKey,
    label: formatDayShort(dayKey, period === 'week' ? 'weekday' : 'day'),
    timeMs: 0,
    completed: 0,
  }));
}

/**
 * Everything the analytics screen shows, derived from the journal.
 *
 * Kept as one pure function so the screen never recomputes period boundaries
 * itself — `useMemo` only has to watch `history` and `period`.
 */
export function computeStats(
  history: History,
  period: AnalyticsPeriod,
  now: number = Date.now(),
): Stats {
  const range = periodRange(period, history, now);
  const buckets = buildBuckets(range, period);
  const bucketIndex = new Map(buckets.map((bucket, index) => [bucket.key, index]));

  const periodSessions: TaskSession[] = [];
  const perTask = new Map<string, { title: string; timeMs: number; sessions: number }>();
  // Days with *time*, not days with activity: a "done" click without a timer
  // paints no bar, so counting it here would contradict the chart above.
  const daysWithTime = new Set<string>();
  let timeMs = 0;

  for (const session of history.sessions) {
    if (!isInRange(session.dayKey, range)) continue;
    periodSessions.push(session);
    timeMs += session.durationMs;
    daysWithTime.add(session.dayKey);

    if (range.granularity === 'hour') {
      const bucket = buckets[new Date(session.startedAt).getHours()];
      if (bucket) bucket.timeMs += session.durationMs;
    } else {
      const index = bucketIndex.get(unitOf(session.dayKey, range.granularity));
      if (index !== undefined) buckets[index].timeMs += session.durationMs;
    }

    const entry = perTask.get(session.taskId);
    if (entry) {
      entry.timeMs += session.durationMs;
      entry.sessions += 1;
    } else {
      perTask.set(session.taskId, {
        title: session.taskTitle,
        timeMs: session.durationMs,
        sessions: 1,
      });
    }
  }

  let completed = 0;
  const completionsByDay = new Map<string, number>();

  for (const record of history.completions) {
    if (!isInRange(record.dayKey, range)) continue;
    completed += 1;
    completionsByDay.set(record.dayKey, (completionsByDay.get(record.dayKey) ?? 0) + 1);

    if (range.granularity === 'hour') {
      if (record.dayKey !== range.from) continue;
      const bucket = buckets[new Date(record.at).getHours()];
      if (bucket) bucket.completed += 1;
    } else {
      const index = bucketIndex.get(unitOf(record.dayKey, range.granularity));
      if (index !== undefined) buckets[index].completed += 1;
    }
  }

  const topTasks: TopTask[] = [...perTask.entries()]
    .map(([taskId, entry]) => ({
      taskId,
      title: entry.title,
      timeMs: entry.timeMs,
      sessions: entry.sessions,
      share: timeMs > 0 ? entry.timeMs / timeMs : 0,
    }))
    .sort((a, b) => b.timeMs - a.timeMs)
    .slice(0, 5);

  // "Дней с работой: 4 из 7" only makes sense in days, so the denominator is
  // always the day count of the chart window, whatever the bucket granularity.
  const totalUnits = Math.max(1, daysBetween(range.bucketFrom, range.bucketTo) + 1);

  return {
    timeMs,
    completed,
    activeDays: daysWithTime.size,
    activeDaysTotal: totalUnits,
    avgPerTaskMs: completed > 0 ? timeMs / completed : null,
    buckets,
    granularity: range.granularity,
    topTasks,
    journal: groupJournal(periodSessions, completionsByDay),
  };
}

/** Journal is newest-day-first, and inside a day chronological. */
function groupJournal(
  sessions: TaskSession[],
  completionsByDay: Map<string, number>,
): JournalDay[] {
  const byDay = new Map<string, TaskSession[]>();

  for (const session of sessions) {
    const list = byDay.get(session.dayKey);
    if (list) list.push(session);
    else byDay.set(session.dayKey, [session]);
  }

  const keys = new Set<string>([...byDay.keys(), ...completionsByDay.keys()]);

  return [...keys]
    .sort((a, b) => (a < b ? 1 : -1))
    .map((dayKey) => {
      const list = (byDay.get(dayKey) ?? []).slice().sort((a, b) => a.startedAt - b.startedAt);
      return {
        dayKey,
        sessions: list,
        timeMs: list.reduce((sum, session) => sum + session.durationMs, 0),
        completed: completionsByDay.get(dayKey) ?? 0,
      };
    });
}

/** Total tracked per task id, for the badge on a task row. */
export function trackedByTask(history: History): Map<string, number> {
  const map = new Map<string, number>();
  for (const session of history.sessions) {
    map.set(session.taskId, (map.get(session.taskId) ?? 0) + session.durationMs);
  }
  return map;
}
