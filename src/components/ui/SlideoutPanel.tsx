import React, { ReactNode } from 'react';
import ReactDOM from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { FaTimes } from 'react-icons/fa';
import { useModal } from '../../hooks/useModal';
import { useFocusTrap } from '../../hooks/useFocusTrap';

export interface SlideoutPanelProps {
  onClose: () => void;
  title: ReactNode;
  icon?: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  /** Footer content; pass a function to get the animated close handler (e.g. for a Cancel button) */
  footerActions?: ReactNode | ((close: () => void) => ReactNode);
  maxWidthClass?: string;
}

export const SlideoutPanel: React.FC<SlideoutPanelProps> = ({
  onClose,
  title,
  icon,
  subtitle,
  children,
  footerActions,
  maxWidthClass = 'max-w-2xl lg:max-w-4xl'
}) => {
  const focusTrapRef = useFocusTrap();
  const { isPanelOpen, isOverlayVisible, handleClose } = useModal(onClose);

  return ReactDOM.createPortal(
    <AnimatePresence>
      {true && (
        <motion.div
          className={`fixed top-(--app-header-h) left-0 right-0 bottom-(--app-footer-h) z-40 backdrop-blur-sm flex justify-center items-center ${
            isOverlayVisible ? 'opacity-100' : 'opacity-0'
          } bg-neutral-900/30`}
          initial={{ opacity: 0 }}
          animate={{ opacity: isOverlayVisible ? 1 : 0 }}
          exit={{ opacity: 0 }}
          onClick={handleClose}
        >
          <motion.div
            className={`absolute left-0 top-0 h-full w-4/5 ${maxWidthClass} rounded-r-2xl bg-white/95 dark:bg-neutral-900/95 backdrop-blur-md shadow-2xl border-r border-y border-white/20 dark:border-white/5 overflow-hidden flex flex-col`}
            initial={{ x: '-100%' }}
            animate={{ x: isPanelOpen ? '0%' : '-100%' }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            ref={focusTrapRef}
            onClick={(e) => e.stopPropagation()}
          >
            <motion.div
              className="z-10 sticky top-0 bg-white/50 dark:bg-neutral-900/50 backdrop-blur-md p-4 border-b border-neutral-200 dark:border-neutral-800 flex justify-between items-center"
            >
              <div className="flex items-center gap-2.5">
                {icon && <span className="text-lg">{icon}</span>}
                <div>
                  <h2 className="text-lg font-bold text-neutral-800 dark:text-neutral-100 flex items-center gap-2">
                    {title}
                  </h2>
                  {subtitle && (
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      {subtitle}
                    </p>
                  )}
                </div>
              </div>

              <motion.button
                type="button"
                className="text-neutral-500 hover:text-red-500 p-2 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                onClick={handleClose}
                whileHover={{ rotate: 90 }}
                whileTap={{ scale: 0.9 }}
              >
                <FaTimes size={18} />
              </motion.button>
            </motion.div>

            <div className="flex-1 overflow-auto custom-scrollbar p-6 space-y-6">
              {children}
            </div>

            {footerActions && (
              <div className="sticky bottom-0 bg-white/80 dark:bg-neutral-900/80 backdrop-blur-md p-4 border-t border-neutral-200 dark:border-neutral-800 flex justify-end items-center gap-3">
                {typeof footerActions === 'function' ? footerActions(handleClose) : footerActions}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
