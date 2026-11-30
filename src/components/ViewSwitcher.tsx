import { motion, useReducedMotion } from 'framer-motion';
import { ListTodo, ChartColumn } from 'lucide-react';
import { ru } from '../i18n/ru';
import type { AppView } from '../types';

const VIEWS: { id: AppView; label: string; icon: typeof ListTodo }[] = [
  { id: 'tasks', label: ru.views.tasks, icon: ListTodo },
  { id: 'analytics', label: ru.views.analytics, icon: ChartColumn },
];

interface ViewSwitcherProps {
  value: AppView;
  onChange: (view: AppView) => void;
}

/**
 * Segmented control between the task list and the analytics screen.
 *
 * Same visual language as `FilterTabs` (gliding pill via `layoutId`), but a
 * separate `layoutId` so both controls can animate independently.
 */
export function ViewSwitcher({ value, onChange }: ViewSwitcherProps) {
  const reduceMotion = useReducedMotion();

  return (
    <div
      role="tablist"
      aria-label={ru.views.ariaLabel}
      className="glass-soft mx-5 flex items-center gap-0.5 rounded-full p-1"
    >
      {VIEWS.map((view) => {
        const active = view.id === value;
        const Icon = view.icon;

        return (
          <button
            key={view.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(view.id)}
            className={[
              'relative z-10 flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-1.5',
              'text-[12.5px] font-medium transition-colors duration-200',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a84ff]/50',
              active
                ? 'text-black/80 dark:text-white'
                : 'text-black/45 hover:text-black/65 dark:text-white/45 dark:hover:text-white/70',
            ].join(' ')}
          >
            {active && (
              <motion.span
                layoutId="view-pill"
                transition={
                  reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 480, damping: 36 }
                }
                className="absolute inset-0 -z-10 rounded-full bg-white/90 shadow-[0_1px_2px_rgba(16,24,40,0.12),0_4px_10px_-6px_rgba(16,24,40,0.35)] dark:bg-white/18 dark:shadow-[0_1px_0_rgba(255,255,255,0.14)_inset,0_6px_14px_-8px_rgba(0,0,0,0.8)]"
              />
            )}
            <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={2.1} />
            {view.label}
          </button>
        );
      })}
    </div>
  );
}
