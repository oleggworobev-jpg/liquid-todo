import { useCallback, useEffect, useRef, useState } from 'react';
import { createSubtask, createTask, normalizeTasks } from '../lib/tasks';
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

    const task = createTask(trimmed);
    setTasks((current) => [task, ...current]);
    return task.id;
  }, []);

  const toggleTask = useCallback((id: string) => {
    setTasks((current) =>
      current.map((task) => {
        if (task.id !== id) return task;
        const completed = !task.completed;
        return { ...task, completed, completedAt: completed ? Date.now() : null };
      }),
    );
  }, []);

  /**
   * Idempotent "mark as done". Unlike `toggleTask` this never un-completes a
   * task, so finishing a focus session cannot accidentally reopen the row.
   */
  const completeTask = useCallback((id: string) => {
    setTasks((current) =>
      current.map((task) =>
        task.id === id && !task.completed
          ? { ...task, completed: true, completedAt: Date.now() }
          : task,
      ),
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

  /* ---------------------------------------------------------------- */
  /* Subtasks                                                          */
  /* ---------------------------------------------------------------- */

  /** Map over a single task without duplicating the filter logic four times. */
  const mapTask = useCallback(
    (id: string, update: (task: Task) => Task) => {
      setTasks((current) => current.map((task) => (task.id === id ? update(task) : task)));
    },
    [],
  );

  const addSubtask = useCallback(
    (taskId: string, text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      mapTask(taskId, (task) => ({ ...task, subtasks: [...task.subtasks, createSubtask(trimmed)] }));
    },
    [mapTask],
  );

  const toggleSubtask = useCallback(
    (taskId: string, subtaskId: string) => {
      mapTask(taskId, (task) => ({
        ...task,
        subtasks: task.subtasks.map((subtask) =>
          subtask.id === subtaskId ? { ...subtask, completed: !subtask.completed } : subtask,
        ),
      }));
    },
    [mapTask],
  );

  const removeSubtask = useCallback(
    (taskId: string, subtaskId: string) => {
      mapTask(taskId, (task) => ({
        ...task,
        subtasks: task.subtasks.filter((subtask) => subtask.id !== subtaskId),
      }));
    },
    [mapTask],
  );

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
    addSubtask,
    toggleSubtask,
    removeSubtask,
    clearCompleted,
    reorderTasks,
  };
}
