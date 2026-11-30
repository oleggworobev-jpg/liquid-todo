'use strict';

const { contextBridge, ipcRenderer } = require('electron');

/**
 * Minimal, explicitly whitelisted bridge. The renderer never gets access to
 * Node or to arbitrary IPC channels.
 */
contextBridge.exposeInMainWorld('desktop', {
  isElectron: true,
  platform: process.platform,

  window: {
    minimize: () => ipcRenderer.send('window-minimize'),
    close: () => ipcRenderer.send('window-close'),
    toggleMaximize: () => ipcRenderer.send('window-maximize'),
    maximize: () => ipcRenderer.send('window-maximize'),
    isMaximized: () => ipcRenderer.invoke('window-is-maximized'),
    /**
     * Subscribe to native maximize/unmaximize. Returns an unsubscribe function
     * so React effects can clean up without leaking listeners.
     */
    onMaximizedChange: (callback) => {
      const listener = (_event, value) => callback(Boolean(value));
      ipcRenderer.on('window:maximized-changed', listener);
      return () => ipcRenderer.removeListener('window:maximized-changed', listener);
    },
  },

  store: {
    get: (key) => ipcRenderer.invoke('store:get', key),
    set: (key, value) => ipcRenderer.invoke('store:set', key, value),
  },

  theme: {
    get: () => ipcRenderer.invoke('theme:get'),
    set: (preference) => ipcRenderer.invoke('theme:set', preference),
    onSystemChange: (callback) => {
      const listener = (_event, mode) => callback(mode);
      ipcRenderer.on('theme:system-changed', listener);
      return () => ipcRenderer.removeListener('theme:system-changed', listener);
    },
  },
});

/**
 * `window.electronAPI` is the same bridge under the conventional name, so the
 * renderer can use either `window.desktop` or `window.electronAPI`.
 */
contextBridge.exposeInMainWorld('electronAPI', {
  window: {
    minimize: () => ipcRenderer.send('window-minimize'),
    maximize: () => ipcRenderer.send('window-maximize'),
    close: () => ipcRenderer.send('window-close'),
  },
});
