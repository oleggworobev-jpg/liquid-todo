import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Stats } from '../lib/analytics';
import { computeStats, trackedByTask } from '../lib/analytics';
import {
  backfillCompletions,
  createCompletion,
  createSessions,
  EMPTY_HISTORY,
  normalizeHistory,
  sessionFromManual,
} from '../lib/history';
import { readStore, writeStore } from '../lib/storage';
import { dayKeyOf } from '../lib/time';
import type {
  AnalyticsPeriod,
  History,
  ManualTimeInput,
  Task,
  TaskSession,
} from '../types';

export const HISTORY_KEY = 'history';
const ACTIVE_KEY = 'activeSession';

/** A single report larger than this is treated as a stalled tick, not work. */
const MAX_REPORT_MS = 5 * 60_000;
/** How often the in-flight session is mirrored to disk (crash budget). */
const HEARTBEAT_MS = 15_000;

interface ActiveSession {
  taskId: string;
  taskTitle: string;
  /** Wall-clock of the first second of work; survives pauses. */
  startedAt: number;
  /** Active milliseconds accumulated so far. */
  accumulatedMs: number;
  /**
   * Wall-clock of the last report. Salvage anchors the recovered span here,
   * so a session interrupted by a long pause does not get stretched backwards
   * into hours it never actually covered.
   */
  updatedAt?: number;
}

/**
 * Turn a leftover on-disk session into journal entries after a crash.
 *
 * Only the work that was actually reported is kept — never the wall-clock gap
 * between the crash and the next launch, which could be a whole night.
 */
function salvageSession(raw: unknown): TaskSession[] {
  if (typeof raw !== 'object' || raw === null) return [];
  const candidate = raw as Partial<ActiveSession>;
  if (typeof candidate.taskId !== 'string' || typeof candidate.taskTitle !== 'string') return [];
  if (typeof candidate.startedAt !== 'number') return [];

  const accumulatedMs =
    typeof candidate.accumulatedMs === 'number' ? Math.floor(candidate.accumulatedMs) : 0;
  if (accumulatedMs <= 0) return [];

  // Prefer the last report as the end of the span; a session recorded by an
  // older build has no `updatedAt` and falls back to start + work.
  const endedAt =
    typeof candidate.updatedAt === 'number'
      ? Math.max(candidate.updatedAt, candidate.startedAt + accumulatedMs)
      : candidate.startedAt + accumulatedMs;

  return createSessions({
    taskId: candidate.taskId,
    taskTitle: candidate.taskTitle,
    startedAt: endedAt - accumulatedMs,
    durationMs: accumulatedMs,
    source: 'pomodoro',
  });
}

export interface Tracker {
  history: History;
  hydrated: boolean;
  activeTaskId: string | null;
  /** Local day key of "now", refreshed at midnight so screens don't go stale. */
  todayKey: string;
  trackedMs: (taskId: string) => number;
  start: (task: Task) => void;
  addWork: (taskId: string, ms: number) => void;
  stop: (taskId?: string) => void;
  addManualEntry: (input: ManualTimeInput) => void;
  removeSession: (id: string) => void;
  recordCompletion: (task: Task) => void;
  removeCompletion: (taskId: string) => void;
  backfill: (tasks: Task[]) => void;
  stats: (period: AnalyticsPeriod) => Stats;
}

/**
 * Owns the time journal.
 *
 * The pomodoro overlay is the only automatic writer: it calls `start` once per
 * run and `addWork(taskId, deltaMs)` with the time elapsed since its previous
 * report. Because every call is a *delta*, this hook never has to understand
 * phases, pauses or intervals — a 5-minute break simply produces no calls.
 *
 * A running session is kept in a ref (mirrored into state for rendering) and
 * only reaches the journal on `stop`, so the stored history never contains a
 * half-finished span and a crash cannot inflate the numbers.
 */
