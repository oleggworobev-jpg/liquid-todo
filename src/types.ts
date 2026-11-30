export interface Subtask {
  id: string;
  text: string;
  completed: boolean;
}

export interface Task {
  id: string;
  title: string;
  completed: boolean;
  createdAt: number;
  /** Timestamp of the last "mark as done", null while the task is open. */
  completedAt: number | null;
  subtasks: Subtask[];
}

export type TaskFilter = 'all' | 'active' | 'completed';

export type ThemePreference = 'system' | 'light' | 'dark';

export type ResolvedTheme = 'light' | 'dark';

/* ------------------------------------------------------------------ */
/* Time tracking                                                        */
/* ------------------------------------------------------------------ */

/** How a session ended up in the journal. */
export type SessionSource = 'pomodoro' | 'manual';

/**
 * One contiguous piece of tracked time. A single pomodoro session becomes one
 * record per local day it touches, so per-day analytics stay exact without
 * re-deriving dates at read time.
 */
export interface TaskSession {
  id: string;
  taskId: string;
  /** Snapshot: history survives renames and deletions. */
  taskTitle: string;
  /** Local calendar day, 'YYYY-MM-DD'. */
  dayKey: string;
  startedAt: number;
  endedAt: number;
  /** Active milliseconds only — pauses and breaks are never included. */
  durationMs: number;
  source: SessionSource;
}

export interface CompletionRecord {
  id: string;
  taskId: string;
  taskTitle: string;
  at: number;
  dayKey: string;
}

export interface History {
  sessions: TaskSession[];
  completions: CompletionRecord[];
  /**
   * Schema version. 0 means "written before time tracking existed" and the
   * app must backfill completions from the already-finished tasks once.
   */
  version: number;
}

export const HISTORY_VERSION = 1;

export type AnalyticsPeriod = 'today' | 'week' | 'month' | 'all';

export type AppView = 'tasks' | 'analytics';

export interface ManualTimeInput {
  taskId: string | null;
  title: string;
  minutes: number;
  /** Local calendar day, 'YYYY-MM-DD'. */
  dayKey: string;
}
