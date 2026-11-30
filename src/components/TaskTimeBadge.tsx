import { Clock } from 'lucide-react';
import { motion } from 'framer-motion';
import { ru } from '../i18n/ru';
import { formatDuration, formatDurationShort } from '../lib/time';

interface TaskTimeBadgeProps {
  ms: number;
  running: boolean;
}

/**
 * Passive chip that shows how much work already went into a task.
 *
 * It only reads the journal, so it can never disagree with the analytics
 * screen. Nothing is rendered for untracked tasks, which keeps the row quiet
 * until tracking is actually used.
 */
export function TaskTimeBadge({ ms, running }: TaskTimeBadgeProps) {
  if (ms <= 0) return null;

  return (
    <motion.span
      layout
      initial={false}
      title={ru.task.timeTracked(formatDuration(ms))}
      aria-label={ru.task.timeTracked(formatDuration(ms))}
      className={[
        'flex shrink-0 items-center gap-1 self-center rounded-full px-1.5 py-0.5',
        'text-[11px] font-medium tabular-nums leading-none',
        running
          ? 'bg-[#0a84ff]/12 text-[#0a84ff] dark:bg-[#0a84ff]/22 dark:text-[#6cb6ff]'
          : 'bg-black/[0.055] text-black/45 dark:bg-white/[0.08] dark:text-white/45',
      ].join(' ')}
    >
      <Clock className="h-3 w-3" strokeWidth={2.2} />
      <span>{formatDurationShort(ms)}</span>
      {running && (
        <span aria-hidden className="h-1 w-1 animate-pulse rounded-full bg-current" />
      )}
    </motion.span>
  );
}
