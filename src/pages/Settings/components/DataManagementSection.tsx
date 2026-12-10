import React from 'react';
import { motion, type Variants } from 'framer-motion';
import LoadedMapInfo from './LoadedMapInfo';

interface DataManagementSectionProps {
    loadedMapInfo: string | null;
    resetLocalStorage: () => void;
    sectionVariants: Variants;
}

const DataManagementSection: React.FC<DataManagementSectionProps> = ({
    loadedMapInfo,
    resetLocalStorage,
    sectionVariants,
}) => {
    return (
        <motion.section
            className="bg-neutral-50/50 dark:bg-neutral-800/30 p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-700/50 shadow-sm"
            initial="hidden"
            animate="visible"
            variants={sectionVariants}
            custom={2}
        >
            <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-3 flex items-center gap-2">
                Data Management
            </h3>

            {/* Loaded Map Data */}
            <div className="mb-4">
                <h4 className="text-base font-medium mb-2">Currently Loaded Map:</h4>
                {loadedMapInfo ? (
                    <LoadedMapInfo loadedMapInfo={loadedMapInfo} />
                ) : (
                    <p className="text-sm text-neutral-500 dark:text-neutral-400">
                        No map loaded
                    </p>
                )}
            </div>

            {/* Reset Options */}
            <div className="pt-2 border-t border-neutral-200 dark:border-neutral-600">
                <motion.button
                    className="px-3 py-1.5 bg-red-500 hover:bg-red-600 text-white text-sm rounded-lg mt-2"
                    onClick={resetLocalStorage}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                >
                    Reset All Data
                </motion.button>
            </div>
        </motion.section>
    );
};

export default DataManagementSection;
