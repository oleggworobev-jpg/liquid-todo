import { motion, useReducedMotion } from 'framer-motion';
import { ChartColumn, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ru } from '../i18n/ru';
import type { Stats } from '../lib/analytics';
import {
  formatClock,
  formatDayHeading,
  formatDuration,
  formatDurationShort,
} from '../lib/time';
import type { AnalyticsPeriod, ManualTimeInput, Task, TaskSession } from '../types';
import { BarChart, type ChartMetric } from './BarChart';
import { ManualTimeSheet } from './ManualTimeSheet';

const PERIODS: AnalyticsPeriod[] = ['today', 'week', 'month', 'all'];

interface AnalyticsViewProps {
  stats: Stats;
  period: AnalyticsPeriod;
  tasks: Task[];
  /** Local day key of "now", refreshed by the tracker at midnight. */
  todayKey: string;
  onPeriodChange: (period: AnalyticsPeriod) => void;
  onAddManual: (input: ManualTimeInput) => void;
  onRemoveSession: (id: string) => void;
}

/**
 * Analytics screen: period totals, an activity chart, the heaviest tasks and
 * the raw journal. Everything is derived from the tracker's journal, so the
 * numbers here always match the badges in the task list.
 */
export function AnalyticsView({
  stats,
  period,
  tasks,
  todayKey,
  onPeriodChange,
  onAddManual,
  onRemoveSession,
}: AnalyticsViewProps) {
  const reduceMotion = useReducedMotion();
  const [metric, setMetric] = useState<ChartMetric>('time');
  const [sheetOpen, setSheetOpen] = useState(false);

  const hasContent = stats.timeMs > 0 || stats.completed > 0;

  // "Now" differs per granularity: an hour index for the daily view, a day key
  // for days, a month key for long ranges. Passing the wrong shape simply
  // highlights nothing.
  const highlightKey = useMemo(() => {
    if (stats.granularity === 'hour') return `h${new Date().getHours()}`;
    if (stats.granularity === 'month') return todayKey.slice(0, 7);
    return todayKey;
  }, [stats.granularity, todayKey]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Period switcher — same segmented-control language as the rest. */}
      <div
        role="tablist"
        aria-label={ru.analytics.periods.ariaLabel}
        className="mx-4 flex items-center gap-0.5 rounded-full bg-black/[0.05] p-0.5 dark:bg-white/[0.07]"
      >
        {PERIODS.map((value) => {
          const active = value === period;
          return (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onPeriodChange(value)}
              className={[
                'relative z-10 flex-1 rounded-full px-2 py-[5px] text-[11.5px] font-semibold transition-colors duration-200',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a84ff]/45',
                active
                  ? 'text-black/75 dark:text-white/90'
                  : 'text-black/40 hover:text-black/60 dark:text-white/40 dark:hover:text-white/65',
              ].join(' ')}
            >
              {active && (
                <motion.span
                  layoutId="period-pill"
                  transition={
                    reduceMotion
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 480, damping: 36 }
                  }
                  className="absolute inset-0 -z-10 rounded-full bg-white/90 shadow-[0_1px_2px_rgba(16,24,40,0.12)] dark:bg-white/18"
                />
              )}
              {ru.analytics.periods[value]}
            </button>
          );
        })}
      </div>

      <div className="scrollbar-glass mt-3 flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-4 pb-3">
        {/* Hero cards */}
        <div className="grid grid-cols-3 gap-2">
          <StatCard
            label={ru.analytics.cards.time}
            value={stats.timeMs > 0 ? formatDuration(stats.timeMs) : ru.analytics.cards.noTime}
            accent
            delay={0}
          />
          <StatCard
            label={ru.analytics.cards.completed}
            value={String(stats.completed)}
            delay={0.04}
          />
          <StatCard
            label={ru.analytics.cards.avg}
            value={stats.avgPerTaskMs ? formatDurationShort(stats.avgPerTaskMs) : '—'}
            delay={0.08}
          />
        </div>

        {period !== 'today' && (
          <p className="px-1 text-[11px] font-medium text-black/35 dark:text-white/35">
            {ru.analytics.cards.days}:{' '}
            {ru.analytics.cards.daysUnit(stats.activeDays, stats.activeDaysTotal)}
          </p>
        )}

        <BarChart
          buckets={stats.buckets}
          metric={metric}
          onMetricChange={setMetric}
          highlightKey={highlightKey}
        />

        {hasContent ? (
          <>
            {/* Top tasks */}
            {stats.topTasks.length > 0 && (
              <section className="glass-soft rounded-2xl px-3 py-3">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.07em] text-black/35 dark:text-white/40">
                  {ru.analytics.top.title}
                </h3>
                <ul className="mt-2 flex flex-col gap-2">
                  {stats.topTasks.map((entry) => (
                    <li key={entry.taskId} className="flex flex-col gap-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="min-w-0 truncate text-[12.5px] text-black/75 dark:text-white/80">
                          {entry.title}
                        </span>
                        <span className="shrink-0 text-[11.5px] font-medium tabular-nums text-black/45 dark:text-white/45">
                          {formatDurationShort(entry.timeMs)}
                        </span>
                      </div>
                      <div className="h-1 overflow-hidden rounded-full bg-black/[0.07] dark:bg-white/[0.09]">
                        <motion.div
                          initial={reduceMotion ? false : { width: 0 }}
                          animate={{ width: `${Math.max(2, entry.share * 100)}%` }}
                          transition={{
                            duration: reduceMotion ? 0 : 0.5,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className="h-full rounded-full"
                          style={{
                            background: 'linear-gradient(90deg, #5aa9ff 0%, #0a84ff 100%)',
                          }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Journal */}
            <section className="glass-soft mb-1 rounded-2xl px-3 py-3">
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.07em] text-black/35 dark:text-white/40">
                {ru.analytics.journal.title}
              </h3>

              <div className="mt-2 flex flex-col gap-3">
                {stats.journal.map((day) => (
                  <div key={day.dayKey} className="flex flex-col gap-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[11px] font-semibold text-black/55 dark:text-white/60">
                        {formatDayHeading(day.dayKey, todayKey)}
                      </span>
                      <span className="text-[10.5px] tabular-nums text-black/30 dark:text-white/30">
                        {ru.analytics.journal.daySummary(
                          formatDurationShort(day.timeMs),
                          day.completed,
                        )}
                      </span>
                    </div>

                    {day.sessions.length > 0 && (
                      <ul className="flex flex-col gap-0.5">
                        {day.sessions.map((session) => (
                          <JournalRow
                            key={session.id}
                            session={session}
                            // The in-flight pomodoro is not in the stored journal
                            // yet, so offering "delete" there would do nothing.
                            onRemove={
                              session.id.startsWith('live:')
                                ? undefined
                                : () => onRemoveSession(session.id)
                            }
                          />
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </>
        ) : (
          <EmptyAnalytics onAdd={() => setSheetOpen(true)} />
        )}
      </div>

      {/* Floating add-time button — the empty state carries its own CTA. */}
      {hasContent && (
        <div className="flex justify-center px-4 pb-2 pt-1">
          <motion.button
            type="button"
            onClick={() => setSheetOpen(true)}
            whileTap={reduceMotion ? undefined : { scale: 0.96 }}
            className="glass-soft inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[12.5px] font-semibold text-[#0a84ff] transition-colors hover:bg-white/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a84ff]/50 dark:text-[#6cb6ff] dark:hover:bg-white/15"
          >
            <Plus className="h-4 w-4" strokeWidth={2.4} />
            {ru.analytics.addTime}
          </motion.button>
        </div>
      )}

      <ManualTimeSheet
        open={sheetOpen}
        tasks={tasks}
        defaultTaskId={null}
        onClose={() => setSheetOpen(false)}
        onSubmit={onAddManual}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Pieces                                                              */
/* ------------------------------------------------------------------ */

function StatCard({
  label,
  value,
  accent = false,
  delay,
}: {
  label: string;
  value: string;
  accent?: boolean;
  delay: number;
}) {
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.35, delay: reduceMotion ? 0 : delay }}
      className="glass-soft flex min-w-0 flex-col gap-1 rounded-2xl px-2.5 py-2.5"
    >
      <span
        className={[
          'text-[15px] font-bold leading-tight tracking-[-0.02em] tabular-nums',
          accent ? 'text-[#0a84ff] dark:text-[#6cb6ff]' : 'text-black/80 dark:text-white/85',
        ].join(' ')}
      >
        {value}
      </span>
      <span className="text-[10px] font-medium uppercase leading-tight tracking-[0.04em] text-black/35 dark:text-white/35">
        {label}
      </span>
    </motion.div>
  );
}

function JournalRow({ session, onRemove }: { session: TaskSession; onRemove?: () => void }) {
  const reduceMotion = useReducedMotion();
  const isManual = session.source === 'manual';
  const isLive = session.id.startsWith('live:');

  return (
    <motion.li
      layout
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      className="group flex items-center gap-2 rounded-lg px-1 py-1 transition-colors hover:bg-black/[0.035] dark:hover:bg-white/[0.05]"
    >
      <span className="w-[68px] shrink-0 text-[10.5px] tabular-nums text-black/35 dark:text-white/30">
        {isManual
          ? ru.analytics.journal.manual
          : `${formatClock(session.startedAt)}–${formatClock(session.endedAt)}`}
      </span>

      <span className="min-w-0 flex-1 truncate text-[12px] text-black/70 dark:text-white/75">
        {session.taskTitle}
        {isLive && (
          <span className="ml-1.5 text-[10px] font-semibold uppercase tracking-[0.05em] text-[#0a84ff]/70 dark:text-[#6cb6ff]/70">
            {ru.analytics.journal.live}
          </span>
        )}
      </span>

      <span className="shrink-0 text-[11px] font-medium tabular-nums text-black/45 dark:text-white/45">
        {formatDurationShort(session.durationMs)}
      </span>

      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={ru.analytics.journal.remove(session.taskTitle)}
          className="grid h-5 w-5 shrink-0 place-items-center rounded-full text-black/25 opacity-0 transition-all hover:bg-[#ff453a]/12 hover:text-[#ff3b30] focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff3b30]/40 group-hover:opacity-100 dark:text-white/25 dark:hover:bg-[#ff453a]/20 dark:hover:text-[#ff6961]"
        >
          <Trash2 className="h-3 w-3" strokeWidth={2.2} />
        </button>
      )}
    </motion.li>
  );
}

function EmptyAnalytics({ onAdd }: { onAdd: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="flex flex-1 flex-col items-center justify-center gap-4 px-6 pb-8 text-center"
    >
      <div className="glass grid h-16 w-16 place-items-center rounded-3xl">
        <ChartColumn className="h-7 w-7 text-black/45 dark:text-white/50" strokeWidth={1.8} />
      </div>

      <div className="space-y-1.5">
        <p className="text-[15px] font-semibold text-black/70 dark:text-white/80">
          {ru.analytics.emptyTitle}
        </p>
        <p className="mx-auto max-w-[17rem] text-[13px] leading-relaxed text-black/40 dark:text-white/40">
          {ru.analytics.emptyHint}
        </p>
      </div>

      <button
        type="button"
        onClick={onAdd}
        className="glass-soft inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-medium text-[#0a84ff] transition-transform duration-200 hover:scale-[1.03] active:scale-95"
      >
        <Plus className="h-3.5 w-3.5" strokeWidth={2.4} />
        {ru.analytics.addTime}
      </button>
    </motion.div>
  );
}
