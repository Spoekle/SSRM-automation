// App-wide logger. info/debug are dev-only; warn/error always reach the console.
const isDev = import.meta.env.DEV;
const noop = () => {};

const log = {
  info: isDev ? (...args: unknown[]) => console.log('[INFO]', ...args) : noop,
  debug: isDev ? (...args: unknown[]) => console.debug('[DEBUG]', ...args) : noop,
  warn: (...args: unknown[]) => console.warn('[WARN]', ...args),
  error: (...args: unknown[]) => console.error('[ERROR]', ...args),
};

export default log;
