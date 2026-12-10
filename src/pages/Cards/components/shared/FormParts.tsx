/**
 * Building blocks shared by the Map Card and Reweight Card forms.
 */

import type { ChangeEvent, ReactNode } from 'react';
import { FaCheck, FaCheckSquare, FaCloudUploadAlt, FaDownload, FaList, FaSort, FaSquare, FaSync, FaTimes } from 'react-icons/fa';
import { ACCENT, Accent, INPUT_CLASS, SECTION_CLASS, SECTION_TITLE_CLASS } from './accent';
import type { SortDirection } from './useBatchList';

export function Section({ title, icon, children, actions }: {
  title: ReactNode;
  icon?: ReactNode;
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <section className={SECTION_CLASS}>
      <div className="flex items-center justify-between gap-2 mb-4">
        <h2 className={SECTION_TITLE_CLASS}>
          {icon} {title}
        </h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

/** "Automatic input": pick a JSON export to switch the form into batch mode. */
export function JsonUploadBox({ label, accent, onFile, error }: {
  label: string;
  accent: Accent;
  onFile: (file: File) => void;
  error?: string | null;
}) {
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) onFile(file);
    event.target.value = ''; // allow picking the same file again
  };

  return (
    <Section title="Automatic Input" icon={<FaCloudUploadAlt />}>
      <label className="block mb-2 text-sm text-neutral-700 dark:text-neutral-300">{label}</label>
      <label
        className={`flex items-center justify-center w-full h-24 px-4 transition bg-white/50 dark:bg-neutral-900/50 border-2 border-dashed border-neutral-300 dark:border-neutral-700 rounded-xl cursor-pointer focus-within:ring-2 ${ACCENT[accent].focusRing} ${ACCENT[accent].dropHover}`}
      >
        <div className="flex flex-col items-center space-y-2">
          <FaCloudUploadAlt className={`${ACCENT[accent].icon} text-3xl`} />
          <span className="font-medium text-neutral-600 dark:text-neutral-300">Click to choose a JSON file</span>
        </div>
        <input type="file" accept=".json,application/json" onChange={handleChange} className="sr-only" />
      </label>
      {error && (
        <p className="mt-2 text-xs text-red-500" role="alert">
          {error}
        </p>
      )}
    </Section>
  );
}

/** Map ID input with a "Fetch star ratings" button. */
export function MapIdField({ mapId, onChange, onFetch, isFetching, foundName, accent }: {
  mapId: string;
  onChange: (id: string) => void;
  onFetch: () => void;
  isFetching: boolean;
  foundName?: string | null;
  accent: Accent;
}) {
  return (
    <div>
      <label htmlFor="card-form-map-id" className="block mb-1 text-sm text-neutral-700 dark:text-neutral-200 font-medium">
        Map ID
      </label>
      <div className="relative flex items-center">
        <input
          id="card-form-map-id"
          type="text"
          value={mapId}
          onChange={(e) => onChange(e.target.value)}
          placeholder="e.g. 3d56e"
          autoComplete="off"
          className={`${INPUT_CLASS} pr-24 ${ACCENT[accent].focusRing}`}
        />
        <button
          type="button"
          onClick={onFetch}
          disabled={isFetching || !mapId.trim()}
          title="Fetch the current star ratings from ScoreSaber"
          className={`absolute right-1.5 text-white px-3 py-1.5 text-xs font-medium rounded-md flex items-center gap-1.5 shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${ACCENT[accent].button}`}
        >
          {isFetching ? <FaSync className="animate-spin" /> : <FaDownload />}
          {isFetching ? 'Fetching…' : 'Fetch stars'}
        </button>
      </div>
      {foundName && (
        <p className="mt-2 text-xs bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 px-2 py-1 rounded inline-block border border-green-200 dark:border-green-800/50">
          Found: {foundName}
        </p>
      )}
    </div>
  );
}

