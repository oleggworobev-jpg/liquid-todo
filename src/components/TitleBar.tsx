import { motion, useReducedMotion } from 'framer-motion';
import { useCallback } from 'react';
import { useWindowMaximized } from '../hooks/useWindowMaximized';
import { ru } from '../i18n/ru';
import { getWindowControls } from '../lib/window';
import {
  WindowCloseIcon,
  WindowMaximizeIcon,
  WindowMinimizeIcon,
  WindowRestoreIcon,
} from './Icons';

/**
 * Windows-style caption buttons in the top-right corner.
 *
 * The strip itself is a drag region; only the three buttons opt out of it.
 * Glyphs are the native Windows shapes (hairline, square, cross), while the
 * surfaces stay glass: transparent by default, lightly frosted on hover, and
 * the familiar Windows red for close.
 *
 * Every click is logged and delegated to the preload bridge, so a missing
 * handler is immediately visible in both DevTools and the terminal:
 *
 *   renderer  TitleBar → window.desktop.window.*      (preload.js)
 *   main      ipcMain.on('window-close' | 'window-minimize' | 'window-maximize')
 */
export function TitleBar() {
  const reduceMotion = useReducedMotion();
  const maximized = useWindowMaximized();
  const controls = getWindowControls();

  const minimize = useCallback(() => {
    console.log('[titlebar] minimize →', Boolean(controls));
    controls?.minimize();
  }, [controls]);

  const toggleMaximize = useCallback(() => {
    console.log('[titlebar] maximize/restore →', Boolean(controls));
    controls?.toggleMaximize();
  }, [controls]);

  const close = useCallback(() => {
    console.log('[titlebar] close →', Boolean(controls));
    controls?.close();
  }, [controls]);

  const buttonBase =
    'no-drag relative grid h-full w-[46px] place-items-center text-black/55 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[#0a84ff]/60 dark:text-white/60';
  const neutralHover =
    'hover:bg-black/[0.06] active:bg-black/[0.11] dark:hover:bg-white/[0.09] dark:active:bg-white/[0.15]';

  return (
    <div className="drag-region relative flex h-10 shrink-0 items-stretch">
      {/* App name sits in the drag area on the left, like a window caption. */}
      <motion.span
        initial={reduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.15, duration: 0.4 }}
        className="pointer-events-none flex min-w-0 items-center gap-2 pl-4 pr-2 text-[11.5px] font-semibold uppercase tracking-[0.1em] text-black/35 dark:text-white/40"
      >
        <span
          aria-hidden
          className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#0a84ff]/70 shadow-[0_0_8px_rgba(10,132,255,0.7)]"
        />
        <span className="truncate">{ru.appName}</span>
      </motion.span>

      <span aria-hidden className="flex-1" />

      {controls ? (
        <div className="no-drag flex items-stretch">
          <button
            type="button"
            aria-label={ru.window.minimize}
            title={ru.window.minimize}
            onClick={minimize}
            className={`${buttonBase} ${neutralHover}`}
          >
            <WindowMinimizeIcon className="h-[11px] w-[11px]" />
          </button>

          <button
            type="button"
            aria-label={maximized ? ru.window.restore : ru.window.maximize}
            title={maximized ? ru.window.restore : ru.window.maximize}
            onClick={toggleMaximize}
            className={`${buttonBase} ${neutralHover}`}
          >
            {maximized ? (
              <WindowRestoreIcon className="h-[11px] w-[11px]" />
            ) : (
              <WindowMaximizeIcon className="h-[11px] w-[11px]" />
            )}
          </button>

          <button
            type="button"
            aria-label={ru.window.close}
            title={ru.window.close}
            onClick={close}
            className={`${buttonBase} hover:bg-[#c42b1c] hover:text-white active:bg-[#b12704] active:text-white dark:hover:bg-[#c42b1c] dark:hover:text-white dark:active:bg-[#b12704] dark:active:text-white`}
          >
            <WindowCloseIcon className="h-[11px] w-[11px]" />
          </button>
        </div>
      ) : (
        // Browser tab: the window chrome belongs to the browser.
        <span aria-hidden className="h-10 w-[138px]" />
      )}
    </div>
  );
}
