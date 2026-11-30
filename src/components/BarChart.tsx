import { motion, useReducedMotion } from 'framer-motion';
import { ru } from '../i18n/ru';
import type { Bucket } from '../lib/analytics';
import { formatDurationAxis } from '../lib/time';

export type ChartMetric = 'time' | 'completed';

interface BarChartProps {
  buckets: Bucket[];
  metric: ChartMetric;
  onMetricChange: (metric: ChartMetric) => void;
  /** Bucket key of "now": highlighted, so future days stay unpainted. */
  highlightKey?: string;
}

const HEIGHT = 116;

/**
 * Lightweight bar chart drawn with plain divs.
 *
 * Buckets already arrive pre-labelled and pre-counted, so this component only
 * scales and paints — no date logic here, which keeps it honest for hourly,
 * daily and monthly granularities alike. Labels are thinned out so a 31-day
 * month never turns into a smear of overlapping text.
 */
export function BarChart({ buckets, metric, onMetricChange, highlightKey }: BarChartProps) {
  const reduceMotion = useReducedMotion();

  const values = buckets.map((bucket) => (metric === 'time' ? bucket.timeMs : bucket.completed));
  const max = Math.max(1, ...values);
  const hasData = values.some((value) => value > 0);

  // Hourly buckets already blank most labels; thinning them again would leave
  // two ticks on a 24-hour axis. Only thin when every bucket carries a label.
  const labelsAreSparse = buckets.filter((bucket) => !bucket.label).length > buckets.length / 2;
  const labelStep = labelsAreSparse ? 1 : Math.max(1, Math.ceil(buckets.length / 7));

  const formatValue = (value: number) =>
    metric === 'time' ? formatDurationAxis(value) : String(value);

  return (
    <div className="glass-soft rounded-2xl px-3 pb-2.5 pt-3">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.07em] text-black/35 dark:text-white/40">
          {ru.analytics.chart.ariaLabel}
        </span>

        <div className="flex items-center gap-0.5 rounded-full bg-black/[0.05] p-0.5 dark:bg-white/[0.07]">
          {(
            [
              { id: 'time' as const, label: ru.analytics.chart.time },
              { id: 'completed' as const, label: ru.analytics.chart.tasks },
            ]
          ).map((option) => {
            const active = metric === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={active}
                onClick={() => onMetricChange(option.id)}
                className={[
                  'rounded-full px-2 py-[3px] text-[10.5px] font-semibold transition-colors duration-150',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a84ff]/45',
                  active
                    ? 'bg-white/90 text-black/70 shadow-[0_1px_2px_rgba(16,24,40,0.12)] dark:bg-white/18 dark:text-white/85'
                    : 'text-black/40 hover:text-black/60 dark:text-white/40 dark:hover:text-white/65',
                ].join(' ')}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {hasData ? (
        <div
          role="img"
          aria-label={buckets
            .filter((bucket) => (metric === 'time' ? bucket.timeMs > 0 : bucket.completed > 0))
            .map((bucket) => `${bucket.label || bucket.key}: ${formatValue(metric === 'time' ? bucket.timeMs : bucket.completed)}`)
            .join(', ')}
          className="flex items-end gap-[3px]"
          style={{ height: HEIGHT }}
        >
          {buckets.map((bucket, index) => {
            const value = metric === 'time' ? bucket.timeMs : bucket.completed;
            const ratio = value > 0 ? Math.max(0.06, value / max) : 0;
            const isCurrent = highlightKey === bucket.key;
            const isFuture = bucket.unit !== '' && bucket.unit > (highlightKey ?? '');

            return (
              <div
                key={bucket.key}
                className="group relative flex h-full min-w-0 flex-1 flex-col justify-end"
                title={`${bucket.label || bucket.key}: ${formatValue(value)}`}
              >
                <motion.div
                  initial={reduceMotion ? false : { height: 0, opacity: 0.4 }}
                  animate={{ height: `${ratio * 100}%`, opacity: 1 }}
                  transition={{
                    duration: reduceMotion ? 0 : 0.45,
                    delay: reduceMotion ? 0 : Math.min(index * 0.012, 0.25),
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="relative w-full overflow-hidden rounded-t-[3px]"
                  style={{
                    background: isCurrent
                      ? 'linear-gradient(180deg, #5aa9ff 0%, #0a84ff 100%)'
                      : 'linear-gradient(180deg, rgba(10,132,255,0.62) 0%, rgba(10,132,255,0.42) 100%)',
                    minHeight: value > 0 ? 3 : 0,
                    // Days that have not happened yet read as an empty slot,
                    // not as a zero-height bar.
                    opacity: isFuture ? 0.35 : 1,
                  }}
                >
                  <span aria-hidden className="absolute inset-0 bg-gradient-to-b from-white/35 to-transparent" />
                </motion.div>
              </div>
            );
          })}
        </div>
      ) : (
        <div
          className="flex items-center justify-center text-[12px] text-black/30 dark:text-white/30"
          style={{ height: HEIGHT }}
        >
          {ru.analytics.chart.empty}
        </div>
      )}

      <div className="mt-1.5 flex gap-[3px]">
        {buckets.map((bucket, index) => (
          <span
            key={bucket.key}
            className="min-w-0 flex-1 overflow-visible whitespace-nowrap text-center text-[9.5px] font-medium tabular-nums text-black/30 dark:text-white/30"
          >
            {index % labelStep === 0 || index === buckets.length - 1 ? bucket.label : ''}
          </span>
        ))}
      </div>
    </div>
  );
}