/** Header of the batch list: title + count, optional extras, Select all and Clear. */
export function BatchListHeader({ title, count, allSelected, onToggleAll, onClear, accent, extra }: {
  title: string;
  count: number;
  allSelected: boolean;
  onToggleAll: () => void;
  onClear: () => void;
  accent: Accent;
  extra?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
      <h2 className={SECTION_TITLE_CLASS}>
        <FaList /> {title} ({count})
      </h2>
      <div className="flex items-center gap-2">
        {extra}
        <button
          type="button"
          onClick={onToggleAll}
          className="bg-white dark:bg-neutral-700 border border-neutral-200 dark:border-neutral-600 text-neutral-700 dark:text-neutral-200 px-3 py-1.5 text-xs font-medium rounded-lg flex items-center gap-1.5 hover:bg-neutral-50 dark:hover:bg-neutral-600 transition-colors"
        >
          {allSelected ? <FaCheckSquare className={ACCENT[accent].icon} /> : <FaSquare className="text-neutral-400" />}
          {allSelected ? 'Deselect all' : 'Select all'}
        </button>
        <button
          type="button"
          onClick={onClear}
          className="bg-red-50 dark:bg-red-900/10 text-red-600 dark:text-red-400 border border-red-100 dark:border-red-900/30 px-3 py-1.5 text-xs font-medium rounded-lg flex items-center gap-1.5 hover:bg-red-100 dark:hover:bg-red-900/20 transition-colors"
        >
          <FaTimes /> Clear list
        </button>
      </div>
    </div>
  );
}

export function SortBar<S extends string>({ options, sortBy, direction, onSort, accent }: {
  options: { key: S; label: string }[];
  sortBy: S;
  direction: SortDirection;
  onSort: (key: S) => void;
  accent: Accent;
}) {
  return (
    <div className="flex items-center gap-1.5 mb-4 pb-2 border-b border-neutral-200 dark:border-neutral-700 overflow-x-auto custom-scrollbar">
      <FaSort className="text-neutral-400 shrink-0" size={12} />
      <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wide mr-1 shrink-0">Sort:</span>
      {options.map(({ key, label }) => (
        <button
          key={key}
          type="button"
          onClick={() => onSort(key)}
          aria-pressed={sortBy === key}
          className={`px-3 py-1 text-xs rounded-full transition-all border whitespace-nowrap ${sortBy === key
            ? ACCENT[accent].chipActive
            : 'bg-white dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-700'
            }`}
        >
          {label} {sortBy === key && (direction === 'asc' ? '↑' : '↓')}
        </button>
      ))}
    </div>
  );
}

/** A clickable, keyboard-accessible list row with a checkbox. */
export function SelectableRow({ selected, onToggle, accent, children }: {
  selected: boolean;
  onToggle: () => void;
  accent: Accent;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={selected}
      onClick={onToggle}
      className={`w-full text-left p-2 rounded-lg border transition-colors select-none flex items-center gap-3 group ${selected
        ? ACCENT[accent].rowSelected
        : `bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 ${ACCENT[accent].rowHover}`
        }`}
    >
      <span
        className={`w-4 h-4 shrink-0 rounded flex items-center justify-center border ${selected
          ? ACCENT[accent].checkSelected
          : `bg-neutral-100 dark:bg-neutral-800 border-neutral-300 dark:border-neutral-600 text-transparent ${ACCENT[accent].checkHover}`
          }`}
      >
        <FaCheck size={8} />
      </span>
      <span className="flex-1 min-w-0">{children}</span>
    </button>
  );
}

/** Footer: Cancel + the main action for the current mode. */
export function FormFooter({ onCancel, accent, label, icon, disabled, onClick }: {
  onCancel: () => void;
  accent: Accent;
  label: string;
  icon: ReactNode;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <>
      <button
        type="button"
        onClick={onCancel}
        className="px-4 py-2 rounded-lg text-sm font-medium text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
      >
        Cancel
      </button>
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className={`px-6 py-2.5 text-sm rounded-lg shadow-lg font-semibold flex items-center gap-2 text-white transition-colors disabled:bg-neutral-300 disabled:text-neutral-500 disabled:shadow-none disabled:cursor-not-allowed ${ACCENT[accent].button} ${ACCENT[accent].buttonShadow}`}
      >
        {icon}
        {label}
      </button>
    </>
  );
}
