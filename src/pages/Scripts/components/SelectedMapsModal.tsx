import React from 'react';
import { motion } from 'framer-motion';
import { FaList, FaCheck } from 'react-icons/fa';
import { SlideoutPanel } from '../../../components/ui';
import { SelectedMapsBreakdown } from './SelectedMapsBreakdown';
import type { ParsedQualifiedData, ParsedReweightData } from '../../../types';
import type { Top3Maps } from '../hooks/useReweightScript';

interface SelectedMapsModalProps {
  qualifiedMaps?: ParsedQualifiedData[];
  top3Nerfs: Top3Maps;
  top3Buffs: Top3Maps;
  highStarNerfs: ParsedReweightData[];
  highStarBuffs: ParsedReweightData[];
  setSelectedMapsModalOpen: (open: boolean) => void;
}

export const SelectedMapsModal: React.FC<SelectedMapsModalProps> = ({
  qualifiedMaps = [],
  top3Nerfs,
  top3Buffs,
  highStarNerfs,
  highStarBuffs,
  setSelectedMapsModalOpen,
}) => {
  return (
    <SlideoutPanel
      onClose={() => setSelectedMapsModalOpen(false)}
      title="Selected Maps Breakdown"
      subtitle="Breakdown of qualified maps, top 3 buffs/nerfs, and high star maps"
      icon={<FaList className="text-teal-500" />}
      maxWidthClass="max-w-3xl lg:max-w-4xl"
      footerActions={
        <motion.button
          type="button"
          onClick={() => setSelectedMapsModalOpen(false)}
          className="bg-teal-500 hover:bg-teal-600 text-white px-6 py-2.5 rounded-lg text-sm font-semibold flex items-center gap-2 shadow-lg shadow-teal-500/20 cursor-pointer"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
        >
          <FaCheck />
          <span>Done</span>
        </motion.button>
      }
    >
      <SelectedMapsBreakdown
        qualifiedMaps={qualifiedMaps}
        top3Nerfs={top3Nerfs}
        top3Buffs={top3Buffs}
        highStarNerfs={highStarNerfs}
        highStarBuffs={highStarBuffs}
      />
    </SlideoutPanel>
  );
};
