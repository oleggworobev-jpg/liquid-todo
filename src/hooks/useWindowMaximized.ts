import { useEffect, useState } from 'react';
import { getWindowControls } from '../lib/window';

/**
 * Tracks the native maximize state of the Electron window.
 *
 * In a browser tab there is no window to maximize, so it always reports false.
 * The value is used to square the app's rounded corners while maximized —
 * otherwise the transparent Electron window would show gaps at the screen
 * edges.
 */
export function useWindowMaximized(): boolean {
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    const controls = getWindowControls();
    if (!controls) return;

    let cancelled = false;

    controls
      .isMaximized()
      .then((value) => {
        if (!cancelled) setMaximized(value);
      })
      .catch((error: unknown) => {
        console.warn('[window] cannot read maximize state', error);
      });

    const unsubscribe = controls.onMaximizedChange?.((value) => setMaximized(value));

    // Safety net for preload builds without the push channel: the window fires
    // `resize` on both maximize and restore.
    const onResize = () => {
      controls
        .isMaximized()
        .then((value) => setMaximized(value))
        .catch(() => undefined);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelled = true;
      unsubscribe?.();
      window.removeEventListener('resize', onResize);
    };
  }, []);

  return maximized;
}
