import React, { useMemo } from 'react';
import { FaArrowDown, FaArrowUp, FaCheck, FaEquals, FaExchangeAlt, FaMapMarkedAlt, FaStar } from 'react-icons/fa';
import { SlideoutPanel } from '../../../components/ui/SlideoutPanel';
import { generateReweightCard } from '../../../api/commands';
import { fetchMapData } from '../../../api/beatsaver';
import { STORAGE_KEYS } from '../../../utils/storage';
import { getErrorMessage } from '../../../utils/errorHandler';
import log from '../../../utils/log';
import type { MapInfo, ParsedReweightData, StarRatings } from '../../../types';
import { parseReweightJson } from '../../Scripts/utils/reweightScriptUtils';
import { DIFFICULTY_KEYS, DIFFICULTY_LABELS, DifficultyKey, isQualifiedEntry } from '../utils/cardBatchUtils';
import { useBatchList } from './shared/useBatchList';
import { useFetchStarRatings } from './shared/useFetchStarRatings';
import { runCardBatch } from './shared/runCardBatch';
import { ACCENT, INPUT_CLASS } from './shared/accent';
import { BatchListHeader, FormFooter, JsonUploadBox, MapIdField, Section, SelectableRow, SortBar } from './shared/FormParts';

type AlertFn = (text: string, type: 'success' | 'error' | 'alert' | 'info') => void;

interface StarRatingFormProps {
  mapId: string;
  setMapId: (id: string) => void;
  oldStarRatings: StarRatings;
  setOldStarRatings: (ratings: StarRatings) => void;
  newStarRatings: StarRatings;
  setNewStarRatings: (ratings: StarRatings) => void;
  setStarRatingFormModal: (show: boolean) => void;
  chosenDiff: string;
  setChosenDiff: (diff: string) => void;
  setMapInfo: (info: MapInfo) => void;
  setImageSrc: (src: string) => void;
  createAlert?: AlertFn;
  progress: (process: string, progress: number, visible: boolean) => void;
  cancelGenerationRef: React.MutableRefObject<boolean>;
}

type SortOption = 'change' | 'newStars' | 'oldStars' | 'songName' | 'levelAuthorName';

const SORT_OPTIONS: { key: SortOption; label: string }[] = [
  { key: 'change', label: 'Change' },
  { key: 'newStars', label: 'New ★' },
  { key: 'oldStars', label: 'Old ★' },
  { key: 'songName', label: 'Song' },
  { key: 'levelAuthorName', label: 'Mapper' },
];

const COMPARATORS: Record<SortOption, (a: ParsedReweightData, b: ParsedReweightData) => number> = {
  change: (a, b) => a.change - b.change,
  newStars: (a, b) => a.newStars - b.newStars,
  oldStars: (a, b) => a.oldStars - b.oldStars,
  songName: (a, b) => a.songName.localeCompare(b.songName),
  levelAuthorName: (a, b) => a.levelAuthorName.localeCompare(b.levelAuthorName),
};

const reweightKey = (r: ParsedReweightData) => `${r.songHash}-${r.difficulty}`;

const isReweight = (item: unknown): item is ParsedReweightData => {
  const r = item as ParsedReweightData | null;
  return !!r && typeof r.songHash === 'string' && typeof r.oldStars === 'number' && typeof r.newStars === 'number';
};

