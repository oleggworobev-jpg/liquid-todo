'use strict';

/**
 * Screenshot harness for the README.
 *
 * Loads the production build (dist/) in Electron, answers the app's own IPC
 * channels from an in-memory store, and captures the screens the README shows.
 * Nothing here touches the real profile or the `electron-store` file.
 *
 *   npm run shots
 *
 * Animations are emulated as "reduced motion" before the app renders, so every
 * element is captured at its final frame instead of mid-spring.
 */

const { app, BrowserWindow, ipcMain } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const OUT = __dirname;

/* ------------------------------------------------------------------ */
/* Seed data                                                           */
/* ------------------------------------------------------------------ */
/**
 * Demo clock: the most recent Sunday, 18:40.
 *
 * Pinning it keeps the week chart full (Monday…Sunday) no matter when the
 * shots are taken, and keeps today's seeded sessions in the past instead of
 * silently dropping them. The renderer gets the same offset, so "Сегодня",
 * the day keys and the chart highlighting all agree.
 */
const DEMO_NOW = (() => {
  const date = new Date();
  date.setHours(18, 40, 0, 0);
  const weekday = date.getDay(); // 0 = Sunday
  date.setDate(date.getDate() - weekday);
  return date.getTime();
})();

/** Local timestamp `daysAgo` days back at the given wall-clock time. */
function at(daysAgo, hour, minute) {
  const date = new Date(DEMO_NOW);
  date.setDate(date.getDate() - daysAgo);
  date.setHours(hour, minute, 0, 0);
  return date.getTime();
}

