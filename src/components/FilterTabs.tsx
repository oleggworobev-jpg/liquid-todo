import { motion } from 'framer-motion';
import { ru } from '../i18n/ru';
import type { TaskFilter } from '../types';

const FILTERS: { id: TaskFilter; label: string }[] = [
  { id: 'all', label: ru.filters.all },
  { id: 'active', label: ru.filters.active },
  { id: 'completed', label: ru.filters.completed },
];

interface FilterTabsProps {
  value: TaskFilter;
  onChange: (filter: TaskFilter) => void;
  counts: Record<TaskFilter, number>;
}

/**
 * A macOS segmented control. The moving "pill" is a shared layout element,
 * so it glides between segments instead of cross-fading.
 */
export function FilterTabs({ value, onChange, counts }: FilterTabsProps) {
  return (
    <div
      role="tablist"
      aria-label={ru.filters.ariaLabel}
      className="glass-soft relative flex items-center gap-0.5 rounded-full p-1"
    >
      {FILTERS.map((filter) => {
        const active = filter.id === value;

        return (
          <button
            key={filter.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(filter.id)}
            className={[
              'relative z-10 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a84ff]/50',
              active
                ? 'text-black/80 dark:text-white'
                : 'text-black/45 hover:text-black/65 dark:text-white/45 dark:hover:text-white/70',
            ].join(' ')}
          >
            {active && (
              <motion.span
                layoutId="filter-pill"
                className="absolute inset-0 -z-10 rounded-full bg-white/90 shadow-[0_1px_2px_rgba(16,24,40,0.12),0_4px_10px_-6px_rgba(16,24,40,0.35)] dark:bg-white/18 dark:shadow-[0_1px_0_rgba(255,255,255,0.14)_inset,0_6px_14px_-8px_rgba(0,0,0,0.8)]"
                transition={{ type: 'spring', stiffness: 480, damping: 36 }}
              />
            )}
            {filter.label}
            <span
              className={[
                'tabular-nums text-[11px] transition-colors',
                active ? 'text-black/40 dark:text-white/50' : 'text-black/30 dark:text-white/30',
              ].join(' ')}
            >
              {counts[filter.id]}
            </span>
          </button>
        );
      })}
    </div>
  );
}
