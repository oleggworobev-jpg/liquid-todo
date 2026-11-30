import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Plus } from 'lucide-react';
import { useRef, useState } from 'react';
import { ru } from '../i18n/ru';
import type { Subtask } from '../types';
import { CloseIcon } from './Icons';

interface SubtaskListProps {
  taskId: string;
  subtasks: Subtask[];
  onToggle: (taskId: string, subtaskId: string) => void;
  onRemove: (taskId: string, subtaskId: string) => void;
  onAdd: (taskId: string, text: string) => void;
}

/**
 * The nested checklist under a task.
 *
 * It is deliberately *lighter* than the parent row — a little darker in light
 * mode and a touch flatter in dark mode — so the hierarchy reads immediately
 * without introducing a second, competing card.
 */
export function SubtaskList({
  taskId,
  subtasks,
  onToggle,
  onRemove,
  onAdd,
}: SubtaskListProps) {
  const reduceMotion = useReducedMotion();
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const commit = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    onAdd(taskId, trimmed);
    setDraft('');
    // Keep the caret in place so several subtasks can be typed in a row.
    inputRef.current?.focus();
  };

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
      transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
      className="overflow-hidden"
    >
      <div className="ml-6 mt-1.5 space-y-0.5 border-l border-black/[0.07] pl-2.5 dark:border-white/10">
        <AnimatePresence initial={false}>
          {subtasks.map((subtask) => (
            <motion.div
              key={subtask.id}
              layout={reduceMotion ? false : 'position'}
              initial={reduceMotion ? false : { opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: -6, height: 0 }}
              transition={{ duration: 0.18 }}
              className="group/sub flex items-start gap-2 rounded-lg px-1.5 py-1 transition-colors hover:bg-black/[0.035] dark:hover:bg-white/[0.05]"
            >
              <SubtaskCheckbox
                checked={subtask.completed}
                onChange={() => onToggle(taskId, subtask.id)}
                label={ru.subtasks.toggle(subtask.text)}
              />

              <span
                className={[
                  'min-w-0 flex-1 self-center break-words text-[13px] leading-snug transition-colors duration-200',
                  subtask.completed
                    ? 'text-black/40 line-through decoration-black/25 decoration-[1px] dark:text-white/30 dark:decoration-white/25'
                    : 'text-black/70 dark:text-white/70',
                ].join(' ')}
              >
                {subtask.text}
              </span>

              <button
                type="button"
                aria-label={ru.subtasks.delete(subtask.text)}
                onClick={() => onRemove(taskId, subtask.id)}
                className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-black/25 opacity-0 transition-all duration-150 hover:bg-[#ff453a]/12 hover:text-[#ff3b30] focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff3b30]/40 group-hover/sub:opacity-100 active:scale-90 dark:text-white/30 dark:hover:bg-[#ff453a]/20 dark:hover:text-[#ff6961]"
              >
                <CloseIcon className="h-3 w-3" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>

        {/* inline composer */}
        <div className="flex items-center gap-1.5 rounded-lg px-1.5 py-1">
          <span className="grid h-3.5 w-3.5 shrink-0 place-items-center text-black/20 dark:text-white/25">
            <Plus className="h-3 w-3" strokeWidth={2.4} />
          </span>
          <input
            ref={inputRef}
            value={draft}
            spellCheck={false}
            placeholder={ru.subtasks.addPlaceholder}
            aria-label={ru.subtasks.addAria}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              // The row is draggable; stop the event so typing never starts a drag.
              event.stopPropagation();
              if (event.key === 'Enter') {
                event.preventDefault();
                commit();
              }
              if (event.key === 'Escape') {
                event.preventDefault();
                setDraft('');
                event.currentTarget.blur();
              }
            }}
            onPointerDown={(event) => event.stopPropagation()}
            className="min-w-0 flex-1 bg-transparent text-[13px] leading-snug text-black/75 placeholder:text-black/28 focus:outline-none dark:text-white/75 dark:placeholder:text-white/25"
          />
          {draft.trim() && (
            <button
              type="button"
              onClick={commit}
              title={ru.subtasks.addHint}
              className="shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-[#0a84ff] transition-colors hover:bg-[#0a84ff]/10"
            >
              {ru.subtasks.addAria}
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}

/** A compact 14px checkbox — the 22px task checkbox would overpower the row. */
function SubtaskCheckbox({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={(event) => {
        event.stopPropagation();
        onChange();
      }}
      className={[
        'mt-[2px] grid h-[14px] w-[14px] shrink-0 place-items-center rounded-full border transition-all duration-200',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a84ff]/50 focus-visible:ring-offset-1 focus-visible:ring-offset-transparent',
        checked
          ? 'border-transparent bg-[#0a84ff] text-white shadow-[0_0_0_1px_rgba(10,132,255,0.3),0_2px_6px_-2px_rgba(10,132,255,0.5)]'
          : 'border-black/25 bg-white/40 hover:border-black/40 dark:border-white/30 dark:bg-white/10 dark:hover:border-white/50',
      ].join(' ')}
    >
      <motion.svg
        viewBox="0 0 24 24"
        className="h-2.5 w-2.5"
        fill="none"
        aria-hidden
        initial={false}
        animate={{ opacity: checked ? 1 : 0, scale: checked ? 1 : 0.5 }}
        transition={{ duration: 0.15 }}
      >
        <path
          d="m5 12.6 4.4 4.3L19 7.2"
          stroke="currentColor"
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </motion.svg>
    </button>
  );
}
