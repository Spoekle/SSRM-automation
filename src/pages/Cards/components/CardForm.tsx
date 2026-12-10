import React from 'react';
import { FaLayerGroup, FaStar, FaCheck } from 'react-icons/fa';
import Switch from '../../../components/ui/Switch';
import { SlideoutPanel } from '../../../components/ui/SlideoutPanel';
import { generateCard } from '../../../api/commands';
import { fetchMapData } from '../../../api/beatsaver';
import { STORAGE_KEYS } from '../../../utils/storage';
import { getErrorMessage } from '../../../utils/errorHandler';
import log from '../../../utils/log';
import type { MapInfo, QualifiedJson, StarRatings } from '../../../types';
import {
  CardBatchMap,
  DIFFICULTY_LABELS,
  DifficultyKey,
  groupQualifiedForCards,
  isCardBatchMap,
  maxStars,
  WrongExportError,
} from '../utils/cardBatchUtils';
import { useBatchList } from './shared/useBatchList';
import { useFetchStarRatings } from './shared/useFetchStarRatings';
import { runCardBatch } from './shared/runCardBatch';
import { ACCENT, INPUT_CLASS } from './shared/accent';
import { BatchListHeader, FormFooter, JsonUploadBox, MapIdField, Section, SelectableRow, SortBar } from './shared/FormParts';

type AlertFn = (text: string, type: 'success' | 'error' | 'alert' | 'info') => void;

interface CardFormProps {
  mapId: string;
  setMapId: (id: string) => void;
  starRatings: StarRatings;
  setStarRatings: (ratings: StarRatings) => void;
  setCardFormModal: (show: boolean) => void;
  setMapInfo: (info: MapInfo) => void;
  setImageSrc: (src: string) => void;
  useBackground: boolean;
  setUseBackground: (use: boolean) => void;
  createAlert?: AlertFn;
  progress: (process: string, progress: number, visible: boolean) => void;
  cancelGenerationRef: React.MutableRefObject<boolean>;
}

type SortOption = 'maxStars' | 'songName' | 'levelAuthorName';

const SORT_OPTIONS: { key: SortOption; label: string }[] = [
  { key: 'maxStars', label: 'Max stars' },
  { key: 'songName', label: 'Song' },
  { key: 'levelAuthorName', label: 'Mapper' },
];

const COMPARATORS: Record<SortOption, (a: CardBatchMap, b: CardBatchMap) => number> = {
  maxStars: (a, b) => maxStars(a.starRatings) - maxStars(b.starRatings),
  songName: (a, b) => a.songName.localeCompare(b.songName),
  levelAuthorName: (a, b) => a.levelAuthorName.localeCompare(b.levelAuthorName),
};

const DIFF_COLORS: Record<DifficultyKey, string> = {
  ES: 'bg-green-500/60',
  NOR: 'bg-blue-500/60',
  HARD: 'bg-orange-500/60',
  EX: 'bg-red-500/60',
  EXP: 'bg-purple-500/60',
};

