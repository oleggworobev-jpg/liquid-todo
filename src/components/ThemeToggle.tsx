import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { ru } from '../i18n/ru';
import type { ThemePreference } from '../types';
import { MonitorIcon, MoonIcon, SunIcon } from './Icons';

const LABELS: Record<ThemePreference, string> = {
  system: ru.theme.system,
  light: ru.theme.light,
  dark: ru.theme.dark,
};

/** A quiet, one-button theme switcher: system → light → dark → system. */
export function ThemeToggle({
  preference,
  onCycle,
}: {
  preference: ThemePreference;
  onCycle: () => void;
}) {
  // Pulse the icon once on change so the switch feels responsive.
  const [pulse, setPulse] = useState(0);
  useEffect(() => setPulse((n) => n + 1), [preference]);

  const Icon =
    preference === 'light' ? SunIcon : preference === 'dark' ? MoonIcon : MonitorIcon;

  return (
    <motion.button
      type="button"
      onClick={onCycle}
      aria-label={`${LABELS[preference]} — ${ru.theme.switch}`}
      title={LABELS[preference]}
      whileTap={{ scale: 0.9 }}
      className="glass-soft no-drag relative grid h-8 w-8 place-items-center rounded-full text-black/50 transition-colors duration-200 hover:text-black/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a84ff]/50 dark:text-white/55 dark:hover:text-white/90"
    >
      <motion.span
        key={pulse}
        initial={{ rotate: -35, scale: 0.6, opacity: 0 }}
        animate={{ rotate: 0, scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 380, damping: 22 }}
        className="grid place-items-center"
      >
        <Icon className="h-[15px] w-[15px]" />
      </motion.span>
    </motion.button>
  );
}
