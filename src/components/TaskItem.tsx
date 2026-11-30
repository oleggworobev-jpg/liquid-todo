import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { motion, useReducedMotion } from 'framer-motion';
import { Clock } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ru } from '../i18n/ru';
import type { Task } from '../types';
import { GlassCheckbox } from './GlassCheckbox';
import { GripIcon, TrashIcon } from './Icons';

interface TaskItemProps {
  task: Task;
  isEditing: boolean;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onStartEdit: (id: string) => void;
  onCommitEdit: (id: string, title: string) => void;
  onCancelEdit: () => void;
  onFocus: (task: Task) => void;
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
  onToggle,
  onDelete,
  onStartEdit,
  onCommitEdit,
  onCancelEdit,
  onFocus,
}: TaskItemProps) {
  const reduceMotion = useReducedMotion();
  const [draft, setDraft] = useState(task.title);
  const inputRef = useRef<HTMLTextAreaElement>(null);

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
        exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: 26, scale: 0.96 }}
        transition={{ type: 'spring', stiffness: 430, damping: 34 }}
        className={[
          'glass-soft glass-sheen group relative isolate flex items-start gap-2.5 rounded-2xl px-3 py-3',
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

        <div className="mt-[1px]">
          <GlassCheckbox
            checked={task.completed}
            onChange={() => onToggle(task.id)}
            label={task.completed ? ru.task.activate(task.title) : ru.task.complete(task.title)}
          />
        </div>

        <div className="min-w-0 flex-1 self-center">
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
        </div>

        {/* Focus timer trigger — appears on hover, and stays visible while the
            row is keyboard-focused. Hidden for completed tasks. */}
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
      </motion.div>
    </motion.li>
  );
}