function dayKey(timestamp) {
  const date = new Date(timestamp);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function task(id, title, completed, createdDaysAgo, completedDaysAgo, subtasks = []) {
  return {
    id,
    title,
    completed,
    createdAt: at(createdDaysAgo, 9, 0),
    completedAt: completed ? at(completedDaysAgo, 18, 30) : null,
    subtasks: subtasks.map(([sid, text, done]) => ({ id: sid, text, completed: done })),
  };
}

const tasks = [
  task('t1', 'Макет личного кабинета', false, 6, null, [
    ['s1', 'Главный экран', true],
    ['s2', 'Настройки профиля', true],
    ['s3', 'Экран оплаты', false],
  ]),
  task('t2', 'Разобрать входящие письма', false, 6, null),
  task('t3', 'Подготовить квартальный отчёт', false, 5, null),
  task('t4', 'Проверить сборку 1.0.2 на Windows', true, 8, 1),
  task('t5', 'Созвон с командой дизайна', false, 5, null),
  task('t6', 'Починить склейку сессий после полуночи', true, 12, 3),
  task('t7', 'Описать аналитику в README', true, 11, 2),
  task('t8', 'Прогулка и обед', false, 3, null),
];

/**
 * What the demo days look like: `[taskId, startHour, startMinute, minutes,
 * source]`. Day 0 is today; the table covers the four weeks the "Всё время"
 * chart spans, and day 0 keeps the task rows from looking abandoned.
 */
const dayPlans = [
  [
    ['t1', 9, 20, 50, 'pomodoro'],
    ['t1', 10, 25, 35, 'pomodoro'],
    ['t2', 11, 20, 25, 'pomodoro'],
    ['t3', 12, 15, 45, 'pomodoro'],
    ['t1', 14, 10, 55, 'pomodoro'],
    ['t5', 15, 40, 30, 'manual'],
  ],
  [
    ['t4', 10, 0, 60, 'pomodoro'],
    ['t6', 12, 30, 45, 'pomodoro'],
    ['t1', 15, 0, 40, 'pomodoro'],
    ['t5', 17, 30, 20, 'manual'],
  ],
  [
    ['t2', 9, 45, 30, 'pomodoro'],
    ['t6', 11, 0, 70, 'manual'],
    ['t3', 14, 15, 45, 'manual'],
    ['t1', 16, 0, 25, 'manual'],
  ],
  [
    ['t7', 10, 15, 40, 'manual'],
    ['t6', 13, 0, 55, 'manual'],
    ['t7', 16, 30, 25, 'manual'],
  ],
  [
    ['t2', 11, 0, 20, 'manual'],
    ['t6', 15, 30, 45, 'manual'],
    ['t5', 17, 0, 30, 'manual'],
  ],
  [
    ['t1', 12, 0, 25, 'manual'],
    ['t3', 16, 0, 40, 'manual'],
  ],
  [['t1', 10, 0, 70, 'manual']],
  [
    ['t3', 9, 30, 50, 'manual'],
    ['t1', 11, 30, 30, 'manual'],
    ['t2', 14, 0, 35, 'manual'],
    ['t5', 16, 30, 25, 'manual'],
  ],
  [
    ['t6', 10, 0, 40, 'manual'],
    ['t3', 13, 30, 60, 'manual'],
    ['t1', 15, 30, 30, 'manual'],
  ],
  [
    ['t7', 11, 0, 45, 'manual'],
    ['t2', 15, 0, 30, 'manual'],
  ],
  [
    ['t1', 9, 15, 75, 'manual'],
    ['t5', 14, 0, 40, 'manual'],
    ['t3', 16, 0, 20, 'manual'],
  ],
  [['t6', 12, 30, 45, 'manual']],
  [
    ['t2', 10, 30, 30, 'manual'],
    ['t1', 13, 0, 50, 'manual'],
    ['t7', 15, 30, 35, 'manual'],
  ],
  [
    ['t3', 9, 45, 45, 'manual'],
    ['t6', 12, 0, 60, 'manual'],
    ['t2', 15, 0, 25, 'manual'],
  ],
  [
    ['t7', 11, 15, 40, 'manual'],
    ['t1', 14, 30, 45, 'manual'],
  ],
  [
    ['t5', 10, 0, 30, 'manual'],
    ['t3', 13, 0, 55, 'manual'],
    ['t6', 16, 0, 35, 'manual'],
  ],
  [['t1', 12, 30, 60, 'manual']],
  [
    ['t2', 9, 30, 35, 'manual'],
    ['t7', 11, 30, 30, 'manual'],
    ['t3', 14, 30, 65, 'manual'],
  ],
  [
    ['t1', 10, 30, 40, 'manual'],
    ['t6', 13, 30, 45, 'manual'],
    ['t5', 16, 0, 25, 'manual'],
  ],
  [
    ['t3', 11, 0, 50, 'manual'],
    ['t2', 15, 0, 30, 'manual'],
  ],
  [
    ['t1', 9, 45, 60, 'manual'],
    ['t7', 13, 0, 35, 'manual'],
  ],
  [['t6', 12, 0, 40, 'manual']],
];

/** The demo must never invent time that has not happened yet. */
const CUTOFF = DEMO_NOW;

const sessions = [];
dayPlans.forEach((plan, daysAgo) => {
  for (const [taskId, hour, minute, minutes, source] of plan) {
    const startedAt = at(daysAgo, hour, minute);
    const durationMs = minutes * 60_000;
    if (startedAt + durationMs > CUTOFF) continue;
    sessions.push({
      id: `s-${daysAgo}-${taskId}-${hour}${minute}`,
      taskId,
      taskTitle: tasks.find((item) => item.id === taskId).title,
      dayKey: dayKey(startedAt),
      startedAt,
      endedAt: startedAt + durationMs,
      durationMs,
      source,
    });
  }
});

const completions = [
  ['t4', 1, 16, 20],
  ['t6', 3, 18, 10],
  ['t7', 2, 19, 5],
  ['t6', 9, 17, 0],
  ['t7', 8, 18, 30],
]
  .map(([taskId, daysAgo, hour, minute]) => {
    const timestamp = at(daysAgo, hour, minute);
    return {
      id: `c-${daysAgo}-${taskId}`,
      taskId,
      taskTitle: tasks.find((item) => item.id === taskId).title,
      at: timestamp,
      dayKey: dayKey(timestamp),
    };
  })
  .filter((record) => record.at <= CUTOFF);

/* ------------------------------------------------------------------ */
/* In-memory store, served over the app's own IPC channels              */
/* ------------------------------------------------------------------ */
const state = {
  tasks,
  history: { sessions, completions, version: 1 },
  theme: 'light',
  activeSession: null,
  windowBounds: { width: 480, height: 720 },
};

ipcMain.handle('store:get', (_event, key) => state[key]);
ipcMain.handle('store:set', (_event, key, value) => {
  state[key] = value;
  return true;
});
ipcMain.handle('theme:get', () => ({ preference: state.theme, system: state.theme }));
ipcMain.handle('theme:set', (_event, preference) => {
  state.theme = preference;
  return preference;
});
ipcMain.handle('window-is-maximized', () => false);
ipcMain.on('window-close', () => {});
ipcMain.on('window-minimize', () => {});
ipcMain.on('window-maximize', () => {});

/* ------------------------------------------------------------------ */
/* Shots                                                               */
/* ------------------------------------------------------------------ */
const SHOTS = [
  { file: 'light-tasks', theme: 'light', view: 'tasks' },
  { file: 'dark-tasks', theme: 'dark', view: 'tasks' },
  { file: 'light-analytics', theme: 'light', view: 'analytics', period: 'month', height: 860 },
  { file: 'dark-analytics', theme: 'dark', view: 'analytics', period: 'month', height: 860 },
  { file: 'dark-focus', theme: 'dark', view: 'tasks', focus: true },
  { file: 'light', theme: 'light', view: 'tasks', empty: true },
];

const PERIOD_LABELS = { today: 'Сегодня', week: 'Неделя', month: 'Месяц', all: 'Всё время' };

app.disableHardwareAcceleration();
app.commandLine.appendSwitch('force-device-scale-factor', '1');
app.commandLine.appendSwitch('force-color-profile', 'srgb');

// The harness closes one window per shot, so the default "quit on last window"
// behaviour would end the run after the first capture.
app.on('window-all-closed', () => {});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Click a tab by its visible label; returns whether it was found. */
function clickTab(win, label) {
  return win.webContents.executeJavaScript(`
    (() => {
      const tab = [...document.querySelectorAll('[role="tab"]')]
        .find((node) => node.textContent.trim() === ${JSON.stringify(label)});
      tab?.click();
      return Boolean(tab);
    })()
  `);
}

/** Wait until the renderer has something matching `selector`. */
async function waitFor(win, selector, timeout = 8000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const found = await win.webContents.executeJavaScript(
      `Boolean(document.querySelector(${JSON.stringify(selector)}))`,
    );
    if (found) return true;
    await sleep(100);
  }
  return false;
}