const CardForm: React.FC<CardFormProps> = ({
  mapId,
  setMapId,
  starRatings,
  setStarRatings,
  setCardFormModal,
  setMapInfo,
  setImageSrc,
  useBackground,
  setUseBackground,
  createAlert,
  progress: setProgress,
  cancelGenerationRef,
}) => {
  const list = useBatchList<CardBatchMap, SortOption>({
    storageKey: STORAGE_KEYS.CARD_QUALIFIED_MAPS,
    keyOf: (map) => map.songHash,
    isValid: isCardBatchMap,
    comparators: COMPARATORS,
    initialSort: 'maxStars',
  });
  const isBatchMode = list.items.length > 0;
  const { isFetching, foundName, fetchStars } = useFetchStarRatings(createAlert);

  const generateSingle = async () => {
    try {
      const map = await fetchMapData(mapId.trim());
      setMapInfo(map as MapInfo);

      const image = await generateCard(map, starRatings, useBackground);
      setImageSrc(image);
      createAlert?.('Card generated!', 'success');
      setCardFormModal(false);
    } catch (error) {
      log.error('Error generating card:', error);
      createAlert?.(`Couldn't generate the card: ${getErrorMessage(error)}`, 'error');
    }
  };

  const generateSelected = async () => {
    if (list.selected.length === 0) return;
    cancelGenerationRef.current = false;
    setCardFormModal(false);
    await runCardBatch({
      items: list.selected.map((map) => ({ kind: 'map' as const, songHash: map.songHash, starRatings: map.starRatings })),
      defaultName: 'map_cards.zip',
      label: 'cards',
      useBackground,
      songNames: new Map(list.items.map((map) => [map.songHash, map.songName])),
      setProgress,
      createAlert,
    });
  };

  const handleJsonFile = async (file: File) => {
    try {
      const parsed = groupQualifiedForCards(JSON.parse(await file.text()) as QualifiedJson[]);
      if (parsed.length === 0) {
        createAlert?.('No qualified maps found in that file', 'error');
        return;
      }
      list.setItems(parsed);
      createAlert?.(`Loaded ${parsed.length} maps`, 'success');
    } catch (error) {
      log.error('Error parsing qualified JSON:', error);
      if (error instanceof WrongExportError) {
        createAlert?.(error.message, 'error');
        return;
      }
      createAlert?.("That file isn't a valid qualified-maps JSON export", 'error');
    }
  };

  const clearList = () => {
    list.clear();
    createAlert?.('Cleared the map list', 'info');
  };

  const useBackgroundSwitch = (
    <div className="flex items-center bg-white dark:bg-neutral-900 px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700">
      <label className="mr-3 text-sm font-medium text-neutral-700 dark:text-neutral-200">Use background</label>
      <Switch size="small" checked={useBackground} onChange={(e) => setUseBackground(e.target.checked)} />
    </div>
  );

  return (
    <SlideoutPanel
      onClose={() => setCardFormModal(false)}
      title="Card Settings"
      icon={<FaLayerGroup className={ACCENT.blue.icon} />}
      subtitle={isBatchMode ? `${list.selected.length} of ${list.items.length} maps selected` : foundName ?? undefined}
      footerActions={(close) => (
        <FormFooter
          onCancel={close}
          accent="blue"
          icon={isBatchMode ? <FaLayerGroup /> : <FaCheck />}
          label={isBatchMode ? `Generate selected (${list.selected.length})` : 'Generate card'}
          disabled={isBatchMode ? list.selected.length === 0 : !mapId.trim()}
          onClick={isBatchMode ? generateSelected : generateSingle}
        />
      )}
    >
      {!isBatchMode && (
        <>

          <JsonUploadBox label="Generate many cards at once from a qualified-maps JSON export:" accent="blue" onFile={handleJsonFile} />

          <Section title="Map Details" icon={<FaLayerGroup />} actions={useBackgroundSwitch}>
            <MapIdField
              mapId={mapId}
              onChange={setMapId}
              onFetch={() => fetchStars(mapId, setStarRatings)}
              isFetching={isFetching}
              foundName={foundName}
              accent="blue"
            />
          </Section>

          <Section title="Star Ratings" icon={<FaStar className="text-yellow-500" />}>
            <div className="grid grid-cols-5 gap-2">
              {(Object.keys(DIFFICULTY_LABELS) as DifficultyKey[]).map((diff) => (
                <label key={diff} className="flex flex-col">
                  <span className="mb-1 text-[10px] uppercase font-bold text-neutral-500 dark:text-neutral-400">
                    {DIFFICULTY_LABELS[diff]}
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={starRatings[diff]}
                    onChange={(e) => setStarRatings({ ...starRatings, [diff]: e.target.value })}
                    className={`${INPUT_CLASS} px-2 text-center ${ACCENT.blue.focusRing}`}
                  />
                </label>
              ))}
            </div>
          </Section>
        </>
      )}

      {isBatchMode && (
        <section className="bg-neutral-50/50 dark:bg-neutral-800/30 p-4 rounded-xl border border-neutral-200 dark:border-neutral-700/50 shadow-sm">
          <BatchListHeader
            title="Qualified Maps"
            count={list.items.length}
            allSelected={list.allSelected}
            onToggleAll={list.toggleAll}
            onClear={clearList}
            accent="blue"
            extra={useBackgroundSwitch}
          />
          <SortBar options={SORT_OPTIONS} sortBy={list.sortBy} direction={list.sortDirection} onSort={list.onSort} accent="blue" />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
            {list.sorted.map((map) => (
              <SelectableRow key={map.songHash} selected={!!map.selected} onToggle={() => list.toggle(map.songHash)} accent="blue">
                <span className="flex items-center justify-between gap-2">
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">{map.songName}</span>
                    {map.songSubName && (
                      <span className="block text-xs text-neutral-500 dark:text-neutral-400 truncate">{map.songSubName}</span>
                    )}
                    <span className="block text-xs text-neutral-500 dark:text-neutral-400 truncate">by {map.levelAuthorName}</span>
                  </span>
                  <span className="flex items-center shrink-0">
                    {(Object.keys(DIFFICULTY_LABELS) as DifficultyKey[])
                      .filter((diff) => map.starRatings[diff] && map.starRatings[diff] !== 'Unranked')
                      .map((diff, index, shown) => (
                        <span
                          key={diff}
                          title={DIFFICULTY_LABELS[diff]}
                          className={`px-1.5 py-1 text-[10px] font-bold text-white ${index === 0 ? 'rounded-l' : ''} ${index === shown.length - 1 ? 'rounded-r' : ''} ${DIFF_COLORS[diff]}`}
                        >
                          {map.starRatings[diff]} ★
                        </span>
                      ))}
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

export default CardForm;
