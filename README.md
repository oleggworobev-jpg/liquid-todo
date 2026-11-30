# Liquid Todo

A minimal task manager with an Apple "Liquid Glass" look, built with Electron,
React 19, TypeScript and Tailwind CSS v4.

| Tasks | Tasks in dark mode |
| --- | --- |
| ![Liquid Todo in light mode](preview/light-tasks.png) | ![Liquid Todo in dark mode](preview/dark-tasks.png) |

| Analytics | Analytics in dark mode |
| --- | --- |
| ![Time tracking analytics](preview/light-analytics.png) | ![Time tracking analytics in dark mode](preview/dark-analytics.png) |

| Focus timer | Empty state |
| --- | --- |
| ![Pomodoro focus timer](preview/dark-focus.png) | ![Empty state](preview/light.png) |

## Features

- **Frosted glass shell** — a transparent, frameless window with a rounded
  glass card, drifting aurora blobs and layered specular highlights.
- **Liquid checkbox** — the tick is stroke-drawn while a blue "liquid" fills
  the glass vial with a springy, physical feel.
- **Tasks that behave** — add with `Enter`, double-click to rename in place,
  drag to reorder (dnd-kit), delete on hover, clear completed in one click.
- **Filters** — All / Active / Completed with live counts and a sliding
  segmented-control pill.
- **Time tracking** — the pomodoro timer logs the work a task actually gets,
  and a read-only badge in the row shows the running total. In interval mode
  only the work phase counts; breaks and pauses produce no time.
- **Manual entries** — log time by hand on the analytics screen, either
  against an existing task or as a free-form note.
- **Analytics** — a separate tab with today/week/month/all-time periods,
  summary cards, an activity chart (daily buckets, monthly for long ranges),
  top tasks by time and the full session log.
- **Crash-safe journal** — the in-flight session is mirrored to disk every
  15 seconds, so a restart recovers the time until the last heartbeat instead
  of counting the downtime. Sessions are split at local midnight, so per-day
  totals stay exact.
- **Three-way theme** — system, light and dark, cycled from the toolbar and
  persisted; the OS preference is followed live in `system` mode.
- **Persistent** — tasks, theme and window bounds survive restarts via
  `electron-store`; in a plain browser the same code falls back to LocalStorage.
- **Accessible** — real buttons and checkboxes, ARIA labels and roles, visible
  focus rings, and `prefers-reduced-motion` support.
- **Keyboard reordering** — focus the grip handle, press `Space` to lift the
  row, move it with the arrow keys and press `Space` again to drop it
  (`Escape` cancels).

## Download

Grab the latest build from the
[releases page](https://github.com/oleggworobev-jpg/liquid-todo/releases/latest):

- `Liquid Todo-Setup-<version>-x64.exe` — installer
- `Liquid Todo-Portable-<version>-x64.exe` — no installation needed

The builds are not code-signed, so Windows SmartScreen may warn on first run
("More info" → "Run anyway").

## Getting started

```bash
npm install
```

```bash
npm run dev     # Vite dev server + Electron with hot reload
npm start       # production build, then run the app
npm run dist    # build an installer into ./release
```

`npm run dev` needs no extra setup: Vite starts on port 5173 and Electron is
launched once the server answers.

## Project layout

```
electron/
  main.js        window creation, IPC handlers, electron-store, theme sync
  preload.js     whitelisted contextBridge API (window.desktop)
src/
  App.tsx        layout and wiring
  components/    TitleBar, TaskInput, TaskList, TaskItem, GlassCheckbox, …
                 FocusTimer, AnalyticsView, BarChart, ManualTimeSheet, …
  hooks/         useTasks (CRUD + persistence), useTheme, useTracker (journal)
  lib/           storage bridge, task helpers, time/day keys, analytics, history
  index.css      Tailwind theme tokens and the glass utilities
build/           app icons for electron-builder
preview/         README screenshots and the capture harness (capture.js)
```

## Design notes

The renderer never touches Node. Everything goes through the small
`window.desktop` bridge exposed in `electron/preload.js`, and the store is
read/written through `src/lib/storage.ts`, which transparently swaps in
LocalStorage when the app is opened in a normal browser.

dnd-kit owns the transform on each task row, so entrance/exit animations live
on an inner card instead — otherwise the two would fight over `transform`.
That card also collapses its own height, padding and bottom margin on exit, so
removing rows never snaps the ones below; the row spacing therefore lives on
the card rather than in the list's `gap`.

There is no `trackedMs` on a task: the journal is the single source of truth,
so the row badge and the analytics screen are computed from the same records
and cannot drift apart.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite + Electron in watch mode |
| `npm run build` | Type-check with `tsc --noEmit`, then build to `dist/` |
| `npm start` | Build and run the packaged-style app |
| `npm run dist` | Build installers with electron-builder |
| `npm run shots` | Re-render the README screenshots into `preview/` |

## License

MIT
