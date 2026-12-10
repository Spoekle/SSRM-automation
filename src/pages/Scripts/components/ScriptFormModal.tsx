import React from 'react';
import { motion } from 'framer-motion';
import {
  FaCog,
  FaCalendarAlt,
  FaCloudUploadAlt,
  FaSyncAlt,
  FaTrash,
  FaCheck,
  FaRedo,
  FaFileAlt,
  FaDatabase
} from 'react-icons/fa';
import { SlideoutPanel } from '../../../components/ui';
import type { ParsedQualifiedData, ParsedReweightData } from '../../../types';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

interface ScriptFormModalProps {
  month: string;
  setMonth: (month: string) => void;
  qualifiedMaps: ParsedQualifiedData[];
  reweightMaps: ParsedReweightData[];
  isFetchingMaps: boolean;
  onFetchScoreSaberMaps: () => void;
  onQualifiedUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onReweightUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onClearQualified: () => void;
  onClearReweight: () => void;
  onReloadStorage: () => void;
  setFormModalOpen: (open: boolean) => void;
}

export const ScriptFormModal: React.FC<ScriptFormModalProps> = ({
  month,
  setMonth,
  qualifiedMaps,
  reweightMaps,
  isFetchingMaps,
  onFetchScoreSaberMaps,
  onQualifiedUpload,
  onReweightUpload,
  onClearQualified,
  onClearReweight,
  onReloadStorage,
  setFormModalOpen,
}) => {
  const buffCount = reweightMaps.filter(m => m.changeType === 'buff').length;
  const nerfCount = reweightMaps.filter(m => m.changeType === 'nerf').length;

  return (
    <SlideoutPanel
      onClose={() => setFormModalOpen(false)}
      title="Script Data & Configuration"
      subtitle="Set batch month and manage map datasets for script generation"
      icon={<FaCog className="text-teal-500" />}
      maxWidthClass="max-w-2xl lg:max-w-3xl"
      footerActions={
        <motion.button
          type="button"
          onClick={() => setFormModalOpen(false)}
          className="bg-teal-500 hover:bg-teal-600 text-white px-6 py-2.5 rounded-lg text-sm font-semibold flex items-center gap-2 shadow-lg shadow-teal-500/20 cursor-pointer"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
        >
          <FaCheck />
          <span>Apply & Save</span>
        </motion.button>
      }
    >
      {/* Batch Month Selection */}
      <div className="bg-neutral-50/50 dark:bg-neutral-800/30 p-4 rounded-xl border border-neutral-200 dark:border-neutral-700/50 shadow-sm space-y-3">
        <label className="text-xs font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-300 flex items-center gap-2">
          <FaCalendarAlt className="text-teal-500" />
          Batch Month
        </label>
        <select
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="w-full px-4 py-2.5 bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all text-neutral-800 dark:text-neutral-100"
        >
          {MONTHS.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
        <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
          Select the batch month referenced in all generated voice-over scripts.
        </p>
      </div>

      {/* Qualified Maps Dataset */}
      <div className="bg-neutral-50/50 dark:bg-neutral-800/30 p-4 rounded-xl border border-neutral-200 dark:border-neutral-700/50 shadow-sm space-y-3">
        <div className="flex justify-between items-center">
          <span className="text-xs font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-300 flex items-center gap-2">
            <FaFileAlt className="text-teal-500" />
            Qualified Maps Data
          </span>
          <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-teal-500/10 text-teal-600 dark:text-teal-400 border border-teal-500/20">
            {qualifiedMaps.length} loaded
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onFetchScoreSaberMaps}
            disabled={isFetchingMaps}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs rounded-xl shadow-sm transition-all disabled:opacity-50"
          >
            <FaSyncAlt size={12} className={isFetchingMaps ? 'animate-spin' : ''} />
            <span>Fetch ScoreSaber API</span>
          </button>

          <label className="flex-1 cursor-pointer inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-neutral-700 hover:bg-neutral-800 text-white font-semibold text-xs rounded-xl shadow-sm transition-all">
            <FaCloudUploadAlt size={14} />
            <span>Upload Qualified JSON</span>
            <input
              type="file"
              accept=".json"
              onChange={onQualifiedUpload}
              className="hidden"
            />
          </label>

          {qualifiedMaps.length > 0 && (
            <button
              type="button"
              onClick={onClearQualified}
              className="p-2 text-neutral-400 hover:text-red-500 hover:bg-red-500/10 rounded-xl transition-colors"
              title="Clear Qualified Data"
            >
              <FaTrash size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Reweighted Maps Dataset */}
      <div className="bg-neutral-50/50 dark:bg-neutral-800/30 p-4 rounded-xl border border-neutral-200 dark:border-neutral-700/50 shadow-sm space-y-3">
        <div className="flex justify-between items-center">
          <span className="text-xs font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-300 flex items-center gap-2">
            <FaDatabase className="text-teal-500" />
            Reweighted Maps Data
          </span>
          <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-teal-500/10 text-teal-600 dark:text-teal-400 border border-teal-500/20">
            {reweightMaps.length} loaded ({buffCount} buffs / {nerfCount} nerfs)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <label className="flex-1 cursor-pointer inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-neutral-700 hover:bg-neutral-800 text-white font-semibold text-xs rounded-xl shadow-sm transition-all">
            <FaCloudUploadAlt size={14} />
            <span>Upload Reweight JSON</span>
            <input
              type="file"
              accept=".json"
              onChange={onReweightUpload}
              className="hidden"
            />
          </label>

          {reweightMaps.length > 0 && (
            <button
              type="button"
              onClick={onClearReweight}
              className="p-2 text-neutral-400 hover:text-red-500 hover:bg-red-500/10 rounded-xl transition-colors"
              title="Clear Reweight Data"
            >
              <FaTrash size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Quick Reload Storage */}
      <div className="flex items-center justify-between pt-1">
        <button
          type="button"
          onClick={onReloadStorage}
          className="inline-flex items-center gap-2 px-3.5 py-2 bg-neutral-200/70 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-300 dark:hover:bg-neutral-700 font-medium text-xs rounded-xl transition-all"
        >
          <FaRedo size={11} />
          <span>Reload Saved Storage</span>
        </button>
      </div>
    </SlideoutPanel>
  );
};