const StarRatingForm: React.FC<StarRatingFormProps> = ({
  mapId,
  setMapId,
  oldStarRatings,
  setOldStarRatings,
  newStarRatings,
  setNewStarRatings,
  setStarRatingFormModal,
  chosenDiff,
  setChosenDiff,
  setMapInfo,
  setImageSrc,
  createAlert,
  progress: setProgress,
  cancelGenerationRef,
}) => {
  const list = useBatchList<ParsedReweightData, SortOption>({
    storageKey: STORAGE_KEYS.REWEIGHT_MAPS_JSON,
    keyOf: reweightKey,
    isValid: isReweight,
    comparators: COMPARATORS,
    initialSort: 'change',
  });
  const isBatchMode = list.items.length > 0;
  const { buffCount, nerfCount } = useMemo(
    () => ({
      buffCount: list.items.filter((r) => r.changeType === 'buff').length,
      nerfCount: list.items.filter((r) => r.changeType === 'nerf').length,
    }),
    [list.items]
  );
  const { isFetching, foundName, fetchStars } = useFetchStarRatings(createAlert);
  const diff = chosenDiff as DifficultyKey;

  const generateSingle = async () => {
    try {
      const map = await fetchMapData(mapId.trim());
      setMapInfo(map as MapInfo);

      const image = await generateReweightCard(map, oldStarRatings, newStarRatings, diff);
      setImageSrc(image);
      createAlert?.('Reweight card generated!', 'success');
      setStarRatingFormModal(false);
    } catch (error) {
      log.error('Error generating reweight card:', error);
      createAlert?.(`Couldn't generate the reweight card: ${getErrorMessage(error)}`, 'error');
    }
  };

  const generateSelected = async () => {
    if (list.selected.length === 0) return;
    cancelGenerationRef.current = false;
    setStarRatingFormModal(false);
    await runCardBatch({
      items: list.selected.map((r) => ({
        kind: 'reweight' as const,
        songHash: r.songHash,
        diff: DIFFICULTY_KEYS[r.difficulty] ?? 'ES',
        oldStars: r.oldStars.toString(),
        newStars: r.newStars.toString(),
      })),
      defaultName: 'reweight_cards.zip',
      label: 'reweight cards',
      songNames: new Map(list.items.map((r) => [r.songHash, r.songName])),
      setProgress,
      createAlert,
    });
  };

  const handleJsonFile = async (file: File) => {
    try {
      const json: unknown = JSON.parse(await file.text());
      if (!Array.isArray(json)) throw new Error('Expected a JSON array');
      if (json.some(isQualifiedEntry)) {
        createAlert?.('This is a qualified json, use it on the Map Cards page instead', 'error');
        return;
      }
      const parsed = parseReweightJson(json);
      if (parsed.length === 0) {
        createAlert?.('No star changes found in that file', 'error');
        return;
      }
      list.setItems(parsed);
      const buffs = parsed.filter((r) => r.changeType === 'buff').length;
      createAlert?.(`Loaded ${parsed.length} reweights (${buffs} buffs, ${parsed.length - buffs} nerfs)`, 'success');
    } catch (error) {
      log.error('Error parsing reweight JSON:', error);
      createAlert?.("That file isn't a valid reweight JSON export", 'error');
    }
  };

  const clearList = () => {
    list.clear();
    createAlert?.('Cleared the reweight list', 'info');
  };

  const buffNerfBadge = (
    <span className="flex items-center gap-2 text-xs bg-white dark:bg-neutral-900 px-2 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700">
      <span className="flex items-center gap-1 text-green-600 dark:text-green-400 font-medium" title="Buffs">
        <FaArrowUp size={8} /> {buffCount}
      </span>
      <span className="w-px h-3 bg-neutral-200 dark:bg-neutral-700" />
      <span className="flex items-center gap-1 text-red-600 dark:text-red-400 font-medium" title="Nerfs">
        <FaArrowDown size={8} /> {nerfCount}
      </span>
    </span>
  );

  return (
    <SlideoutPanel
      onClose={() => setStarRatingFormModal(false)}
      title="Reweight Settings"
      icon={<FaExchangeAlt className={ACCENT.purple.icon} />}
      subtitle={isBatchMode ? `${list.selected.length} of ${list.items.length} reweights selected` : foundName ?? undefined}
      footerActions={(close) => (
        <FormFooter
          onCancel={close}
          accent="purple"
          icon={isBatchMode ? <FaExchangeAlt /> : <FaCheck />}
          label={isBatchMode ? `Generate selected (${list.selected.length})` : 'Generate card'}
          disabled={isBatchMode ? list.selected.length === 0 : !mapId.trim()}
          onClick={isBatchMode ? generateSelected : generateSingle}
        />
      )}
    >
      {!isBatchMode && (
        <>

          <JsonUploadBox label="Generate many reweight cards at once from a reweight JSON export:" accent="purple" onFile={handleJsonFile} />

          <Section title="Map Details" icon={<FaMapMarkedAlt />}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <MapIdField
                mapId={mapId}
                onChange={setMapId}
                onFetch={() => fetchStars(mapId, setNewStarRatings)}
                isFetching={isFetching}
                foundName={foundName}
                accent="purple"
              />
              <label className="block">
                <span className="block mb-1 text-sm text-neutral-700 dark:text-neutral-200 font-medium">Difficulty</span>
                <select
                  className={`${INPUT_CLASS} ${ACCENT.purple.focusRing}`}
                  value={chosenDiff}
                  onChange={(e) => setChosenDiff(e.target.value)}
                >
                  {(Object.keys(DIFFICULTY_LABELS) as DifficultyKey[]).map((key) => (
                    <option key={key} value={key}>{DIFFICULTY_LABELS[key]}</option>
                  ))}
                </select>
              </label>
            </div>
          </Section>

          <Section title="Star Rating Change" icon={<FaStar className="text-yellow-500" />}>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1 block text-sm text-neutral-700 dark:text-neutral-200 font-medium">Old rating</span>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="Old star rating"
                  value={oldStarRatings[diff] ?? ''}
                  onChange={(e) => setOldStarRatings({ ...oldStarRatings, [diff]: e.target.value })}
                  className={`${INPUT_CLASS} ${ACCENT.purple.focusRing}`}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm text-neutral-700 dark:text-neutral-200 font-medium">New rating</span>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="New star rating"
                  value={newStarRatings[diff] ?? ''}
                  onChange={(e) => setNewStarRatings({ ...newStarRatings, [diff]: e.target.value })}
                  className={`${INPUT_CLASS} ${ACCENT.purple.focusRing}`}
                />
              </label>
            </div>
          </Section>
        </>
      )}

      {isBatchMode && (
        <section className="bg-neutral-50/50 dark:bg-neutral-800/30 p-4 rounded-xl border border-neutral-200 dark:border-neutral-700/50 shadow-sm">
          <BatchListHeader
            title="Reweights"
            count={list.items.length}
            allSelected={list.allSelected}
            onToggleAll={list.toggleAll}
            onClear={clearList}
            accent="purple"
            extra={buffNerfBadge}
          />
          <SortBar options={SORT_OPTIONS} sortBy={list.sortBy} direction={list.sortDirection} onSort={list.onSort} accent="purple" />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
            {list.sorted.map((r) => (
              <SelectableRow key={reweightKey(r)} selected={!!r.selected} onToggle={() => list.toggle(reweightKey(r))} accent="purple">
                <span className="flex items-center justify-between gap-2">
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">{r.songName}</span>
                    <span className="flex items-center text-xs text-neutral-500 dark:text-neutral-400 gap-1.5 min-w-0">
                      {r.songSubName && <span className="truncate max-w-25">{r.songSubName} •</span>}
                      <span className="truncate">{r.levelAuthorName}</span>
                      <span>•</span>
                      <span className="font-medium text-neutral-600 dark:text-neutral-300 shrink-0">{r.difficultyName}</span>
                    </span>
                  </span>
                  <span className="flex items-center gap-2 shrink-0">
                    <span className="px-1.5 py-0.5 text-[10px] font-mono text-white rounded bg-neutral-600 whitespace-nowrap">
                      {r.oldStars.toFixed(2)} → {r.newStars.toFixed(2)}
                    </span>
                    <span
                      className={`text-xs font-bold flex items-center gap-0.5 ${r.changeType === 'buff'
                        ? 'text-green-600 dark:text-green-400'
                        : r.changeType === 'nerf' ? 'text-red-600 dark:text-red-400' : 'text-neutral-500'
                        }`}
                    >
                      {r.changeType === 'buff' ? <FaArrowUp size={8} /> : r.changeType === 'nerf' ? <FaArrowDown size={8} /> : <FaEquals size={8} />}
                      {r.change > 0 ? '+' : ''}{r.change.toFixed(2)}
                    </span>
                  </span>
                </span>
              </SelectableRow>
            ))}
          </div>
        </section>
      )}
    </SlideoutPanel>
  );
};

export default StarRatingForm;
