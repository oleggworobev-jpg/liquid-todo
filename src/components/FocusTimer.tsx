import { motion, useReducedMotion } from 'framer-motion';
import { Check, Clock, Pause, Play, TimerReset, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ru } from '../i18n/ru';
import { formatDuration } from '../lib/time';
import type { Task } from '../types';

/* ------------------------------------------------------------------ */
/* Configuration                                                       */
/* ------------------------------------------------------------------ */
const DEFAULT_SIMPLE_MIN = 25;
const DEFAULT_WORK_MIN = 60;
const DEFAULT_REST_MIN = 20;

const MIN_MINUTES = 1;
const MAX_MINUTES = 600;

const RADIUS = 86;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

type Mode = 'simple' | 'interval';
type Phase = 'simple' | 'work' | 'rest';
type Stage = 'setup' | 'running';

interface FocusTimerProps {
  task: Task;
  onClose: () => void;
  onComplete: (id: string) => void;
  /** Milliseconds already tracked for this task, shown as a subtitle. */
  trackedMs?: number;
  /** Called once when a session starts; the tracker opens a journal entry. */
  onSessionStart: (task: Task) => void;
  /** Called with a delta of *worked* milliseconds (breaks excluded). */
  onSessionWork: (taskId: string, ms: number) => void;
  /** Called when the overlay closes for good: commits *this* task's span. */
  onSessionEnd: (taskId: string) => void;
}