async function capture(shot) {
  state.theme = shot.theme;
  state.tasks = shot.empty ? [] : tasks;
  state.history = {
    sessions: shot.empty ? [] : sessions,
    completions: shot.empty ? [] : completions,
    version: 1,
  };

  const width = shot.width ?? 480;
  const height = shot.height ?? 720;

  const win = new BrowserWindow({
    width,
    height,
    // A hidden window throttles rAF, which can freeze layout mid-animation;
    // painting on screen keeps every frame final before the shot.
    show: true,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    maximizable: false,
    skipTaskbar: true,
    webPreferences: {
      preload: path.join(ROOT, 'electron', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false,
    },
  });

  await win.loadFile(path.join(ROOT, 'dist', 'index.html'));

  // `useReducedMotion` reads the media query on mount, so it has to be in place
  // before a reload — the first load above exists only to make CDP usable.
  win.webContents.debugger.attach('1.3');
  await win.webContents.debugger.sendCommand('Page.enable');
  await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
  });
  await win.webContents.debugger.sendCommand('Page.addScriptToEvaluateOnNewDocument', {
    source: `
      (() => {
        const offset = ${DEMO_NOW} - Date.now();
        const RealDate = Date;
        const realNow = RealDate.now;
        class ShiftedDate extends RealDate {
          constructor(...args) {
            if (args.length === 0) super(realNow.call(RealDate) + offset);
            else super(...args);
          }
          static now() {
            return realNow.call(RealDate) + offset;
          }
        }
        Object.setPrototypeOf(ShiftedDate, RealDate);
        globalThis.Date = ShiftedDate;
      })();
    `,
  });
  await win.loadFile(path.join(ROOT, 'dist', 'index.html'));

  // Hydration is async (store IPC); clicking before the rows exist does
  // nothing, since the list is still a spinner at that point.
  await waitFor(win, 'li[role="listitem"]');

  if (shot.focus) {
    const opened = await win.webContents.executeJavaScript(`
      (() => {
        const button = [...document.querySelectorAll('button[aria-label]')]
          .find((node) => node.getAttribute('aria-label').startsWith('Открыть таймер'));
        button?.click();
        return Boolean(button);
      })()
    `);
    await waitFor(win, '[role="dialog"]');
    console.log(`  focus overlay: ${opened}`);
    await sleep(400);
  }

  if (shot.view === 'analytics') {
    await clickTab(win, 'Аналитика');
    // The view swap goes through AnimatePresence(mode="wait"), so the period
    // tabs only exist after the analytics screen has committed.
    await sleep(400);
    if (shot.period) await clickTab(win, PERIOD_LABELS[shot.period]);
    await sleep(400);
  }

  await sleep(600);

  const image = await win.webContents.capturePage({ x: 0, y: 0, width, height });
  fs.writeFileSync(path.join(OUT, `${shot.file}.png`), image.toPNG());
  const size = image.getSize();
  console.log(`${shot.file}.png ${size.width}x${size.height}`);

  win.webContents.debugger.detach();
  win.destroy();
}

app.whenReady().then(async () => {
  try {
    for (const shot of SHOTS) await capture(shot);
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    app.quit();
  }
});
