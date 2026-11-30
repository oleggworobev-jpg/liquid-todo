import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useMemo, useRef, useState } from 'react';
import { AuroraBackground } from './components/AuroraBackground';
import { FilterTabs } from './components/FilterTabs';
import { FocusTimer } from './components/FocusTimer';
import { SparkleIcon, TrashIcon } from './components/Icons';
import { TaskInput } from './components/TaskInput';
import { TaskList } from './components/TaskList';
import { ThemeToggle } from './components/ThemeToggle';
import { TitleBar } from './components/TitleBar';
import { useTasks } from './hooks/useTasks';
import { useTheme } from './hooks/useTheme';
import { useWindowMaximized } from './hooks/useWindowMaximized';
import { ru } from './i18n/ru';
import { moveTask } from './lib/tasks';
import type { Task, TaskFilter } from './types';

export default function App() {
  const {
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
  } = useTasks();
  const { preference, cycleTheme } = useTheme();
  const maximized = useWindowMaximized();

  const [filter, setFilter] = useState<TaskFilter>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [focusTaskId, setFocusTaskId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Resolve the focused task from state on every render: renames and deletes
  // made elsewhere can never leave a stale copy inside the overlay.
  const focusTask = useMemo(
    () => (focusTaskId ? tasks.find((task) => task.id === focusTaskId) ?? null : null),
    [focusTaskId, tasks],
  );

  const visibleTasks = useMemo(() => {
    if (filter === 'active') return tasks.filter((task) => !task.completed);
    if (filter === 'completed') return tasks.filter((task) => task.completed);
    return tasks;
  }, [tasks, filter]);

  const counts = useMemo(
    () => ({
      all: tasks.length,
      active: tasks.filter((task) => !task.completed).length,
      completed: tasks.filter((task) => task.completed).length,
    }),
    [tasks],
  );

  const { active: activeCount, completed: completedCount } = counts;

  const handleReorder = useCallback(
    (activeId: string, overId: string) => {
      reorderTasks(moveTask(tasks, activeId, overId));
    },
    [tasks, reorderTasks],
  );

  const handleDelete = useCallback(
    (id: string) => {
      if (editingId === id) setEditingId(null);
      if (focusTaskId === id) setFocusTaskId(null);
      removeTask(id);
    },
    [editingId, focusTaskId, removeTask],
  );

  const handleFocus = useCallback((task: Task) => setFocusTaskId(task.id), []);
  const closeFocus = useCallback(() => setFocusTaskId(null), []);

  const focusComposer = useCallback(() => inputRef.current?.focus(), []);

  return (
    // The outer div is fully transparent; Electron paints nothing behind it,
    // so the rounded glass card below is the visible window.
    <div
      className={[
        'h-full w-full overflow-hidden',
        // Maximized windows must fill the screen: rounded corners would leave
        // transparent gaps around the glass surface.
        maximized ? 'rounded-none' : 'rounded-[18px]',
      ].join(' ')}
    >
      <div className="glass-sheen relative flex h-full min-h-0 w-full flex-col overflow-hidden">
        <AuroraBackground />

        <div className="relative z-10 grid min-h-0 flex-1 grid-rows-[auto_auto_auto_auto_minmax(0,1fr)_auto]">
          <TitleBar />

          {/* header */}
          <header className="px-5 pt-1">
            <div className="flex items-end justify-between gap-3">
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                className="min-w-0"
              >
                <h1 className="flex items-center gap-2 text-[26px] font-bold leading-tight tracking-[-0.02em] text-black/85 dark:text-white/90">
                  {ru.header.title}
                  <SparkleIcon className="mb-1 h-4 w-4 text-[#0a84ff]/70" />
                </h1>
                <p className="mt-1 h-[18px] text-[13px] font-medium text-black/40 dark:text-white/40">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span
                      key={activeCount === 0 ? 'done' : 'left'}
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -5 }}
                      transition={{ duration: 0.18 }}
                      className="block"
                    >
                      {activeCount === 0
                        ? completedCount > 0
                          ? ru.header.allDone
                          : ru.header.empty
                        : ru.header.tasksLeft(activeCount)}
                    </motion.span>
                  </AnimatePresence>
                </p>
              </motion.div>

              <div className="flex shrink-0 items-center gap-2 pb-1">
                <ThemeToggle preference={preference} onCycle={cycleTheme} />
              </div>
            </div>
          </header>

          {/* composer */}
          <div className="mt-5 px-5">
            <TaskInput
              ref={inputRef}
              onAdd={(title) => {
                addTask(title);
                if (filter === 'completed') setFilter('all');
              }}
            />
          </div>

          {/* toolbar */}
          <div className="mt-4 flex items-center justify-between gap-2 px-5">
            <FilterTabs value={filter} onChange={setFilter} counts={counts} />

            <AnimatePresence initial={false}>
              {completedCount > 0 && (
                <motion.button
                  type="button"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ duration: 0.18 }}
                  onClick={clearCompleted}
                  className="flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[12px] font-medium text-black/35 transition-colors hover:text-[#ff3b30] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff3b30]/40 dark:text-white/35 dark:hover:text-[#ff6961]"
                  title={ru.toolbar.clearTitle}
                >
                  <TrashIcon className="h-3.5 w-3.5" />
                  <span className="hidden xs:inline">{ru.toolbar.clear}</span>
                </motion.button>
              )}
            </AnimatePresence>
          </div>

          {/* list */}
          <main className="mt-3 flex min-h-0 flex-col px-4">
            {hydrated ? (
              <TaskList
                tasks={visibleTasks}
                filter={filter}
                editingId={editingId}
                onToggle={toggleTask}
                onDelete={handleDelete}
                onStartEdit={setEditingId}
                onCommitEdit={(id, title) => {
                  updateTaskTitle(id, title);
                  setEditingId(null);
                }}
                onCancelEdit={() => setEditingId(null)}
                onReorder={handleReorder}
                onAddRequest={focusComposer}
                onFocus={handleFocus}
                onAddSubtask={addSubtask}
                onToggleSubtask={toggleSubtask}
                onRemoveSubtask={removeSubtask}
                hasAnyTasks={tasks.length > 0}
              />
            ) : (
              <div className="flex flex-1 items-center justify-center">
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-black/15 border-t-black/40 dark:border-white/15 dark:border-t-white/50" />
              </div>
            )}
          </main>

          {/* footer */}
          <footer className="flex items-center justify-between gap-2 px-5 pb-3 pt-1 text-[11px] text-black/30 dark:text-white/25">
            <span className="truncate">
              {completedCount > 0 ? ru.footer.completed(completedCount) : ru.footer.renameHint}
            </span>
            <span className="hidden shrink-0 items-center gap-1 sm:flex">
              <kbd className="rounded border border-black/10 bg-white/40 px-1 py-px font-sans text-[10px] dark:border-white/10 dark:bg-white/10">
                ⏎
              </kbd>
              {ru.footer.toAdd}
            </span>
          </footer>
        </div>

        {/* Focus overlay lives above the shell so it can frost the whole window. */}
        <AnimatePresence>
          {focusTask && (
            <FocusTimer
              key={focusTask.id}
              task={focusTask}
              onClose={closeFocus}
              onComplete={completeTask}
            />
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
