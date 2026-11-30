import { useCallback, useEffect, useRef, useState } from 'react';
import { normalizeTasks } from '../lib/tasks';
import { readStore, writeStore } from '../lib/storage';
import type { Task } from '../types';

const TASKS_KEY = 'tasks';

export function useTasks() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const skipNextSave = useRef(true);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const saved = await readStore<unknown>(TASKS_KEY, []);
      if (cancelled) return;
      setTasks(normalizeTasks(saved));
      setHydrated(true);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // Persist on every change, but never before hydration (would wipe the disk state).
  useEffect(() => {
    if (!hydrated) return;
    if (skipNextSave.current) {
      skipNextSave.current = false;
      return;
    }
    void writeStore(TASKS_KEY, tasks);
  }, [tasks, hydrated]);

  const addTask = useCallback((title: string) => {
    const trimmed = title.trim();
    if (!trimmed) return null;

    const task: Task = {
      id:
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`,
      title: trimmed,
      completed: false,
      createdAt: Date.now(),
    };

    setTasks((current) => [task, ...current]);
    return task.id;
  }, []);

  const toggleTask = useCallback((id: string) => {
    setTasks((current) =>
      current.map((task) => (task.id === id ? { ...task, completed: !task.completed } : task)),
    );
  }, []);

  /**
   * Idempotent "mark as done". Unlike `toggleTask` this never un-completes a
   * task, so finishing a focus session cannot accidentally reopen the row.
   */
  const completeTask = useCallback((id: string) => {
    setTasks((current) =>
      current.map((task) => (task.id === id ? { ...task, completed: true } : task)),
    );
  }, []);

  const updateTaskTitle = useCallback((id: string, title: string) => {
    const trimmed = title.trim();
    setTasks((current) =>
      current.flatMap((task) => {
        if (task.id !== id) return [task];
        // Editing to an empty string deletes the task, like most todo apps do.
        if (!trimmed) return [];
        return [{ ...task, title: trimmed }];
      }),
    );
  }, []);

  const removeTask = useCallback((id: string) => {
    setTasks((current) => current.filter((task) => task.id !== id));
  }, []);

  const clearCompleted = useCallback(() => {
    setTasks((current) => current.filter((task) => !task.completed));
  }, []);

  const reorderTasks = useCallback((next: Task[]) => {
    setTasks(next);
  }, []);

  return {
    tasks,
    hydrated,
    addTask,
    toggleTask,
    completeTask,
    updateTaskTitle,
    removeTask,
    clearCompleted,
    reorderTasks,
  };
}
