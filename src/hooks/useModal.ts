/**
 * Shared modal state management hook
 * Provides consistent open/close animations for all modals
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { useEscapeToClose } from './useEscapeToClose';

export function useModal(onClose?: () => void) {
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [isOverlayVisible, setIsOverlayVisible] = useState(false);
  const closingRef = useRef(false);

  useEffect(() => {
    setIsOverlayVisible(true);
    setIsPanelOpen(true);
  }, []);

  const handleClose = useCallback(() => {
    // Ignore repeated clicks / key presses while the close animation runs
    if (closingRef.current) return;
    closingRef.current = true;
    setIsPanelOpen(false);
    setIsOverlayVisible(false);
    setTimeout(() => {
      onClose?.();
    }, 300);
  }, [onClose]);

  useEscapeToClose(handleClose);

  return {
    isPanelOpen,
    isOverlayVisible,
    handleClose,
  };
}
