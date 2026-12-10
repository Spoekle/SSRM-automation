/**
 * Colour accents for the card forms. Tailwind only ships classes it can see
 * written out in full, so every variant is spelled out here.
 */

export type Accent = 'blue' | 'purple';

export const ACCENT = {
  blue: {
    icon: 'text-blue-500',
    focusRing: 'focus:ring-blue-500/50',
    dropHover: 'hover:border-blue-500 dark:hover:border-blue-400',
    button: 'bg-blue-500 hover:bg-blue-600',
    buttonShadow: 'shadow-blue-500/20',
    chipActive: 'bg-blue-500 border-blue-600 text-white shadow-sm',
    rowSelected: 'bg-blue-50/80 dark:bg-blue-900/10 border-blue-200 dark:border-blue-800',
    rowHover: 'hover:border-blue-300 dark:hover:border-blue-700',
    checkSelected: 'bg-blue-500 border-blue-600 text-white',
    checkHover: 'group-hover:border-blue-400',
    pill: 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20',
  },
  purple: {
    icon: 'text-purple-500',
    focusRing: 'focus:ring-purple-500/50',
    dropHover: 'hover:border-purple-500 dark:hover:border-purple-400',
    button: 'bg-purple-500 hover:bg-purple-600',
    buttonShadow: 'shadow-purple-500/20',
    chipActive: 'bg-purple-500 border-purple-600 text-white shadow-sm',
    rowSelected: 'bg-purple-50/80 dark:bg-purple-900/10 border-purple-200 dark:border-purple-800',
    rowHover: 'hover:border-purple-300 dark:hover:border-purple-700',
    checkSelected: 'bg-purple-500 border-purple-600 text-white',
    checkHover: 'group-hover:border-purple-400',
    pill: 'text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-900/20',
  },
} as const;

export const SECTION_CLASS =
  'bg-neutral-50/50 dark:bg-neutral-800/30 p-4 rounded-xl border border-neutral-200 dark:border-neutral-700/50 shadow-sm';

export const SECTION_TITLE_CLASS =
  'text-sm font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 flex items-center gap-2';

export const INPUT_CLASS =
  'w-full px-3 py-2 text-sm border bg-white dark:bg-neutral-900 border-neutral-300 dark:border-neutral-700 rounded-lg focus:outline-none focus:ring-2 dark:text-white transition-shadow';
