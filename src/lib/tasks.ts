import type { Task } from '../types';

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

    return [
      {
        id: candidate.id,
        title,
        completed: Boolean(candidate.completed),
        createdAt: typeof candidate.createdAt === 'number' ? candidate.createdAt : Date.now(),
      },
    ];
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
