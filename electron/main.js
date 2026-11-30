'use strict';

const { app, BrowserWindow, ipcMain, shell, nativeTheme } = require('electron');
const path = require('node:path');

/**
 * electron-store v8 is CommonJS, so it works directly from the main process.
 * Using a fixed `name` keeps the store in the userData folder.
 */
const Store = require('electron-store');

const store = new Store({
  name: 'liquid-todo',
  defaults: {
    tasks: [],
    theme: 'system',
    windowBounds: { width: 480, height: 720 },
    // In-flight pomodoro marker. `history` is deliberately left undefined: the
    // renderer treats "no history yet" as version 0 and backfills completions
    // from the tasks that already exist. A default here would skip that once.
    activeSession: null,
  },
});

/** @type {BrowserWindow | null} */
let mainWindow = null;

const isDev = !app.isPackaged && Boolean(process.env.VITE_DEV_SERVER_URL);

function createWindow() {
  const saved = store.get('windowBounds');

  mainWindow = new BrowserWindow({
    width: saved?.width ?? 480,
    height: saved?.height ?? 720,
    minWidth: 380,
    minHeight: 480,
    show: false,
    // No native title bar and no traffic lights: Windows controls live in the
    // renderer (TitleBar.tsx) and talk to the main process over IPC.
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: true,
    resizable: true,
    maximizable: true,
    minimizable: true,
    closable: true,
    fullscreenable: false,
    // On Windows/Linux these flags are required for `transparent` + `frame:false`
    // to keep working while still allowing resize and drag from the renderer.
    thickFrame: true,
    roundedCorners: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  // Keep the persisted window size in sync, debounced with a simple timer.
  let saveTimer = null;
  mainWindow.on('resize', () => {
    if (!mainWindow) return;
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      const [width, height] = mainWindow.getSize();
      store.set('windowBounds', { width, height });
    }, 400);
  });

  // Tell the renderer whenever the native maximize state changes, so the
  // Maximize/Restore glyph always matches the real window.
  const notifyMaximized = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.webContents.send('window:maximized-changed', mainWindow.isMaximized());
  };
  mainWindow.on('maximize', notifyMaximized);
  mainWindow.on('unmaximize', notifyMaximized);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Never navigate the app window away from its own content.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  if (isDev) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

/* ------------------------------------------------------------------ */
/* IPC: window controls (Windows caption buttons)                      */
/* ------------------------------------------------------------------ */
/**
 * The renderer can only reach the window through these four channels; they are
 * whitelisted in preload.js. `fromWebContents` (instead of the module-level
 * `mainWindow`) keeps every sender talking to its own window.
 *
 * Logging stays on both ends of the bridge: one line here, one in TitleBar.tsx.
 */
function windowFor(event) {
  const window = BrowserWindow.fromWebContents(event.sender);
  if (!window || window.isDestroyed()) return null;
  return window;
}

ipcMain.on('window-close', (event) => {
  console.log('[ipc] window-close');
  windowFor(event)?.close();
});

ipcMain.on('window-minimize', (event) => {
  console.log('[ipc] window-minimize');
  windowFor(event)?.minimize();
});

ipcMain.on('window-maximize', (event) => {
  console.log('[ipc] window-maximize');
  const window = windowFor(event);
  if (!window) return;
  if (window.isMaximized()) window.unmaximize();
  else window.maximize();
  // Notify right away as well: the native event can be coalesced.
  window.webContents.send('window:maximized-changed', window.isMaximized());
});

ipcMain.handle('window-is-maximized', (event) => {
  return windowFor(event)?.isMaximized() ?? false;
});

/* ------------------------------------------------------------------ */
/* IPC: persistence via electron-store                                 */
/* ------------------------------------------------------------------ */
ipcMain.handle('store:get', (_event, key) => store.get(key));
ipcMain.handle('store:set', (_event, key, value) => {
  store.set(key, value);
  return true;
});

/* ------------------------------------------------------------------ */
/* IPC: native theme                                                   */
/* ------------------------------------------------------------------ */
ipcMain.handle('theme:get', () => ({
  preference: store.get('theme', 'system'),
  system: nativeTheme.shouldUseDarkColors ? 'dark' : 'light',
}));

ipcMain.handle('theme:set', (_event, preference) => {
  store.set('theme', preference);
  // 'system' | 'light' | 'dark'
  nativeTheme.themeSource = preference;
  return nativeTheme.shouldUseDarkColors ? 'dark' : 'light';
});

nativeTheme.on('updated', () => {
  mainWindow?.webContents.send(
    'theme:system-changed',
    nativeTheme.shouldUseDarkColors ? 'dark' : 'light',
  );
});

/* ------------------------------------------------------------------ */
/* App lifecycle                                                       */
/* ------------------------------------------------------------------ */
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.whenReady().then(() => {
    nativeTheme.themeSource = store.get('theme', 'system');
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