export function useTracker(): Tracker {
  const [history, setHistory] = useState<History>(EMPTY_HISTORY);
  const [active, setActiveState] = useState<ActiveSession | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const skipNextSave = useRef(true);
  const activeRef = useRef<ActiveSession | null>(null);

  const setActive = useCallback((next: ActiveSession | null) => {
    activeRef.current = next;
    setActiveState(next);
  }, []);

  /* ---------------------------------------------------------------- */
  /* Load                                                             */
  /* ---------------------------------------------------------------- */
  useEffect(() => {
    let cancelled = false;

    (async () => {
      const [saved, crashed] = await Promise.all([
        readStore<unknown>(HISTORY_KEY, null),
        readStore<unknown>(ACTIVE_KEY, null),
      ]);
      if (cancelled) return;

      // `null` means the feature has never run: start clean, the tasks hook
      // backfills completions once it knows about already-finished tasks.
      // Version 0 (not 1) is what makes that backfill run exactly once.
      let restored = saved === null ? { ...EMPTY_HISTORY, version: 0 } : normalizeHistory(saved);

      // A leftover in-flight session means the app died mid-run. Its last
      // heartbeat is real work, so add it to the journal and clear the marker
      // — resuming it would count the downtime as productivity.
      const recovered = salvageSession(crashed);
      if (crashed !== null) {
        // Always clear the marker, even when it held no usable work: leaving it
        // behind would re-run the salvage on every launch.
        void writeStore(ACTIVE_KEY, null);
      }
      if (recovered.length > 0) {
        restored = { ...restored, sessions: [...restored.sessions, ...recovered] };
        void writeStore(HISTORY_KEY, restored);
      }

      setHistory(restored);
      setHydrated(true);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // Persist on every change, but never before hydration (would wipe the disk).
  useEffect(() => {
    if (!hydrated) return;
    if (skipNextSave.current) {
      skipNextSave.current = false;
      return;
    }
    void writeStore(HISTORY_KEY, history);
  }, [history, hydrated]);

  const appendSessions = useCallback((sessions: TaskSession[]) => {
    if (sessions.length === 0) return;
    setHistory((current) => ({ ...current, sessions: [...current.sessions, ...sessions] }));
  }, []);

  /* ---------------------------------------------------------------- */
  /* Pomodoro session lifecycle                                        */
  /* ---------------------------------------------------------------- */
  const toSessions = useCallback((session: ActiveSession | null): TaskSession[] => {
    if (!session || session.accumulatedMs <= 0) return [];
    return createSessions({
      taskId: session.taskId,
      taskTitle: session.taskTitle,
      startedAt: session.startedAt,
      durationMs: session.accumulatedMs,
      source: 'pomodoro',
    });
  }, []);

  const start = useCallback(
    (task: Task) => {
      const current = activeRef.current;
      if (current?.taskId === task.id) return;

      if (current) appendSessions(toSessions(current));

      const now = Date.now();
      const next: ActiveSession = {
        taskId: task.id,
        taskTitle: task.title,
        startedAt: now,
        accumulatedMs: 0,
        updatedAt: now,
      };
      void writeStore(ACTIVE_KEY, next);
      setActive(next);
    },
    [appendSessions, setActive, toSessions],
  );

  const addWork = useCallback(
    (taskId: string, ms: number) => {
      const current = activeRef.current;
      if (!(ms > 0) || !current || current.taskId !== taskId) return;
      setActive({
        ...current,
        accumulatedMs: current.accumulatedMs + Math.min(ms, MAX_REPORT_MS),
        updatedAt: Date.now(),
      });
    },
    [setActive],
  );

  const stop = useCallback(
    (taskId?: string) => {
      const current = activeRef.current;
      // An explicit id makes the call idempotent: a late "close" from a
      // previous overlay must never stop a session started afterwards.
      if (!current || (taskId !== undefined && current.taskId !== taskId)) return;
      void writeStore(ACTIVE_KEY, null);
      appendSessions(toSessions(current));
      setActive(null);
    },
    [appendSessions, setActive, toSessions],
  );

  // Crash budget: mirror the live session to disk so a killed process loses at
  // most one heartbeat instead of the whole pomodoro. Keyed on a stable boolean
  // — depending on `active` would re-arm the timer on every report (every 15s)
  // and it would never fire.
  const isRunning = active !== null;
  useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(() => {
      if (activeRef.current) void writeStore(ACTIVE_KEY, activeRef.current);
    }, HEARTBEAT_MS);
    return () => window.clearInterval(id);
  }, [isRunning]);

  // Closing the window is handled by the on-disk heartbeat: the next launch
  // salvages it. Appending here would race the async write and could duplicate
  // the session on top of that salvage.

  /* ---------------------------------------------------------------- */
  /* Manual entries                                                    */
  /* ---------------------------------------------------------------- */
  const addManualEntry = useCallback((input: ManualTimeInput) => {
    const sessions = sessionFromManual(input);
    if (sessions.length === 0) return;
    setHistory((current) => ({ ...current, sessions: [...current.sessions, ...sessions] }));
  }, []);

  const removeSession = useCallback((id: string) => {
    setHistory((current) => ({
      ...current,
      sessions: current.sessions.filter((session) => session.id !== id),
    }));
  }, []);

  /* ---------------------------------------------------------------- */
  /* Completions                                                       */
  /* ---------------------------------------------------------------- */
  const recordCompletion = useCallback((task: Task) => {
    setHistory((current) => {
      if (current.completions.some((record) => record.taskId === task.id)) return current;
      return {
        ...current,
        completions: [...current.completions, createCompletion(task.id, task.title)],
      };
    });
  }, []);

  const removeCompletion = useCallback((taskId: string) => {
    setHistory((current) => ({
      ...current,
      completions: current.completions.filter((record) => record.taskId !== taskId),
    }));
  }, []);

  const backfill = useCallback((tasks: Task[]) => {
    setHistory((current) => backfillCompletions(current, tasks));
  }, []);

  /* ---------------------------------------------------------------- */
  /* Derived                                                           */
  /* ---------------------------------------------------------------- */
  const totals = useMemo(() => trackedByTask(history), [history]);

  const trackedMs = useCallback(
    (taskId: string) => {
      const stored = totals.get(taskId) ?? 0;
      if (active?.taskId !== taskId) return stored;
      return stored + active.accumulatedMs;
    },
    [totals, active],
  );
  // Cheap "day change" tick: analytics is cached per period, so without this a
  // window left open overnight would keep showing yesterday's "today".
  const [todayKey, setTodayKey] = useState(() => dayKeyOf(Date.now()));
  useEffect(() => {
    const id = window.setInterval(() => {
      const next = dayKeyOf(Date.now());
      setTodayKey((current) => (current === next ? current : next));
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  // The journal as shown in the UI: stored sessions plus the one still running,
  // so the analytics screen reflects a pomodoro before it is committed. Ids are
  // derived from the session identity so React does not remount journal rows on
  // every heartbeat.
  const liveHistory = useMemo<History>(() => {
    if (!active || active.accumulatedMs <= 0) return history;
    const live = createSessions({
      taskId: active.taskId,
      taskTitle: active.taskTitle,
      startedAt: active.startedAt,
      durationMs: active.accumulatedMs,
      source: 'pomodoro',
    });
    if (live.length === 0) return history;
    return {
      ...history,
      sessions: [
        ...history.sessions,
        ...live.map((session, index) => ({
          ...session,
          id: `live:${active.taskId}:${active.startedAt}:${index}`,
        })),
      ],
    };
  }, [history, active]);

  const stats = useMemo(() => {
    const cache = new Map<AnalyticsPeriod, Stats>();
    return (period: AnalyticsPeriod) => {
      const cached = cache.get(period);
      if (cached) return cached;
      const next = computeStats(liveHistory, period);
      cache.set(period, next);
      return next;
    };
    // `todayKey` only exists to invalidate the closure at midnight.
  }, [liveHistory, todayKey]);

  return {
    history,
    hydrated,
    activeTaskId: active?.taskId ?? null,
    todayKey,
    trackedMs,
    start,
    addWork,
    stop,
    addManualEntry,
    removeSession,
    recordCompletion,
    removeCompletion,
    backfill,
    stats,
  };
}
