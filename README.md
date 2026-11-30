# Liquid Todo

A minimal task manager with an Apple "Liquid Glass" look, built with Electron,
React 19, TypeScript and Tailwind CSS v4.

![Liquid Todo in light mode](preview/light-tasks.png)

| Empty state | Dark mode |
| --- | --- |
| ![Empty state](preview/light.png) | ![Dark mode](preview/dark-tasks.png) |

## Features

- **Frosted glass shell** — a transparent, frameless window with a rounded
  glass card, drifting aurora blobs and layered specular highlights.
- **Liquid checkbox** — the tick is stroke-drawn while a blue "liquid" fills
  the glass vial with a springy, physical feel.
- **Tasks that behave** — add with `Enter`, double-click to rename in place,
  drag to reorder (dnd-kit), delete on hover, clear completed in one click.
- **Filters** — All / Active / Completed with live counts and a sliding
  segmented-control pill.
- **Three-way theme** — system, light and dark, cycled from the toolbar and
  persisted; the OS preference is followed live in `system` mode.
- **Persistent** — tasks, theme and window bounds survive restarts via
  `electron-store`; in a plain browser the same code falls back to LocalStorage.
- **Accessible** — real buttons and checkboxes, ARIA labels and roles, visible
  focus rings, and `prefers-reduced-motion` support.
- **Keyboard reordering** — focus the grip handle, press `Space` to lift the
  row, move it with the arrow keys and press `Space` again to drop it
  (`Escape` cancels).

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
  hooks/         useTasks (CRUD + persistence), useTheme
  lib/           storage bridge, task helpers
  index.css      Tailwind theme tokens and the glass utilities
build/           app icons for electron-builder
preview/         reference screenshots
```

## Design notes

The renderer never touches Node. Everything goes through the small
`window.desktop` bridge exposed in `electron/preload.js`, and the store is
read/written through `src/lib/storage.ts`, which transparently swaps in
LocalStorage when the app is opened in a normal browser.

dnd-kit owns the transform on each task row, so entrance/exit animations live
on an inner card instead — otherwise the two would fight over `transform`.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite + Electron in watch mode |
| `npm run build` | Type-check with `tsc --noEmit`, then build to `dist/` |
| `npm start` | Build and run the packaged-style app |
| `npm run dist` | Build installers with electron-builder |

## License

MIT
