/// <reference types="vite/client" />

import type { ResolvedTheme, ThemePreference } from './types';

interface DesktopWindowBridge {
  minimize: () => void;
  close: () => void;
  toggleMaximize: () => void;
  maximize: () => void;
  isMaximized: () => Promise<boolean>;
  onMaximizedChange: (callback: (maximized: boolean) => void) => () => void;
}

interface DesktopBridge {
  isElectron: boolean;
  platform: string;
  window: DesktopWindowBridge;
  store: {
    get: <T>(key: string) => Promise<T | undefined>;
    set: <T>(key: string, value: T) => Promise<boolean>;
  };
  theme: {
    get: () => Promise<{ preference: ThemePreference; system: ResolvedTheme }>;
    set: (preference: ThemePreference) => Promise<ResolvedTheme>;
    onSystemChange: (callback: (mode: ResolvedTheme) => void) => () => void;
  };
}

/** The conventional `window.electronAPI` surface used by the title bar. */
interface ElectronAPI {
  window: {
    minimize: () => void;
    maximize: () => void;
    close: () => void;
  };
}

declare global {
  interface Window {
    desktop?: DesktopBridge;
    electronAPI?: ElectronAPI;
  }
}

export {};
