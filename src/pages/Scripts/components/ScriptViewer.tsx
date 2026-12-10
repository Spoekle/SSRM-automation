import React from 'react';
import { motion, type Variants } from 'framer-motion';
import {
  FaCopy,
  FaFileAlt,
  FaExclamationCircle,
  FaCog
} from 'react-icons/fa';

interface ScriptViewerProps {
  scriptText: string;
  scriptTitle: string;
  onCopy: (text: string, label: string) => void;
  onOpenDataModal: () => void;
  fadeIn: Variants;
}

export const ScriptViewer: React.FC<ScriptViewerProps> = ({
  scriptText,
  scriptTitle,
  onCopy,
  onOpenDataModal,
  fadeIn
}) => {
  return (
    <motion.div
      className="w-full relative flex flex-col bg-white/50 dark:bg-neutral-800/50 backdrop-blur-md rounded-2xl p-5 shadow-lg border border-neutral-200/60 dark:border-neutral-700/60 overflow-hidden text-left"
      variants={fadeIn}
      custom={3}
    >
      {/* Header bar of viewer */}
      <div className="flex items-center justify-between gap-3 mb-3 pb-3 border-b border-neutral-200/50 dark:border-neutral-700/50">
        <div className="flex items-center gap-2">
          <FaFileAlt className="text-teal-500" size={14} />
          <h3 className="text-sm font-bold text-neutral-800 dark:text-neutral-100">
            {scriptTitle}
          </h3>
        </div>

        {scriptText.trim().length > 0 && (
          <motion.button
            onClick={() => onCopy(scriptText, scriptTitle)}
            className="bg-teal-600 hover:bg-teal-700 text-white font-bold py-1.5 px-3 text-xs rounded-xl flex items-center gap-1.5 shadow-md shadow-teal-500/20 transition-all"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
          >
            <FaCopy size={11} />
            <span>Copy Script</span>
          </motion.button>
        )}
      </div>

      {/* Main Text Content Window */}
      <div className="bg-white dark:bg-neutral-900 p-5 rounded-xl shadow-inner overflow-auto text-left relative z-10 font-mono text-xs leading-relaxed whitespace-pre-line text-neutral-800 dark:text-neutral-100 min-h-[220px] max-h-[50vh] custom-scrollbar selection:bg-teal-500 selection:text-white border border-neutral-200/50 dark:border-neutral-800">
        {scriptText.trim().length > 0 ? (
          scriptText
        ) : (
          <div className="flex flex-col items-center justify-center p-10 text-center text-neutral-400 dark:text-neutral-400 font-sans min-h-[180px] space-y-3">
            <FaExclamationCircle size={28} className="text-teal-500/50" />
            <div className="space-y-1">
              <p className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                No script generated for this view yet.
              </p>
              <p className="text-[11px] text-neutral-400 dark:text-neutral-500 max-w-sm mx-auto">
                Make sure you have loaded the qualified maps API / JSON or reweights data in the data configuration window.
              </p>
            </div>
            <button
              onClick={onOpenDataModal}
              className="mt-2 inline-flex items-center gap-2 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl shadow-md transition-all"
            >
              <FaCog size={12} />
              <span>Configure Data & Settings</span>
            </button>
          </div>
        )}
      </div>
    </motion.div>
  );
};