function formatTime(ms: number): string {
  const totalSeconds = Math.ceil(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/** Digits-only input value → clamped minutes. Empty or invalid → fallback. */
function parseMinutes(value: string, fallback: number): number {
  const digits = value.replace(/\D/g, '');
  if (!digits) return fallback;
  const parsed = Number.parseInt(digits, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.min(MAX_MINUTES, Math.max(MIN_MINUTES, parsed));
}

/** Ring colours per phase. Work is green→blue, rest is amber→pink. */
function ringPalette(phase: Phase, finished: boolean) {
  if (finished) {
    return { stops: ['#5ee27f', '#30d158', '#1fae43'], glow: '48,209,88' };
  }
  if (phase === 'rest') {
    return { stops: ['#ffc46b', '#ff9f0a', '#ff375f'], glow: '255,159,10' };
  }
  if (phase === 'work') {
    return { stops: ['#5ee27f', '#2fd47a', '#0a84ff'], glow: '47,212,122' };
  }
  return { stops: ['#5ac8fa', '#0a84ff', '#7d5cff'], glow: '10,132,255' };
}

/**
 * Task timer overlay with two modes:
 *
 * 1. "Обычный таймер" — pick any number of minutes (25 when left empty).
 * 2. "Интервалы" — work/rest cycle that repeats until the user finishes or
 *    cancels the task.
 *
 * The countdown is anchored to real elapsed time (`performance.now`) rather
 * than to the number of ticks, so throttled intervals (background window,
 * busy main thread) can never make the timer drift.
 */
export function FocusTimer({
  task,
  onClose,
  onComplete,
  trackedMs = 0,
  onSessionStart,
  onSessionWork,
  onSessionEnd,
}: FocusTimerProps) {
  const reduceMotion = useReducedMotion();
  const surfaceRef = useRef<HTMLDivElement>(null);
  const minutesRef = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<Mode>('simple');
  const [stage, setStage] = useState<Stage>('setup');
  const [phase, setPhase] = useState<Phase>('simple');

  const [minutesInput, setMinutesInput] = useState('');
  const [workInput, setWorkInput] = useState('');
  const [restInput, setRestInput] = useState('');

  const [durations, setDurations] = useState({
    simple: DEFAULT_SIMPLE_MIN * 60_000,
    work: DEFAULT_WORK_MIN * 60_000,
    rest: DEFAULT_REST_MIN * 60_000,
  });
  const [total, setTotal] = useState(DEFAULT_SIMPLE_MIN * 60_000);
  const [remaining, setRemaining] = useState(DEFAULT_SIMPLE_MIN * 60_000);
  const [running, setRunning] = useState(false);
  const [cycle, setCycle] = useState(1);
  const [showHint, setShowHint] = useState(true);

  const finished = stage === 'running' && remaining <= 0;

  /* ---------------------------------------------------------------- */
  /* Countdown                                                         */
  /* ---------------------------------------------------------------- */
  // Callbacks live in refs so the countdown interval never restarts (which
  // would reset its `last` anchor) just because a parent re-rendered.
  const progressRef = useRef({ onSessionWork });
  progressRef.current = { onSessionWork };

  /** Worked milliseconds not yet reported to the tracker. */
  const pendingRef = useRef(0);
  const FLUSH_MS = 15_000;

  useEffect(() => {
    if (stage !== 'running' || !running) return;

    // Break phases and pauses produce no work; only real work is journaled.
    const countsAsWork = mode === 'simple' || phase === 'work';

    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      // Guard against a negative delta (clock adjustments, debugger pauses):
      // it must never add time back to the session.
      const delta = Math.max(0, now - last);
      last = now;
      setRemaining((current) => Math.max(0, current - delta));

      // A delta this large means the machine slept; it is not work.
      if (!countsAsWork || delta > 5 * 60_000) return;

      pendingRef.current += delta;
      if (pendingRef.current >= FLUSH_MS) {
        progressRef.current.onSessionWork(task.id, pendingRef.current);
        pendingRef.current = 0;
      }
    }, 200);

    return () => {
      window.clearInterval(id);
      // Pausing or changing phase must not drop the tail of already-done work.
      if (pendingRef.current > 0) {
        progressRef.current.onSessionWork(task.id, pendingRef.current);
        pendingRef.current = 0;
      }
    };
  }, [stage, running, phase, mode, task.id]);

  // When a segment runs out: the simple timer stops, the interval cycle rolls
  // straight into the next phase without any user interaction.
  useEffect(() => {
    if (!finished) return;

    if (mode === 'simple') {
      setRunning(false);
      return;
    }

    const nextPhase: Phase = phase === 'work' ? 'rest' : 'work';
    const nextDuration = durations[nextPhase];

    setPhase(nextPhase);
    setTotal(nextDuration);
    setRemaining(nextDuration);
    if (nextPhase === 'work') setCycle((value) => value + 1);
  }, [finished, mode, phase, durations]);

  /* ---------------------------------------------------------------- */
  /* Chrome                                                            */
  /* ---------------------------------------------------------------- */
  // The hint fades out a few seconds into a run; in setup it stays visible.
  useEffect(() => {
    if (stage !== 'running') return;
    const id = window.setTimeout(() => setShowHint(false), 6000);
    return () => window.clearTimeout(id);
  }, [stage]);

  // Every setup screen (mode switch, cancel, restart) brings the hint back.
  useEffect(() => {
    setShowHint(true);
  }, [stage, mode]);

  const handleClose = useCallback(() => {
    // Hand over the tail (up to one flush interval) before the parent closes
    // the session, otherwise those seconds would be dropped.
    if (pendingRef.current > 0) {
      progressRef.current.onSessionWork(task.id, pendingRef.current);
      pendingRef.current = 0;
    }
    onClose();
  }, [onClose, task.id]);

  /* ---------------------------------------------------------------- */
  /* Journal hooks                                                     */
  /* ---------------------------------------------------------------- */
  // Entering the running stage opens a session exactly once. Leaving it (mode
  // switch) closes the session so the next run starts fresh.
  const openRef = useRef(false);
  const sessionCallbacks = useRef({ onSessionStart, onSessionEnd });
  sessionCallbacks.current = { onSessionStart, onSessionEnd };

  const endSession = useCallback(() => {
    if (!openRef.current) return;
    openRef.current = false;
    sessionCallbacks.current.onSessionEnd(task.id);
  }, [task.id]);

  useEffect(() => {
    if (stage !== 'running') {
      endSession();
      return;
    }
    if (openRef.current) return;
    openRef.current = true;
    sessionCallbacks.current.onSessionStart(task);
  }, [stage, task, endSession]);

  // Closing the overlay is committed by the parent (`onClose` → tracker.stop).
  // Deliberately no unmount handler here: React StrictMode remounts monted
  // effects in development, and a "close on unmount" would end a session that
  // had just been opened.

  // Esc cancels the session, just like the X button.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleClose]);

  // Keep Tab inside the dialog: the list behind the frosted layer is inert.
  useEffect(() => {
    const surface = surfaceRef.current;
    if (!surface) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;

      const focusable = surface.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled])',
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
  }, []);

  // Move focus into the dialog; in setup the minutes field is the first stop.
  useEffect(() => {
    if (stage === 'setup') minutesRef.current?.focus();
    else surfaceRef.current?.focus();
  }, [stage, mode]);

  /* ---------------------------------------------------------------- */
  /* Actions                                                           */
  /* ---------------------------------------------------------------- */
  const start = useCallback(() => {
    const next = {
      simple: parseMinutes(minutesInput, DEFAULT_SIMPLE_MIN) * 60_000,
      work: parseMinutes(workInput, DEFAULT_WORK_MIN) * 60_000,
      rest: parseMinutes(restInput, DEFAULT_REST_MIN) * 60_000,
    };
    setDurations(next);
    setCycle(1);

    if (mode === 'simple') {
      setPhase('simple');
      setTotal(next.simple);
      setRemaining(next.simple);
    } else {
      setPhase('work');
      setTotal(next.work);
      setRemaining(next.work);
    }

    setStage('running');
    setRunning(true);
  }, [mode, minutesInput, workInput, restInput]);

  const handleToggle = () => {
    // When the simple session has run out the play button starts it again.
    if (finished) {
      setRemaining(durations.simple);
      setTotal(durations.simple);
      setRunning(true);
      return;
    }
    setRunning((current) => !current);
  };

  const handleComplete = () => {
    // Same tail flush as `handleClose`: completion must not lose the last
    // partial interval before the session is committed.
    if (pendingRef.current > 0) {
      progressRef.current.onSessionWork(task.id, pendingRef.current);
      pendingRef.current = 0;
    }
    onComplete(task.id);
    onClose();
  };

  const changeMode = (next: Mode) => {
    if (next === mode) return;
    setMode(next);
    // Switching modes abandons the current run and returns to setup.
    setStage('setup');
    setRunning(false);
    setPhase('simple');
    setCycle(1);
  };

  const onDigits = (value: string) => value.replace(/\D/g, '').slice(0, 3);

  /* ---------------------------------------------------------------- */
  /* Derived display                                                   */
  /* ---------------------------------------------------------------- */
  const previewMs =
    mode === 'simple'
      ? parseMinutes(minutesInput, DEFAULT_SIMPLE_MIN) * 60_000
      : parseMinutes(workInput, DEFAULT_WORK_MIN) * 60_000;

  const displayMs = stage === 'setup' ? previewMs : remaining;
  const displayTime = finished ? ru.focus.timeUp : formatTime(displayMs);

  const progress = stage === 'setup' ? 0 : 1 - remaining / Math.max(1, total);
  // The ring is the *remaining* time, so it drains as the session runs. Once
  // time is up it snaps back to a complete green circle: "done", not "empty".
  const dashOffset = stage === 'setup' || finished ? 0 : CIRCUMFERENCE * progress;

  const palette = ringPalette(
    stage === 'running' ? phase : mode === 'interval' ? 'work' : 'simple',
    finished,
  );

  const ringTransition = useMemo(
    () =>
      finished
        ? { duration: reduceMotion ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] as const }
        : { duration: reduceMotion ? 0 : 0.25, ease: 'linear' as const },
    [finished, reduceMotion],
  );

  const ringAnimation = useMemo(
    () => ({ strokeDashoffset: dashOffset }),
    [dashOffset],
  );

  const toggleLabel = finished ? ru.focus.restart : running ? ru.focus.pause : ru.focus.resume;

  const statusLabel = (() => {
    if (stage === 'setup') {
      // In interval setup the first lap is the work block, so say so.
      return mode === 'interval' ? ru.focus.phase.work : ru.focus.ready;
    }
    if (finished) return ru.focus.timeUpHint;
    if (!running) return ru.focus.paused;
    if (mode === 'interval') {
      return phase === 'rest' ? ru.focus.phase.rest : ru.focus.phase.work;
    }
    return ru.focus.remaining;
  })();

  const nextPhaseLabel =
    (mode === 'interval' && stage === 'running' ? phase : 'work') === 'work'
      ? ru.focus.phase.rest
      : ru.focus.phase.work;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overflow-x-hidden bg-white/25 px-4 py-4 backdrop-blur-2xl backdrop-saturate-150 dark:bg-black/45"
    >
      {/* Aurora tint so the frosted layer still refracts colour. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 opacity-70 dark:opacity-50"
        style={{
          background:
            'radial-gradient(120% 80% at 20% 0%, rgba(122,190,255,0.45) 0%, transparent 60%), radial-gradient(110% 80% at 85% 100%, rgba(255,168,216,0.4) 0%, transparent 62%)',
        }}
      />

      <motion.div
        ref={surfaceRef}
        role="dialog"
        aria-modal="true"
        aria-label={ru.focus.ariaLabel}
        tabIndex={-1}
        initial={reduceMotion ? false : { opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
        transition={
          reduceMotion
            ? { duration: 0 }
            : { type: 'spring', stiffness: 240, damping: 26, mass: 0.9 }
        }
        className="glass glass-sheen relative my-auto flex w-full max-w-[352px] flex-col items-center gap-3.5 rounded-[28px] px-5 py-5 outline-none sm:gap-4 sm:px-6 sm:py-6"
      >
        {/* Mode switcher: always at the very top of the overlay. */}
        <div
          role="tablist"
          aria-label={ru.focus.tabs.ariaLabel}
          className="relative flex w-full items-center gap-1 rounded-full bg-black/[0.055] p-1 shadow-[0_1px_0_rgba(255,255,255,0.55)_inset] dark:bg-white/[0.07] dark:shadow-[0_1px_0_rgba(255,255,255,0.08)_inset]"
        >
          {(
            [
              { value: 'simple' as const, label: ru.focus.tabs.simple, icon: Clock },
              { value: 'interval' as const, label: ru.focus.tabs.interval, icon: TimerReset },
            ]
          ).map(({ value, label, icon: Icon }) => {
            const active = mode === value;
            return (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => changeMode(value)}
                className={[
                  'relative z-10 inline-flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full px-2 py-[7px] text-[11.5px] font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a84ff]/45',
                  active
                    ? 'text-black/80 dark:text-white/90'
                    : 'text-black/40 hover:text-black/60 dark:text-white/45 dark:hover:text-white/70',
                ].join(' ')}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} />
                <span className="truncate">{label}</span>
              </button>
            );
          })}

          {/* Sliding pill behind the active tab. */}
          <motion.span
            aria-hidden
            layout
            transition={
              reduceMotion
                ? { duration: 0 }
                : { type: 'spring', stiffness: 420, damping: 34 }
            }
            className={[
              'pointer-events-none absolute inset-y-1 z-0 w-[calc(50%-4px)] rounded-full bg-white/80 shadow-[0_1px_2px_rgba(16,24,40,0.16),0_1px_0_rgba(255,255,255,0.8)_inset] dark:bg-white/[0.16]',
              mode === 'simple' ? 'left-1' : 'left-1/2',
            ].join(' ')}
          />
        </div>

        {/* Ring. Scales with the window height so the whole card always fits. */}
        <div
          className={[
            'relative aspect-square shrink-0 transition-[width] duration-300',
            stage === 'setup'
              ? 'w-[min(100%,min(178px,25vh))]'
              : 'w-[min(100%,min(248px,32vh))]',
          ].join(' ')}
        >
          <svg viewBox="0 0 200 200" className="h-full w-full -rotate-90" aria-hidden>
            <defs>
              <linearGradient id="focus-ring" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={palette.stops[0]} />
                <stop offset="55%" stopColor={palette.stops[1]} />
                <stop offset="100%" stopColor={palette.stops[2]} />
              </linearGradient>
            </defs>

            {/* Track */}
            <circle
              cx="100"
              cy="100"
              r={RADIUS}
              fill="none"
              stroke="currentColor"
              strokeWidth={7}
              className="text-black/8 dark:text-white/10"
            />

            {/* Progress: drains clockwise as the session runs. */}
            <motion.circle
              cx="100"
              cy="100"
              r={RADIUS}
              fill="none"
              stroke={finished ? '#30d158' : 'url(#focus-ring)'}
              strokeWidth={7}
              strokeLinecap="round"
              strokeDasharray={CIRCUMFERENCE}
              animate={ringAnimation}
              transition={ringTransition}
              style={{
                filter: `drop-shadow(0 0 8px rgba(${palette.glow},0.35))`,
              }}
            />
          </svg>

          {/* Inner glass disc + readout. */}
          <div className="pointer-events-none absolute inset-[14%] grid place-content-center rounded-full bg-white/35 text-center shadow-[0_1px_0_rgba(255,255,255,0.6)_inset] backdrop-blur-md dark:bg-white/[0.06] dark:shadow-[0_1px_0_rgba(255,255,255,0.08)_inset]">
            <motion.span
              key={`${finished ? 'done' : running ? 'running' : 'paused'}-${phase}`}
              initial={reduceMotion ? false : { opacity: 0.4 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.25 }}
              className={[
                'font-semibold leading-none tabular-nums tracking-[-0.02em] text-black/85 dark:text-white/90',
                finished
                  ? 'text-[clamp(24px,5.4vh,36px)]'
                  : stage === 'setup'
                    ? 'text-[clamp(22px,5vh,32px)]'
                    : 'text-[clamp(28px,6.4vh,44px)]',
              ].join(' ')}
            >
              {displayTime}
            </motion.span>
            <span className="mt-1.5 whitespace-nowrap px-1 text-[10px] font-medium uppercase leading-tight tracking-[0.07em] text-black/35 dark:text-white/35">
              {statusLabel}
            </span>
          </div>
        </div>

        {/* Interval progress: which lap we are on and what comes next. */}
        {stage === 'running' && mode === 'interval' && (
          <div className="flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.07em] text-black/35 dark:text-white/40">
            <span>{ru.focus.phase.cycle(cycle)}</span>
            <span aria-hidden className="h-1 w-1 rounded-full bg-current opacity-40" />
            <span className="truncate">{ru.focus.nextUp(nextPhaseLabel)}</span>
          </div>
        )}

        {/* The task being worked on. */}
        <div className="min-w-0 text-center">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-black/30 dark:text-white/30">
            {ru.focus.session}
          </p>
          <h2 className="mt-1 line-clamp-2 break-words text-[clamp(15px,2.7vh,20px)] font-semibold leading-snug tracking-[-0.01em] text-black/85 dark:text-white/90">
            {task.title}
          </h2>
          {trackedMs > 0 && (
            <p className="mt-1 text-[10.5px] font-medium tabular-nums text-black/35 dark:text-white/35">
              {ru.focus.tracked(formatDuration(trackedMs))}
            </p>
          )}
        </div>

        {/* Setup only: the user picks the duration before pressing Start. */}
        {stage === 'setup' && (
          <form
            className="w-full"
            onSubmit={(event) => {
              event.preventDefault();
              start();
            }}
          >
            {mode === 'simple' ? (
              <label className="glass-soft flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.07em] text-black/40 dark:text-white/45">
                  {ru.focus.setup.minutesLabel}
                </span>
                <span className="flex items-baseline gap-1.5">
                  <input
                    ref={minutesRef}
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    value={minutesInput}
                    onChange={(event) => setMinutesInput(onDigits(event.target.value))}
                    placeholder={String(DEFAULT_SIMPLE_MIN)}
                    aria-label={ru.focus.setup.minutesLabel}
                    className="w-[52px] bg-transparent text-right text-[17px] font-semibold tabular-nums text-black/85 outline-none placeholder:text-black/25 focus:outline-none dark:text-white/90 dark:placeholder:text-white/25"
                  />
                  <span className="text-[11px] font-medium text-black/35 dark:text-white/35">
                    мин
                  </span>
                </span>
              </label>
            ) : (
              <div className="glass-soft grid grid-cols-2 gap-2 rounded-2xl px-2 py-2">
                <label className="flex flex-col gap-1 rounded-xl px-2 py-1">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.07em] text-[#2fae63] dark:text-[#5ee27f]">
                    {ru.focus.setup.workLabel}
                  </span>
                  <span className="flex items-baseline gap-1">
                    <input
                      ref={minutesRef}
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      value={workInput}
                      onChange={(event) => setWorkInput(onDigits(event.target.value))}
                      placeholder={String(DEFAULT_WORK_MIN)}
                      aria-label={`${ru.focus.setup.workLabel}, ${ru.focus.setup.minutesLabel}`}
                      className="w-full min-w-0 bg-transparent text-[17px] font-semibold tabular-nums text-black/85 outline-none placeholder:text-black/25 dark:text-white/90 dark:placeholder:text-white/25"
                    />
                    <span className="text-[10px] font-medium text-black/35 dark:text-white/35">
                      мин
                    </span>
                  </span>
                </label>

                <label className="flex flex-col gap-1 rounded-xl border-l border-black/5 px-2 py-1 dark:border-white/10">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.07em] text-[#e08600] dark:text-[#ffb340]">
                    {ru.focus.setup.breakLabel}
                  </span>
                  <span className="flex items-baseline gap-1">
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      value={restInput}
                      onChange={(event) => setRestInput(onDigits(event.target.value))}
                      placeholder={String(DEFAULT_REST_MIN)}
                      aria-label={`${ru.focus.setup.breakLabel}, ${ru.focus.setup.minutesLabel}`}
                      className="w-full min-w-0 bg-transparent text-[17px] font-semibold tabular-nums text-black/85 outline-none placeholder:text-black/25 dark:text-white/90 dark:placeholder:text-white/25"
                    />
                    <span className="text-[10px] font-medium text-black/35 dark:text-white/35">
                      мин
                    </span>
                  </span>
                </label>
              </div>
            )}

            <p className="mt-2 text-center text-[10.5px] leading-tight text-black/30 dark:text-white/30">
              {mode === 'simple' ? ru.focus.setup.hint : ru.focus.setup.intervalHint}
            </p>
          </form>
        )}

        {/* Controls: primary action, complete, then the quiet cancel button. */}
        <div className="flex w-full min-w-0 items-center gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            {stage === 'setup' ? (
              <motion.button
                type="button"
                onClick={start}
                whileTap={reduceMotion ? undefined : { scale: 0.94 }}
                className="inline-flex w-full min-w-0 items-center justify-center gap-1.5 rounded-full px-3 py-2.5 text-[12.5px] font-semibold text-white transition-transform duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a84ff]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"
                style={{
                  background:
                    'radial-gradient(120% 120% at 30% 20%, #5aa9ff 0%, #0a84ff 55%, #0664d4 100%)',
                  boxShadow:
                    '0 0 0 1px rgba(10,132,255,0.35), 0 6px 18px -8px rgba(10,132,255,0.85), inset 0 1px 0 rgba(255,255,255,0.45)',
                }}
              >
                <Play className="h-4 w-4 shrink-0" strokeWidth={2.4} />
                <span className="truncate">{ru.focus.setup.start}</span>
              </motion.button>
            ) : (
              <>
                <motion.button
                  type="button"
                  onClick={handleToggle}
                  aria-label={toggleLabel}
                  whileTap={reduceMotion ? undefined : { scale: 0.94 }}
                  className="glass-soft inline-flex min-w-0 shrink items-center justify-center gap-1.5 rounded-full px-2.5 py-2.5 text-[12px] font-semibold text-[#0a84ff] transition-colors duration-200 hover:bg-white/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a84ff]/50 dark:text-[#6cb6ff] dark:hover:bg-white/15"
                >
                  {running ? (
                    <Pause className="h-4 w-4 shrink-0" strokeWidth={2.2} />
                  ) : (
                    <Play className="h-4 w-4 shrink-0" strokeWidth={2.2} />
                  )}
                  <span className="truncate">{toggleLabel}</span>
                </motion.button>

                <motion.button
                  type="button"
                  onClick={handleComplete}
                  title={ru.focus.complete}
                  aria-label={ru.focus.complete}
                  whileTap={reduceMotion ? undefined : { scale: 0.94 }}
                  className="inline-flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full px-2.5 py-2.5 text-[12px] font-semibold text-white transition-transform duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#30d158]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"
                  style={{
                    background:
                      'radial-gradient(120% 120% at 30% 20%, #5ee27f 0%, #30d158 55%, #1fae43 100%)',
                    boxShadow:
                      '0 0 0 1px rgba(48,209,88,0.35), 0 6px 18px -8px rgba(48,209,88,0.8), inset 0 1px 0 rgba(255,255,255,0.45)',
                  }}
                >
                  <Check className="h-4 w-4 shrink-0" strokeWidth={2.6} />
                  <span className="truncate">{ru.focus.complete}</span>
                </motion.button>
              </>
            )}
          </div>

          <motion.button
            type="button"
            onClick={handleClose}
            aria-label={ru.focus.cancel}
            title={ru.focus.cancel}
            whileTap={reduceMotion ? undefined : { scale: 0.9 }}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-black/40 transition-colors duration-200 hover:bg-[#ff453a]/12 hover:text-[#ff3b30] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff3b30]/40 dark:text-white/45 dark:hover:bg-[#ff453a]/20 dark:hover:text-[#ff6961]"
          >
            <X className="h-4 w-4" strokeWidth={2.4} />
          </motion.button>
        </div>

        <motion.p
          aria-hidden
          animate={{ opacity: showHint && !reduceMotion ? 0.7 : 0 }}
          transition={{ duration: 0.4 }}
          className="text-[11px] text-black/30 dark:text-white/25"
        >
          {ru.focus.closeHint}
        </motion.p>
      </motion.div>
    </motion.div>
  );
}
