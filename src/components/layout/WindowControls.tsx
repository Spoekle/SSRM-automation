import { useEffect, useState } from 'react';
import { getCurrentWindow } from '@tauri-apps/api/window';

/**
 * Minimize / maximize / close buttons for Windows, where the app draws its own title bar
 * (decorations are turned off in tauri.windows.conf.json). macOS and Linux keep the native ones.
 */

const buttonBase =
  'no-drag h-8 w-10 flex items-center justify-center rounded-lg text-neutral-500 dark:text-neutral-400 transition-colors';
const buttonHover = 'hover:bg-neutral-300/60 dark:hover:bg-neutral-700/60 hover:text-neutral-900 dark:hover:text-neutral-100';

const iconProps = {
  width: 10,
  height: 10,
  viewBox: '0 0 10 10',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1,
  'aria-hidden': true,
} as const;

function WindowControls() {
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let cancelled = false;
    try {
      const appWindow = getCurrentWindow();
      const sync = () => appWindow.isMaximized().then((value) => !cancelled && setMaximized(value));
      sync();
      appWindow.onResized(sync).then((fn) => {
        if (cancelled) fn();
        else unlisten = fn;
      });
    } catch {
      // Not running inside Tauri
    }
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, []);

  const run = (action: 'minimize' | 'toggleMaximize' | 'close') => () => {
    getCurrentWindow()[action]().catch(() => {});
  };

  return (
    <div className="flex items-center gap-0.5 ml-1 pl-2 border-l border-neutral-300/60 dark:border-neutral-700/60">
      <button type="button" onClick={run('minimize')} className={`${buttonBase} ${buttonHover}`} aria-label="Minimize" title="Minimize">
        <svg {...iconProps}>
          <path d="M0 5.5h10" />
        </svg>
      </button>
      <button
        type="button"
        onClick={run('toggleMaximize')}
        className={`${buttonBase} ${buttonHover}`}
        aria-label={maximized ? 'Restore' : 'Maximize'}
        title={maximized ? 'Restore' : 'Maximize'}
      >
        {maximized ? (
          <svg {...iconProps}>
            <path d="M2.5 2.5V.5h7v7h-2" />
            <rect x="0.5" y="2.5" width="7" height="7" />
          </svg>
        ) : (
          <svg {...iconProps}>
            <rect x="0.5" y="0.5" width="9" height="9" />
          </svg>
        )}
      </button>
      <button
        type="button"
        onClick={run('close')}
        className={`${buttonBase} hover:bg-red-600 hover:text-white dark:hover:bg-red-600 dark:hover:text-white`}
        aria-label="Close"
        title="Close"
      >
        <svg {...iconProps}>
          <path d="M.5.5l9 9M9.5.5l-9 9" />
        </svg>
      </button>
    </div>
  );
}

export default WindowControls;
