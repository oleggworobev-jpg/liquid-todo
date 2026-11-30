import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import type { DragEndEvent, DragStartEvent } from '@dnd-kit/core';
import { restrictToVerticalAxis, restrictToParentElement } from '@dnd-kit/modifiers';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import { ru } from '../i18n/ru';
import type { Task, TaskFilter } from '../types';
import { TaskItem } from './TaskItem';
import { InboxIcon, PlusIcon } from './Icons';

interface TaskListProps {
  tasks: Task[];
  filter: TaskFilter;
  editingId: string | null;
  trackedMs: (taskId: string) => number;
  activeTaskId: string | null;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onStartEdit: (id: string) => void;
  onCommitEdit: (id: string, title: string) => void;
  onCancelEdit: () => void;
  onReorder: (activeId: string, overId: string) => void;
  onAddRequest: () => void;
  onFocus: (task: Task) => void;
  onAddSubtask: (taskId: string, text: string) => void;
  onToggleSubtask: (taskId: string, subtaskId: string) => void;
  onRemoveSubtask: (taskId: string, subtaskId: string) => void;
  hasAnyTasks: boolean;
}

export function TaskList({
  tasks,
  filter,
  editingId,
  trackedMs,
  activeTaskId,
  onToggle,
  onDelete,
  onStartEdit,
  onCommitEdit,
  onCancelEdit,
  onReorder,
  onAddRequest,
  onFocus,
  onAddSubtask,
  onToggleSubtask,
  onRemoveSubtask,
  hasAnyTasks,
}: TaskListProps) {
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      // A small threshold keeps double-click-to-edit and click-to-toggle intact.
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const handleDragStart = (event: DragStartEvent) => setActiveId(String(event.active.id));
  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);
    if (!over || active.id === over.id) return;
    onReorder(String(active.id), String(over.id));
  };

  const dragged = activeId ? tasks.find((task) => task.id === activeId) : null;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {tasks.length === 0 ? (
        <EmptyState
          filter={filter}
          hasAnyTasks={hasAnyTasks}
          onAddRequest={onAddRequest}
        />
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          modifiers={[restrictToVerticalAxis, restrictToParentElement]}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          onDragCancel={() => setActiveId(null)}
        >
          <SortableContext
            items={tasks.map((task) => task.id)}
            strategy={verticalListSortingStrategy}
          >
            {/* Row spacing is `mb-2` on each card (not `gap` on the list), so an
                exiting row can collapse its margin along with its height
                instead of leaving a gap behind. */}
            <motion.ul className="scrollbar-glass flex flex-col overflow-y-auto px-1 pb-2" role="list">
              <AnimatePresence initial={false}>
                {tasks.map((task) => (
                  <TaskItem
                    key={task.id}
                    task={task}
                    isEditing={editingId === task.id}
                    trackedMs={trackedMs(task.id)}
                    isTracking={activeTaskId === task.id}
                    onToggle={onToggle}
                    onDelete={onDelete}
                    onStartEdit={onStartEdit}
                    onCommitEdit={onCommitEdit}
                    onCancelEdit={onCancelEdit}
                    onFocus={onFocus}
                    onAddSubtask={onAddSubtask}
                    onToggleSubtask={onToggleSubtask}
                    onRemoveSubtask={onRemoveSubtask}
                  />
                ))}
              </AnimatePresence>
            </motion.ul>
          </SortableContext>

          <DragOverlay dropAnimation={{ duration: 220, easing: 'cubic-bezier(0.22,1,0.36,1)' }}>
            {dragged ? (
              <div className="glass pointer-events-none flex items-center gap-3 rounded-2xl px-3 py-3 opacity-95 shadow-2xl">
                <span className="h-[22px] w-[22px] shrink-0 rounded-full bg-[#0a84ff] shadow-[0_0_0_1px_rgba(10,132,255,0.35)]" />
                <p className="truncate text-[15px] text-black/80 dark:text-white/85">
                  {dragged.title}
                </p>
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      )}
    </div>
  );
}

/**
 * Picks copy that matches *why* the list is empty — a filter that hides
 * everything reads differently from a genuinely empty list.
 */
function EmptyState({
  filter,
  hasAnyTasks,
  onAddRequest,
}: {
  filter: TaskFilter;
  hasAnyTasks: boolean;
  onAddRequest: () => void;
}) {
  let title: string = ru.empty.clearTitle;
  let hint: string = ru.empty.clearHint;

  if (filter === 'active' && hasAnyTasks) {
    title = ru.empty.allDoneTitle;
    hint = ru.empty.allDoneHint;
  } else if (filter === 'completed' && hasAnyTasks) {
    title = ru.empty.noCompletedTitle;
    hint = ru.empty.noCompletedHint;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="flex flex-1 flex-col items-center justify-center gap-4 px-6 pb-10 text-center"
    >
      <motion.div
        animate={{ y: [0, -5, 0] }}
        transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
        className="glass grid h-16 w-16 place-items-center rounded-3xl"
      >
        <InboxIcon className="h-7 w-7 text-black/45 dark:text-white/50" />
      </motion.div>

      <div className="space-y-1.5">
        <p className="text-[15px] font-semibold text-black/70 dark:text-white/80">{title}</p>
        <p className="mx-auto max-w-[16rem] text-[13px] leading-relaxed text-black/40 dark:text-white/40">
          {hint}
        </p>
      </div>

      {!hasAnyTasks && (
        <button
          type="button"
          onClick={onAddRequest}
          className="glass-soft mt-1 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-medium text-[#0a84ff] transition-transform duration-200 hover:scale-[1.03] active:scale-95"
        >
          <PlusIcon className="h-3.5 w-3.5" />
          {ru.empty.addCta}
        </button>
      )}
    </motion.div>
  );
}
