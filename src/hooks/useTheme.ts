import { useCallback, useEffect, useState } from 'react';
import { readStore, writeStore } from '../lib/storage';
import type { ResolvedTheme, ThemePreference } from '../types';

const THEME_KEY = 'theme';
const CYCLE: ThemePreference[] = ['system', 'light', 'dark'];

function systemTheme(): ResolvedTheme {
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

function applyTheme(theme: ResolvedTheme) {
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.style.colorScheme = theme;
}

export function useTheme() {
  const [preference, setPreference] = useState<ThemePreference>('system');
  const [system, setSystem] = useState<ResolvedTheme>(systemTheme);

  // Resolve the active theme: an explicit preference wins over the OS setting.
  const resolved: ResolvedTheme = preference === 'system' ? system : preference;

  useEffect(() => {
    applyTheme(resolved);
  }, [resolved]);

  // Hydrate from persisted storage on mount.
  useEffect(() => {
    let cancelled = false;

    (async () => {
      const saved = await readStore<ThemePreference>(THEME_KEY, 'system');
      if (!cancelled && CYCLE.includes(saved)) setPreference(saved);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // Keep in sync with the OS theme.
  useEffect(() => {
    if (!window.matchMedia) return;

    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event: MediaQueryListEvent) => {
      setSystem(event.matches ? 'dark' : 'light');
    };

    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  const setTheme = useCallback((next: ThemePreference) => {
    setPreference(next);
    void writeStore(THEME_KEY, next);
  }, []);

  const cycleTheme = useCallback(() => {
    setPreference((current) => {
      const next = CYCLE[(CYCLE.indexOf(current) + 1) % CYCLE.length];
      void writeStore(THEME_KEY, next);
      return next;
    });
  }, []);

  return { preference, resolved, setTheme, cycleTheme };
}
