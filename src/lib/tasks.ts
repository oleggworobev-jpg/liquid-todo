import type { Subtask, Task } from '../types';

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createTask(title: string): Task {
  return {
    id: createId(),
    title: title.trim(),
    completed: false,
    createdAt: Date.now(),
    completedAt: null,
    subtasks: [],
  };
}

export function createSubtask(text: string): Subtask {
  return {
    id: createId(),
    text: text.trim(),
    completed: false,
  };
}

/** Defensive sanitising of whatever we read back from disk. */
export function normalizeTasks(value: unknown): Task[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((entry): Task[] => {
    if (typeof entry !== 'object' || entry === null) return [];
    const candidate = entry as Partial<Task>;
    if (typeof candidate.id !== 'string' || typeof candidate.title !== 'string') return [];

    const title = candidate.title.trim();
    if (!title) return [];

    const createdAt = typeof candidate.createdAt === 'number' ? candidate.createdAt : Date.now();
    const completed = Boolean(candidate.completed);

    return [
      {
        id: candidate.id,
        title,
        completed,
        createdAt,
        // Tasks finished by older versions have no timestamp; `createdAt` is the
        // closest honest approximation we have for their completion day.
        completedAt:
          typeof candidate.completedAt === 'number'
            ? candidate.completedAt
            : completed
              ? createdAt
              : null,
        subtasks: normalizeSubtasks(candidate.subtasks),
      },
    ];
  });
}

/** Subtasks saved by older versions do not exist; ones with broken shape are dropped. */
function normalizeSubtasks(value: unknown): Subtask[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((entry): Subtask[] => {
    if (typeof entry !== 'object' || entry === null) return [];
    const candidate = entry as Partial<Subtask>;
    if (typeof candidate.id !== 'string' || typeof candidate.text !== 'string') return [];

    const text = candidate.text.trim();
    if (!text) return [];

    return [{ id: candidate.id, text, completed: Boolean(candidate.completed) }];
  });
}

/**
 * Move `activeId` next to `overId` while preserving the relative order of all
 * the tasks that are currently filtered out of view.
 */
export function moveTask(tasks: Task[], activeId: string, overId: string): Task[] {
  if (activeId === overId) return tasks;

  const from = tasks.findIndex((task) => task.id === activeId);
  if (from === -1) return tasks;

  const next = tasks.slice();
  const [moved] = next.splice(from, 1);

  const over = next.findIndex((task) => task.id === overId);
  if (over === -1) return tasks;

  // When dragging downwards the item should land *after* the hovered task,
  // when dragging upwards it should land *before* it.
  const insertAt = from < over + 1 ? over + 1 : over;
  next.splice(insertAt, 0, moved);
  return next;
}

/** "1/3" style progress, or null when there is nothing to count. */
export function subtaskProgress(task: Task): { done: number; total: number } | null {
  if (task.subtasks.length === 0) return null;
  return {
    done: task.subtasks.filter((subtask) => subtask.completed).length,
    total: task.subtasks.length,
  };
}
