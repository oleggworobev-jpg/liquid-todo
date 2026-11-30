/**
 * Tiny persistence layer.
 *
 * Inside Electron we talk to `electron-store` through the preload bridge.
 * In a plain browser (e.g. `vite` opened directly) we transparently fall back
 * to LocalStorage, so the exact same UI works in both environments.
 */
const isElectron = typeof window !== 'undefined' && Boolean(window.desktop?.isElectron);

export async function readStore<T>(key: string, fallback: T): Promise<T> {
  try {
    if (isElectron) {
      const value = await window.desktop!.store.get<T>(key);
      return value === undefined ? fallback : value;
    }
    const raw = window.localStorage.getItem(key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch (error) {
    console.warn(`[storage] failed to read "${key}"`, error);
    return fallback;
  }
}

export async function writeStore<T>(key: string, value: T): Promise<void> {
  try {
    if (isElectron) {
      await window.desktop!.store.set(key, value);
      return;
    }
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.warn(`[storage] failed to write "${key}"`, error);
  }
}

export { isElectron };
