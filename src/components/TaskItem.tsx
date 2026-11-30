import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronRight, Clock } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ru } from '../i18n/ru';
import { subtaskProgress } from '../lib/tasks';
import type { Task } from '../types';
import { GlassCheckbox } from './GlassCheckbox';
import { GripIcon, TrashIcon } from './Icons';
import { SubtaskList } from './SubtaskList';
import { TaskTimeBadge } from './TaskTimeBadge';

interface TaskItemProps {
  task: Task;
  isEditing: boolean;
  trackedMs: number;
  isTracking: boolean;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onStartEdit: (id: string) => void;
  onCommitEdit: (id: string, title: string) => void;
  onCancelEdit: () => void;
  onFocus: (task: Task) => void;
  onAddSubtask: (taskId: string, text: string) => void;
  onToggleSubtask: (taskId: string, subtaskId: string) => void;
  onRemoveSubtask: (taskId: string, subtaskId: string) => void;
}

/**
 * A single task row.
 *
 * Note on animation ownership: dnd-kit animates the *outer* <motion.li>
 * through `style.transform`, so the outer element must never set its own
 * transform. All entrance/exit motion therefore lives on the inner card.
 */
export function TaskItem({
  task,
  isEditing,
  trackedMs,
  isTracking,
  onToggle,
  onDelete,
  onStartEdit,
  onCommitEdit,
  onCancelEdit,
  onFocus,
  onAddSubtask,
  onToggleSubtask,
  onRemoveSubtask,
}: TaskItemProps) {
  const reduceMotion = useReducedMotion();
  const [draft, setDraft] = useState(task.title);
  const [expanded, setExpanded] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const progress = subtaskProgress(task);

  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: task.id,
    disabled: isEditing,
  });

  // Split dnd-kit's listeners: the whole row stays draggable with the pointer,
  // but keyboard dragging (Space to lift, arrows to move) is only bound to the
  // grip handle. Otherwise Space on the checkbox would start a drag instead of
  // toggling the task.
  const { onKeyDown: onDragKeyDown, ...pointerListeners } = listeners ?? {};

  useEffect(() => {
    if (!isEditing) return;
    setDraft(task.title);
    const input = inputRef.current;
    if (!input) return;
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  }, [isEditing, task.title]);

  // Auto-grow the inline editor.
  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.style.height = 'auto';
    input.style.height = `${input.scrollHeight}px`;
  }, [draft, isEditing]);

  const commit = () => {
    if (draft.trim() !== task.title) onCommitEdit(task.id, draft);
    else onCancelEdit();
  };

  const sortableStyle = {
    transform: CSS.Translate.toString(transform),
    transition,
  };

  return (
    <motion.li
      ref={setNodeRef}
      style={sortableStyle}
      className="list-none"
      {...pointerListeners}
      role="listitem"
    >
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: -12, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        // Collapse the row on the way out: translate/scale would leave the
        // element's height untouched, so the rows below would jump up in a
        // single frame the moment it unmounts.
        //
        // The card is border-box, so `height: 0` still keeps its padding and
        // border (~26px); draining those too lets the row reach true zero.
        // The row's spacing lives in its own `marginBottom`, not the list's
        // `gap`, so it can collapse here as well — see `TaskList`.
        exit={
          reduceMotion
            ? { opacity: 0 }
            : {
                height: 0,
                paddingTop: 0,
                paddingBottom: 0,
                borderTopWidth: 0,
                borderBottomWidth: 0,
                marginBottom: 0,
                opacity: 0,
                transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] },
              }
        }
        transition={{ type: 'spring', stiffness: 430, damping: 34 }}
        className={[
          'glass-soft glass-sheen group relative isolate mb-2 flex items-start gap-2.5 overflow-hidden rounded-2xl px-3 py-3',
          'transition-[background-color,box-shadow] duration-200',
          isDragging
            ? 'z-20 cursor-grabbing opacity-70'
            : 'cursor-grab hover:bg-white/65 dark:hover:bg-white/[0.1]',
        ].join(' ')}
      >
        <span
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={ru.task.reorder(task.title)}
          title={ru.task.reorderTitle}
          className="-ml-1 mt-[3px] flex h-5 w-3.5 shrink-0 cursor-grab items-center justify-center rounded text-black/20 transition-colors hover:text-black/45 focus-visible:text-black/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a84ff]/50 group-hover:text-black/40 dark:text-white/25 dark:hover:text-white/55 dark:focus-visible:text-white/70 dark:group-hover:text-white/50"
        >
          <GripIcon className="h-4 w-3.5" />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2.5">
            <div className="mt-[1px]">
              <GlassCheckbox
                checked={task.completed}
                onChange={() => onToggle(task.id)}
                label={task.completed ? ru.task.activate(task.title) : ru.task.complete(task.title)}
              />
            </div>

            <div className="flex min-w-0 flex-1 flex-col items-start gap-1 self-center">
              {isEditing ? (
                <textarea
                  ref={inputRef}
                  value={draft}
                  rows={1}
                  spellCheck={false}
                  onChange={(event) => setDraft(event.target.value)}
                  onBlur={commit}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      commit();
                    }
                    if (event.key === 'Escape') {
                      event.preventDefault();
                      setDraft(task.title);
                      onCancelEdit();
                    }
                  }}
                  className="w-full resize-none rounded-lg border border-[#0a84ff]/45 bg-white/75 px-2 py-1 text-[15px] leading-snug text-black shadow-[0_0_0_3px_rgba(10,132,255,0.14)] outline-none dark:bg-black/45 dark:text-white"
                />
              ) : (
                <p
                  onDoubleClick={() => onStartEdit(task.id)}
                  title={ru.task.editHint}
                  className={[
                    'text-pretty break-words text-[15px] leading-snug transition-colors duration-300',
                    task.completed
                      ? 'text-black/40 line-through decoration-black/25 decoration-[1.5px] dark:text-white/35 dark:decoration-white/25'
                      : 'text-black/85 dark:text-white/90',
                  ].join(' ')}
                >
                  {task.title}
                </p>
              )}

              {/* Tracked time: read-only, derived from the journal. Stacked under
                  the title so a long title keeps the full row width. */}
              {trackedMs > 0 && (
                <div className="min-w-0">
                  <TaskTimeBadge ms={trackedMs} running={isTracking} />
                </div>
              )}
            </div>

            {/* Subtask disclosure — always reachable, and it keeps the counter
                visible even when the list is collapsed. */}
            <button
              type="button"
              aria-expanded={expanded}
              aria-label={
                expanded ? ru.subtasks.collapse : ru.subtasks.expand(task.subtasks.length)
              }
              title={expanded ? ru.subtasks.collapse : ru.subtasks.expand(task.subtasks.length)}
              onClick={(event) => {
                event.stopPropagation();
                setExpanded((value) => !value);
              }}
              onPointerDown={(event) => event.stopPropagation()}
              className={[
                'flex shrink-0 items-center gap-1 self-center rounded-full py-0.5 pl-1 pr-1.5 transition-all duration-200',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a84ff]/40 active:scale-95',
                progress
                  ? 'text-black/40 hover:bg-[#0a84ff]/10 hover:text-[#0a84ff] dark:text-white/45 dark:hover:bg-[#0a84ff]/18 dark:hover:text-[#6cb6ff]'
                  : 'text-black/25 opacity-0 hover:text-black/50 group-hover:opacity-100 group-focus-within:opacity-100 dark:text-white/25 dark:hover:text-white/55',
              ].join(' ')}
            >
              {progress && (
                <span
                  className={[
                    'text-[11px] font-medium tabular-nums leading-none',
                    progress.done === progress.total
                      ? 'text-[#0a84ff]/80 dark:text-[#6cb6ff]/80'
                      : '',
                  ].join(' ')}
                >
                  {progress.done}/{progress.total}
                </span>
              )}
              <motion.span
                animate={{ rotate: expanded ? 90 : 0 }}
                transition={{ duration: reduceMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="grid place-items-center"
              >
                <ChevronRight className="h-3.5 w-3.5" strokeWidth={2.2} />
              </motion.span>
            </button>

            {/* Focus timer trigger — appears on hover, and stays visible while
                the row is keyboard-focused. Hidden for completed tasks. */}
            {!task.completed && !isEditing && (
              <button
                type="button"
                aria-label={ru.task.focus(task.title)}
                title={ru.task.focusTitle}
                onClick={(event) => {
                  event.stopPropagation();
                  onFocus(task);
                }}
                className="grid h-7 w-7 shrink-0 place-items-center self-center rounded-full text-black/35 opacity-0 transition-all duration-200 hover:bg-[#0a84ff]/12 hover:text-[#0a84ff] focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a84ff]/45 group-hover:opacity-100 group-focus-within:opacity-100 active:scale-90 dark:text-white/40 dark:hover:bg-[#0a84ff]/22 dark:hover:text-[#6cb6ff]"
              >
                <Clock className="h-[15px] w-[15px]" strokeWidth={2} />
              </button>
            )}

            <button
              type="button"
              aria-label={ru.task.delete(task.title)}
              onClick={() => onDelete(task.id)}
              className="grid h-7 w-7 shrink-0 place-items-center self-center rounded-full text-black/35 opacity-0 transition-all duration-200 hover:bg-[#ff453a]/15 hover:text-[#ff3b30] focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff3b30]/40 group-hover:opacity-100 group-focus-within:opacity-100 active:scale-90 dark:text-white/40 dark:hover:bg-[#ff453a]/25 dark:hover:text-[#ff6961]"
            >
              <TrashIcon className="h-[15px] w-[15px]" />
            </button>
          </div>

          {/* The nested glass surface: a touch darker than the row above it. */}
          <AnimatePresence initial={false}>
            {expanded && (
              <motion.div
                key="subtasks"
                initial={reduceMotion ? false : { opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="mt-2 rounded-xl bg-black/[0.045] px-1.5 py-1.5 ring-1 ring-inset ring-black/[0.04] dark:bg-black/25 dark:ring-white/[0.06]"
                onPointerDown={(event) => event.stopPropagation()}
              >
                <SubtaskList
                  taskId={task.id}
                  subtasks={task.subtasks}
                  onToggle={onToggleSubtask}
                  onRemove={onRemoveSubtask}
                  onAdd={onAddSubtask}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </motion.li>
  );
}
