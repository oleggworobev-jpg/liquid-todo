import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ru } from '../i18n/ru';
import { dayKeyOf } from '../lib/time';
import type { ManualTimeInput, Task } from '../types';

const CUSTOM = '__custom__';
const MAX_MINUTES = 1440;

interface ManualTimeSheetProps {
  open: boolean;
  tasks: Task[];
  defaultTaskId: string | null;
  onClose: () => void;
  onSubmit: (input: ManualTimeInput) => void;
}

/**
 * Manual time entry.
 *
 * Lives in analytics because that is where the user notices a gap ("this
 * meeting never had a timer"). The entry lands in the same journal as pomodoro
 * sessions, so charts, the top list and the journal all update as one.
 */
export function ManualTimeSheet({
  open,
  tasks,
  defaultTaskId,
  onClose,
  onSubmit,
}: ManualTimeSheetProps) {
  const reduceMotion = useReducedMotion();
  const surfaceRef = useRef<HTMLDivElement>(null);
  const minutesRef = useRef<HTMLInputElement>(null);

  const options = useMemo(
    () => tasks.filter((task) => !task.completed),
    [tasks],
  );

  const [selected, setSelected] = useState<string>(defaultTaskId ?? CUSTOM);
  const [title, setTitle] = useState('');
  const [minutes, setMinutes] = useState('30');
  const [date, setDate] = useState(() => dayKeyOf(Date.now()));
  const [error, setError] = useState<string | null>(null);

  // Each opening starts from a clean slate that reflects the current list.
  // The default is "free entry": silently attributing the minutes to the first
  // active task would misfile time whenever the user is in a hurry.
  useEffect(() => {
    if (!open) return;
    const initial =
      defaultTaskId && options.some((task) => task.id === defaultTaskId)
        ? defaultTaskId
        : CUSTOM;
    setSelected(initial);
    setTitle('');
    setMinutes('30');
    setDate(dayKeyOf(Date.now()));
    setError(null);
  }, [open, defaultTaskId, options]);

  const resolveTask = useCallback(
    () => options.find((task) => task.id === selected) ?? null,
    [options, selected],
  );

  const submit = useCallback(() => {
    const task = resolveTask();
    const parsedMinutes = Number.parseInt(minutes.replace(/\D/g, ''), 10);

    if (!task && !title.trim()) {
      setError(ru.manual.errors.title);
      return;
    }
    if (!Number.isFinite(parsedMinutes) || parsedMinutes <= 0) {
      setError(ru.manual.errors.minutes);
      return;
    }
    if (parsedMinutes > MAX_MINUTES) {
      setError(ru.manual.errors.minutesMax(MAX_MINUTES));
      return;
    }

    onSubmit({
      taskId: task?.id ?? null,
      title: task?.title ?? title.trim(),
      minutes: parsedMinutes,
      dayKey: date,
    });
    onClose();
  }, [date, minutes, onClose, onSubmit, resolveTask, title]);

  // Esc closes; Enter submits from any field.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  // Keep Tab inside the sheet: the list behind the frosted layer is inert.
  useEffect(() => {
    if (!open) return;
    const surface = surfaceRef.current;
    if (!surface) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;

      const focusable = surface.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), select:not([disabled])',
      );
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && (active === first || !surface.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !surface.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };

    surface.addEventListener('keydown', onKeyDown);
    return () => surface.removeEventListener('keydown', onKeyDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const id = window.setTimeout(() => minutesRef.current?.focus(), 80);
    return () => window.clearTimeout(id);
  }, [open]);

  const task = resolveTask();
  const isCustom = !task;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.22 }}
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-white/25 px-4 py-4 backdrop-blur-2xl backdrop-saturate-150 dark:bg-black/45"
        >
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 -z-10 opacity-70 dark:opacity-50"
            style={{
              background:
                'radial-gradient(120% 80% at 20% 0%, rgba(122,190,255,0.45) 0%, transparent 60%), radial-gradient(110% 80% at 85% 100%, rgba(190,168,255,0.35) 0%, transparent 62%)',
            }}
          />

          <motion.div
            ref={surfaceRef}
            role="dialog"
            aria-modal="true"
            aria-label={ru.manual.ariaLabel}
            initial={reduceMotion ? false : { opacity: 0, scale: 0.92, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.92, y: 8 }}
            transition={
              reduceMotion
                ? { duration: 0 }
                : { type: 'spring', stiffness: 260, damping: 26, mass: 0.9 }
            }
            className="glass glass-sheen relative my-auto flex w-full max-w-[352px] flex-col gap-3 rounded-[26px] px-5 py-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-[16px] font-semibold leading-tight tracking-[-0.01em] text-black/85 dark:text-white/90">
                  {ru.analytics.addTimeTitle}
                </h2>
                <p className="mt-1 text-[11px] text-black/35 dark:text-white/35">
                  {ru.manual.hint}
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label={ru.manual.cancel}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-black/40 transition-colors hover:bg-black/[0.06] hover:text-black/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a84ff]/45 dark:text-white/45 dark:hover:bg-white/10 dark:hover:text-white/70"
              >
                <X className="h-4 w-4" strokeWidth={2.4} />
              </button>
            </div>

            <form
              className="flex flex-col gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                submit();
              }}
            >
              <label className="flex flex-col gap-1">
                <span className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-black/35 dark:text-white/40">
                  {ru.manual.taskLabel}
                </span>
                <select
                  value={selected}
                  onChange={(event) => {
                    setSelected(event.target.value);
                    setError(null);
                  }}
                  className="glass-soft w-full rounded-xl px-2.5 py-2 text-[13px] text-black/80 outline-none focus-visible:ring-2 focus-visible:ring-[#0a84ff]/45 dark:text-white/85 dark:[&>option]:bg-[#1c1c1e]"
                >
                  {options.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.title}
                    </option>
                  ))}
                  <option value={CUSTOM}>{ru.manual.customOption}</option>
                </select>
              </label>

              {isCustom && (
                <label className="flex flex-col gap-1">
                  <span className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-black/35 dark:text-white/40">
                    {ru.manual.titleLabel}
                  </span>
                  <input
                    type="text"
                    value={title}
                    autoComplete="off"
                    placeholder={ru.manual.titlePlaceholder}
                    onChange={(event) => {
                      setTitle(event.target.value);
                      setError(null);
                    }}
                    className="glass-soft w-full rounded-xl px-2.5 py-2 text-[13px] text-black/85 outline-none placeholder:text-black/25 focus-visible:ring-2 focus-visible:ring-[#0a84ff]/45 dark:text-white/85 dark:placeholder:text-white/25"
                  />
                </label>
              )}

              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1">
                  <span className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-black/35 dark:text-white/40">
                    {ru.manual.minutesLabel}
                  </span>
                  <input
                    ref={minutesRef}
                    type="text"
                    inputMode="numeric"
                    value={minutes}
                    onChange={(event) => {
                      setMinutes(event.target.value.replace(/\D/g, '').slice(0, 4));
                      setError(null);
                    }}
                    className="glass-soft w-full rounded-xl px-2.5 py-2 text-[13px] font-semibold tabular-nums text-black/85 outline-none focus-visible:ring-2 focus-visible:ring-[#0a84ff]/45 dark:text-white/85"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-black/35 dark:text-white/40">
                    {ru.manual.dateLabel}
                  </span>
                  <input
                    type="date"
                    value={date}
                    max={dayKeyOf(Date.now())}
                    onChange={(event) => {
                      setDate(event.target.value || dayKeyOf(Date.now()));
                      setError(null);
                    }}
                    className="glass-soft w-full rounded-xl px-2.5 py-2 text-[13px] tabular-nums text-black/85 outline-none focus-visible:ring-2 focus-visible:ring-[#0a84ff]/45 dark:text-white/85 dark:[color-scheme:dark]"
                  />
                </label>
              </div>

              <AnimatePresence initial={false}>
                {error && (
                  <motion.p
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="text-[11px] font-medium text-[#ff3b30] dark:text-[#ff6961]"
                  >
                    {error}
                  </motion.p>
                )}
              </AnimatePresence>

              <div className="mt-1 flex items-center gap-2">
                <button
                  type="submit"
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-2.5 text-[12.5px] font-semibold text-white transition-transform duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a84ff]/60 active:scale-[0.98]"
                  style={{
                    background:
                      'radial-gradient(120% 120% at 30% 20%, #5aa9ff 0%, #0a84ff 55%, #0664d4 100%)',
                    boxShadow:
                      '0 0 0 1px rgba(10,132,255,0.35), 0 6px 18px -8px rgba(10,132,255,0.85), inset 0 1px 0 rgba(255,255,255,0.45)',
                  }}
                >
                  <Check className="h-4 w-4 shrink-0" strokeWidth={2.6} />
                  {ru.manual.submit}
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-full px-3 py-2.5 text-[12.5px] font-semibold text-black/45 transition-colors hover:bg-black/[0.05] hover:text-black/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a84ff]/40 dark:text-white/45 dark:hover:bg-white/10 dark:hover:text-white/70"
                >
                  {ru.manual.cancel}
                </button>
              </div>

              <p className="text-center text-[10.5px] text-black/25 dark:text-white/25">
                {ru.manual.closeHint}
              </p>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
