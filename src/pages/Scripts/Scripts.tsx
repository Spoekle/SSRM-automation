import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { FaCog, FaList } from 'react-icons/fa';
import { storage, STORAGE_KEYS } from '../../utils/storage';
import { useNotifications } from '../../contexts/NotificationContext';
import log from '../../utils/log';
import type { ParsedReweightData, ParsedQualifiedData } from '../../types';
import { parseReweightJson } from './utils/reweightScriptUtils';
import {
  parseQualifiedJson,
  fetchAllScoreSaberQualifiedMaps,
  mergeStarsFromJson,
  deduplicateMaps
} from './utils/qualifiedScriptUtils';
import { useCombinedScript } from './hooks/useCombinedScript';

import { ScriptTabs, ScriptTabType } from './components/ScriptTabs';
import { ScriptViewer } from './components/ScriptViewer';
import { ScriptFormModal } from './components/ScriptFormModal';
import { SelectedMapsModal } from './components/SelectedMapsModal';
import { getErrorMessage } from '../../utils/errorHandler';

const Scripts: React.FC = () => {
  const { createAlert } = useNotifications();

  const [qualifiedMaps, setQualifiedMaps] = useState<ParsedQualifiedData[]>([]);
  const [rawApiQualifiedMaps, setRawApiQualifiedMaps] = useState<ParsedQualifiedData[]>([]);
  const [jsonStarData, setJsonStarData] = useState<ParsedQualifiedData[]>([]);
  const [reweightMaps, setReweightMaps] = useState<ParsedReweightData[]>([]);
  const [month, setMonth] = useState<string>(() =>
    new Date().toLocaleString('default', { month: 'long' })
  );

  const [activeTab, setActiveTab] = useState<ScriptTabType>('full');
  const [isFormModalOpen, setIsFormModalOpen] = useState<boolean>(false);
  const [isSelectedMapsModalOpen, setIsSelectedMapsModalOpen] = useState<boolean>(false);
  const [isFetchingMaps, setIsFetchingMaps] = useState<boolean>(false);

  useEffect(() => {
    loadSavedData();
  }, []);

  const loadSavedData = () => {
    const storedQualified = storage.get<ParsedQualifiedData[]>(STORAGE_KEYS.QUALIFIED_MAPS_JSON);
    // Only accept per-difficulty entries; older versions of the Map Cards page wrote a different shape here
    const savedQualified = Array.isArray(storedQualified)
      ? storedQualified.filter((m) => m && typeof m.stars === 'number' && typeof m.difficulty === 'number')
      : [];
    if (savedQualified.length > 0) {
      setQualifiedMaps(savedQualified);
      setJsonStarData(savedQualified);
    }

    const savedReweights = storage.get<ParsedReweightData[]>(STORAGE_KEYS.REWEIGHT_MAPS_JSON);
    if (savedReweights && Array.isArray(savedReweights) && savedReweights.length > 0) {
      setReweightMaps(savedReweights);
    }
  };

  const fetchScoreSaberMaps = async () => {
    setIsFetchingMaps(true);

    try {
      const apiMaps = await fetchAllScoreSaberQualifiedMaps();

      setRawApiQualifiedMaps(apiMaps);
      const merged = mergeStarsFromJson(apiMaps, jsonStarData);
      setQualifiedMaps(merged);
      storage.set(STORAGE_KEYS.QUALIFIED_MAPS_JSON, merged);
      createAlert(`Fetched ${merged.length} qualified maps from ScoreSaber API!`, 'success');
    } catch (e) {
      log.error('Error fetching qualified maps from ScoreSaber', e);
      createAlert(`Failed to fetch qualified maps from ScoreSaber API: ${getErrorMessage(e)}`, 'error');
    } finally {
      setIsFetchingMaps(false);
    }
  };

  const handleQualifiedUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const parsed = parseQualifiedJson(json);

      if (parsed.length === 0) {
        createAlert('No valid map entries found in uploaded JSON', 'error');
        return;
      }

      setJsonStarData(parsed);

      let updated: ParsedQualifiedData[];
      if (rawApiQualifiedMaps.length > 0) {
        updated = mergeStarsFromJson(rawApiQualifiedMaps, parsed);
      } else {
        updated = deduplicateMaps(parsed);
      }

      setQualifiedMaps(updated);
      storage.set(STORAGE_KEYS.QUALIFIED_MAPS_JSON, updated);
      createAlert(`Loaded ${parsed.length} qualified map entries from JSON!`, 'success');
    } catch (err) {
      log.error('Failed to parse qualified JSON file', err);
      createAlert('Error parsing JSON file. Please verify format.', 'error');
    }
    e.target.value = '';
  };

  const handleReweightUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const parsed = parseReweightJson(json);

      if (parsed.length === 0) {
        createAlert('No valid reweight changes found in uploaded JSON', 'error');
        return;
      }

      setReweightMaps(parsed);
      storage.set(STORAGE_KEYS.REWEIGHT_MAPS_JSON, parsed);
      const buffs = parsed.filter(m => m.changeType === 'buff').length;
      const nerfs = parsed.filter(m => m.changeType === 'nerf').length;
      createAlert(`Loaded ${parsed.length} reweight changes (${buffs} buffs, ${nerfs} nerfs)!`, 'success');
    } catch (err) {
      log.error('Failed to parse reweight JSON file', err);
      createAlert('Error parsing JSON file. Please verify format.', 'error');
    }
    e.target.value = '';
  };

  const clearQualifiedData = () => {
    setQualifiedMaps([]);
    setRawApiQualifiedMaps([]);
    setJsonStarData([]);
    storage.remove(STORAGE_KEYS.QUALIFIED_MAPS_JSON);
    createAlert('Cleared qualified map data', 'info');
  };

  const clearReweightData = () => {
    setReweightMaps([]);
    storage.remove(STORAGE_KEYS.REWEIGHT_MAPS_JSON);
    createAlert('Cleared reweight map data', 'info');
  };

  const reloadStorageData = () => {
    loadSavedData();
    createAlert('Reloaded data from local storage', 'info');
  };

  const { qualifiedResult, reweightResult, shortsResult, fullScript } = useCombinedScript(
    qualifiedMaps,
    reweightMaps,
    month
  );

  const copyToClipboard = (text: string, label: string = 'script') => {
    if (!text || text.trim().length === 0) return;
    navigator.clipboard.writeText(text).then(() => {
      createAlert(`Copied ${label} to clipboard!`, 'success');
    }).catch(err => {
      log.error('Failed to copy text', err);
      createAlert('Failed to copy to clipboard', 'error');
    });
  };

  const activeScriptData = (() => {
    switch (activeTab) {
      case 'qualified':
        return {
          text: qualifiedResult.fullQualifiedScript,
          title: 'Qualified Maps Script'
        };
      case 'reweight':
        return {
          text: reweightResult.fullScript,
          title: 'Reweighted Maps Script'
        };
      case 'shorts-top3':
        return {
          text: shortsResult.top3ShortsScript,
          title: 'Shorts: Top 3 Ranked Maps'
        };
      case 'shorts-buffs':
        return {
          text: shortsResult.buffsNerfsShortsScript,
          title: 'Shorts: Biggest Buffs & Nerfs'
        };
      case 'shorts-all':
        return {
          text: shortsResult.combinedShortsScript,
          title: 'Shorts: Combined All Shorts'
        };
      case 'full':
      default:
        return {
          text: fullScript,
          title: 'Full Batch Overview Script'
        };
    }
  })();

  const fadeIn = {
    hidden: { opacity: 0, y: 20 },
    visible: (i: number) => ({
      opacity: 1,
      y: 0,
      transition: {
        delay: i * 0.15,
        duration: 0.5,
        ease: "easeOut" as const
      }
    })
  };

  return (
    <div className='w-full min-h-full relative p-4 pt-6 overflow-x-hidden custom-scrollbar'>
      <motion.div
        className='flex flex-col items-center max-w-3xl mx-auto'
        initial="hidden"
        animate="visible"
      >
        <motion.div className='text-center mb-4' variants={fadeIn} custom={0}>
          <div className="flex items-center justify-center gap-3 flex-wrap">
            <motion.button
              className='group relative inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold text-neutral-700 dark:text-neutral-200 bg-white/50 dark:bg-neutral-800/50 backdrop-blur-md border border-neutral-200/50 dark:border-neutral-700/50 rounded-xl shadow-sm hover:bg-white/80 dark:hover:bg-neutral-800 hover:shadow-md transition-all'
              onClick={() => setIsFormModalOpen(true)}
              whileHover={{ scale: 1.02, y: -1 }}
              whileTap={{ scale: 0.98 }}
            >
              <FaCog size={16} className="text-teal-500" />
              <span>Script Data & Settings</span>
            </motion.button>

            <motion.button
              className='group relative inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-neutral-700 dark:text-neutral-200 bg-white/50 dark:bg-neutral-800/50 backdrop-blur-md border border-neutral-200/50 dark:border-neutral-700/50 rounded-xl shadow-sm hover:bg-white/80 dark:hover:bg-neutral-800 hover:shadow-md transition-all'
              onClick={() => setIsSelectedMapsModalOpen(true)}
              whileHover={{ scale: 1.02, y: -1 }}
              whileTap={{ scale: 0.98 }}
            >
              <FaList size={15} className="text-teal-500" />
              <span>Selected Maps</span>
            </motion.button>
          </div>
        </motion.div>

        {/* Script Category Tabs */}
        <ScriptTabs
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          fadeIn={fadeIn}
        />

        {/* Main Script Result Card */}
        {activeScriptData.text.trim().length > 0 ? (
          <ScriptViewer
            scriptText={activeScriptData.text}
            scriptTitle={activeScriptData.title}
            onCopy={copyToClipboard}
            onOpenDataModal={() => setIsFormModalOpen(true)}
            fadeIn={fadeIn}
          />
        ) : (
          <motion.div
            className="w-full max-w-md mx-auto bg-white/40 dark:bg-neutral-800/40 backdrop-blur-sm p-6 rounded-xl shadow-md mt-6 text-center"
            variants={fadeIn}
            custom={1}
          >
            <p className="text-neutral-600 dark:text-neutral-400">
              No script generated yet. Click the button above to get started.
            </p>
          </motion.div>
        )}
      </motion.div>

      {/* Slideout Form Drawer for Data & Settings */}
      {isFormModalOpen && (
        <ScriptFormModal
          month={month}
          setMonth={setMonth}
          qualifiedMaps={qualifiedMaps}
          reweightMaps={reweightMaps}
          isFetchingMaps={isFetchingMaps}
          onFetchScoreSaberMaps={fetchScoreSaberMaps}
          onQualifiedUpload={handleQualifiedUpload}
          onReweightUpload={handleReweightUpload}
          onClearQualified={clearQualifiedData}
          onClearReweight={clearReweightData}
          onReloadStorage={reloadStorageData}
          setFormModalOpen={setIsFormModalOpen}
        />
      )}

      {/* Slideout Drawer for Selected Maps */}
      {isSelectedMapsModalOpen && (
        <SelectedMapsModal
          qualifiedMaps={qualifiedResult.sortedQualifiedMaps}
          top3Nerfs={reweightResult.top3Nerfs}
          top3Buffs={reweightResult.top3Buffs}
          highStarNerfs={reweightResult.highStarNerfs}
          highStarBuffs={reweightResult.highStarBuffs}
          setSelectedMapsModalOpen={setIsSelectedMapsModalOpen}
        />
      )}
    </div>
  );
};

export default Scripts;
