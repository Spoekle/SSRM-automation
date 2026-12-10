// Which desktop OS the app runs on, read once from the webview's user agent.
const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : '';

export const isMac = /Macintosh|Mac OS X/i.test(userAgent);
export const isWindows = /Windows/i.test(userAgent);
