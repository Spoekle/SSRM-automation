import React from 'react';
import { motion, type Variants } from 'framer-motion';
import {
  FaScroll,
  FaFileAlt,
  FaVideo,
  FaLayerGroup
} from 'react-icons/fa';

export type ScriptTabType =
  | 'full'
  | 'qualified'
  | 'reweight'
  | 'shorts-top3'
  | 'shorts-buffs'
  | 'shorts-all'
  | 'maps';

interface ScriptTabsProps {
  activeTab: ScriptTabType;
  setActiveTab: (tab: ScriptTabType) => void;
  fadeIn: Variants;
}

export const ScriptTabs: React.FC<ScriptTabsProps> = ({
  activeTab,
  setActiveTab,
  fadeIn
}) => {
  return (
    <motion.div
      className="w-full flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 mb-4 bg-white/40 dark:bg-neutral-800/40 p-2 rounded-2xl border border-neutral-200/50 dark:border-neutral-700/50 backdrop-blur-sm shadow-sm"
      variants={fadeIn}
      custom={2}
    >
      {/* Category Groups */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Main Video Group */}
        <div className="flex items-center bg-white/60 dark:bg-neutral-900/60 p-1 rounded-xl border border-neutral-200/50 dark:border-neutral-700/50">
          <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 px-2 hidden sm:inline">
            Main Video
          </span>
          <button
            onClick={() => setActiveTab('full')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'full'
                ? 'bg-teal-500 text-white shadow-sm'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
            }`}
          >
            <FaScroll size={11} />
            Full Script
          </button>
          <button
            onClick={() => setActiveTab('qualified')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'qualified'
                ? 'bg-teal-500 text-white shadow-sm'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
            }`}
          >
            <FaFileAlt size={11} />
            Qualified
          </button>
          <button
            onClick={() => setActiveTab('reweight')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'reweight'
                ? 'bg-teal-500 text-white shadow-sm'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
            }`}
          >
            <FaFileAlt size={11} />
            Reweight
          </button>
        </div>

        {/* Shorts Video Group */}
        <div className="flex items-center bg-white/60 dark:bg-neutral-900/60 p-1 rounded-xl border border-neutral-200/50 dark:border-neutral-700/50">
          <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 px-2 hidden sm:inline">
            Shorts
          </span>
          <button
            onClick={() => setActiveTab('shorts-all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'shorts-all'
                ? 'bg-teal-500 text-white shadow-sm'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
            }`}
          >
            <FaLayerGroup size={11} />
            All Shorts
          </button>
          <button
            onClick={() => setActiveTab('shorts-top3')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'shorts-top3'
                ? 'bg-teal-500 text-white shadow-sm'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
            }`}
          >
            <FaVideo size={11} />
            Top 3 Ranked
          </button>
          <button
            onClick={() => setActiveTab('shorts-buffs')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'shorts-buffs'
                ? 'bg-teal-500 text-white shadow-sm'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
            }`}
          >
            <FaVideo size={11} />
            Buffs & Nerfs
          </button>
          
        </div>
      </div>
    </motion.div>
  );
};
