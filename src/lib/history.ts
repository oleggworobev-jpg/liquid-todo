import type {
  CompletionRecord,
  History,
  ManualTimeInput,
  SessionSource,
  TaskSession,
} from '../types';
import { HISTORY_VERSION } from '../types';
import { createId } from './tasks';
import { addDays, dayKeyOf, dayKeyToMs } from './time';

export const EMPTY_HISTORY: History = { sessions: [], completions: [], version: HISTORY_VERSION };

/**
 * Split a tracked span at every local midnight it crosses.
 *
 * A pomodoro started at 23:40 and finished at 00:15 must count 20 minutes
 * today and 15 minutes into the next day, otherwise "Сегодня" lies. Each part
 * keeps the parent's identity fields but gets its own `dayKey` and a fresh id.
 */
export function splitByDay(session: TaskSession): TaskSession[] {
  const startKey = dayKeyOf(session.startedAt);
  const endKey = dayKeyOf(session.startedAt + session.durationMs);
  if (startKey === endKey) return [session];

  const parts: TaskSession[] = [];
  let cursor = session.startedAt;
  const end = session.startedAt + session.durationMs;

  while (cursor < end) {
    const key = dayKeyOf(cursor);
    const nextMidnight = dayKeyToMs(addDays(key, 1));
    const stop = Math.min(nextMidnight, end);

    parts.push({
      ...session,
      id: parts.length === 0 ? session.id : createId(),
      dayKey: key,
      startedAt: cursor,
      endedAt: stop,
      durationMs: stop - cursor,
    });
    cursor = stop;
  }

  return parts;
}

/** Create a tracked session, already split across local midnights. */
export function createSessions(input: {
  taskId: string;
  taskTitle: string;
  startedAt: number;
  durationMs: number;
  source: SessionSource;
}): TaskSession[] {
  // Rounded to whole milliseconds: tick deltas are fractional and would
  // otherwise leak long float tails into every stored session.
  const durationMs = Math.round(Math.max(0, input.durationMs));
  if (durationMs === 0) return [];

  const startedAt = Math.round(input.startedAt);

  return splitByDay({
    id: createId(),
    taskId: input.taskId,
    taskTitle: input.taskTitle,
    dayKey: dayKeyOf(startedAt),
    startedAt,
    endedAt: startedAt + durationMs,
    durationMs,
    source: input.source,
  });
}

/** Manual entry: a point in time inside the chosen day, so ordering works. */
export function sessionFromManual(input: ManualTimeInput, now = Date.now()): TaskSession[] {
  const minutes = Math.floor(input.minutes);
  if (!Number.isFinite(minutes) || minutes <= 0) return [];
  const title = input.title.trim();
  if (!title) return [];

  const durationMs = minutes * 60_000;
  const dayStart = dayKeyToMs(input.dayKey);
  const isToday = input.dayKey === dayKeyOf(now);
  // Anchor "today" to the current clock so the journal reads naturally; past
  // days sit at their own midnight. Never start before midnight of the chosen
  // day, otherwise a late-evening entry would land in the previous day's bucket.
  const startedAt = isToday ? Math.max(dayStart, now - durationMs) : dayStart;

  // A long entry may cross midnight; splitting keeps every day's total honest.
  return createSessions({
    taskId: input.taskId ?? `manual:${createId()}`,
    taskTitle: title,
    startedAt,
    durationMs,
    source: 'manual',
  });
}

export function createCompletion(taskId: string, taskTitle: string, at = Date.now()): CompletionRecord {
  return {
    id: createId(),
    taskId,
    taskTitle,
    at,
    dayKey: dayKeyOf(at),
  };
}

/* ------------------------------------------------------------------ */
/* Persistence                                                          */
/* ------------------------------------------------------------------ */

function normalizeSource(value: unknown): SessionSource {
  return value === 'manual' ? 'manual' : 'pomodoro';
}

function normalizeSession(entry: unknown): TaskSession | null {
  if (typeof entry !== 'object' || entry === null) return null;
  const candidate = entry as Partial<TaskSession>;
  if (typeof candidate.taskId !== 'string' || typeof candidate.taskTitle !== 'string') {
    return null;
  }
  const durationMs = typeof candidate.durationMs === 'number' ? candidate.durationMs : 0;
  if (!(durationMs > 0)) return null;

  const startedAt =
    typeof candidate.startedAt === 'number'
      ? candidate.startedAt
      : typeof candidate.endedAt === 'number'
        ? candidate.endedAt - durationMs
        : Date.now();

  const dayKey =
    typeof candidate.dayKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(candidate.dayKey)
      ? candidate.dayKey
      : dayKeyOf(startedAt);

  return {
    id: typeof candidate.id === 'string' ? candidate.id : createId(),
    taskId: candidate.taskId,
    taskTitle: candidate.taskTitle,
    dayKey,
    startedAt,
    endedAt: startedAt + durationMs,
    durationMs,
    source: normalizeSource(candidate.source),
  };
}

function normalizeCompletion(entry: unknown): CompletionRecord | null {
  if (typeof entry !== 'object' || entry === null) return null;
  const candidate = entry as Partial<CompletionRecord>;
  if (typeof candidate.taskId !== 'string' || typeof candidate.at !== 'number') return null;

  return {
    id: typeof candidate.id === 'string' ? candidate.id : createId(),
    taskId: candidate.taskId,
    taskTitle: typeof candidate.taskTitle === 'string' ? candidate.taskTitle : '',
    at: candidate.at,
    dayKey:
      typeof candidate.dayKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(candidate.dayKey)
        ? candidate.dayKey
        : dayKeyOf(candidate.at),
  };
}

/** Defensive sanitising of whatever we read back from disk. */
export function normalizeHistory(value: unknown): History {
  if (typeof value !== 'object' || value === null) return EMPTY_HISTORY;
  const candidate = value as Partial<History>;

  const sessions = Array.isArray(candidate.sessions)
    ? candidate.sessions.flatMap((entry) => {
        const session = normalizeSession(entry);
        return session ? [session] : [];
      })
    : [];

  const completions = Array.isArray(candidate.completions)
    ? candidate.completions.flatMap((entry) => {
        const completion = normalizeCompletion(entry);
        return completion ? [completion] : [];
      })
    : [];

  return {
    sessions,
    completions,
    version: typeof candidate.version === 'number' ? candidate.version : 0,
  };
}

/**
 * One-time backfill for installs that predate tracking: every task already
 * finished keeps its "done" tally, but no fake time is invented.
 */
export function backfillCompletions(history: History, tasks: { id: string; completed: boolean; title: string; completedAt: number | null }[]): History {
  if (history.version >= HISTORY_VERSION) return history;

  const known = new Set(history.completions.map((record) => record.taskId));
  const added: CompletionRecord[] = [];

  for (const task of tasks) {
    if (!task.completed || known.has(task.id)) continue;
    const at = task.completedAt ?? Date.now();
    added.push({
      id: createId(),
      taskId: task.id,
      taskTitle: task.title,
      at,
      dayKey: dayKeyOf(at),
    });
  }

  return {
    ...history,
    completions: [...history.completions, ...added],
    version: HISTORY_VERSION,
  };
}