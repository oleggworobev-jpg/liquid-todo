/**
 * One normalised view of the window-control bridge.
 *
 * `preload.js` exposes it as `window.desktop` (full surface) and, for
 * compatibility, as `window.electronAPI` (minimize/maximize/close only). This
 * module hides that difference so the UI never has to branch on which bridge
 * happened to load — and it reports clearly when neither one exists, which is
 * the only case where the caption buttons can do nothing.
 */
export interface WindowControls {
  minimize: () => void;
  toggleMaximize: () => void;
  close: () => void;
  isMaximized: () => Promise<boolean>;
  onMaximizedChange?: (callback: (maximized: boolean) => void) => () => void;
}

/** `null` in a plain browser tab, where the window is managed by the browser. */
export function getWindowControls(): WindowControls | null {
  if (typeof window === 'undefined') return null;

  const desktop = window.desktop;
  if (desktop?.window) {
    return {
      minimize: () => desktop.window.minimize(),
      toggleMaximize: () => desktop.window.toggleMaximize(),
      close: () => desktop.window.close(),
      isMaximized: () => desktop.window.isMaximized(),
      onMaximizedChange: desktop.window.onMaximizedChange,
    };
  }

  // Fallback: the minimal `window.electronAPI` bridge.
  const api = window.electronAPI;
  if (api?.window) {
    return {
      minimize: () => api.window.minimize(),
      toggleMaximize: () => api.window.maximize(),
      close: () => api.window.close(),
      isMaximized: async () => false,
    };
  }

  return null;
}
