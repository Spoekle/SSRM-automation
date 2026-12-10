import React, { FormEvent, useState, useEffect } from 'react';
import ReactDOM from 'react-dom';
import { useEscapeToClose } from '../../../../hooks/useEscapeToClose';
import { motion, AnimatePresence } from 'framer-motion';
import { FaTimes, FaImage, FaCloudUploadAlt, FaList, FaCheck, FaSync, FaSpinner } from 'react-icons/fa';
import log from '../../../../utils/log';
import { generatePlaylistThumbnail, generateVideoThumbnail, readImageAsBase64 } from '../../../../api/commands';
import PlaylistThumbnailInfoSection from './PlaylistThumbnailInfoSection';
import { NativeFileUpload } from '../../../../components/forms';
import { getErrorMessage } from '../../../../utils/errorHandler';
import { useFocusTrap } from '../../../../hooks/useFocusTrap';

interface PlaylistThumbnailFormProps {
  setPlaylistThumbnailFormModal: (show: boolean) => void;
  month: string;
  setMonth: (month: string) => void;
  setImageSrc: (src: string) => void;
  createAlert: (message: string, type: 'success' | 'error' | 'alert' | 'info') => void;
  progress: (process: string, progress: number, visible: boolean) => void;
}

const PlaylistThumbnailForm: React.FC<PlaylistThumbnailFormProps> = ({
  setPlaylistThumbnailFormModal,
  month,
  setMonth,
  setImageSrc,
  createAlert,
  progress: setProgress,
}) => {
  const focusTrapRef = useFocusTrap();
  const [customBackgroundPath, setCustomBackgroundPath] = useState<string | null>(null);
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [isOverlayVisible, setIsOverlayVisible] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    setIsOverlayVisible(true);
    setIsPanelOpen(true);
  }, []);

  // Generate preview when file changes
  useEffect(() => {
    const generatePreview = async () => {
      if (!customBackgroundPath) {
        setPreviewSrc(null);
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      const ext = customBackgroundPath.split('.').pop()?.toLowerCase();
      const isVideo = ['mp4', 'mkv', 'avi', 'mov'].includes(ext || '');

      try {
        if (isVideo) {
          log.info(`Generating preview for video: ${customBackgroundPath}`);
          const frameData = await generateVideoThumbnail(customBackgroundPath);
          setPreviewSrc(frameData);
        } else {
          log.info(`Reading image for preview: ${customBackgroundPath}`);
          const imageData = await readImageAsBase64(customBackgroundPath);
          setPreviewSrc(imageData);
        }
      } catch (e) {
        log.error('Failed to generate preview', e);
        createAlert(`Failed to load preview: ${getErrorMessage(e)}`, 'error');
        setPreviewSrc(null);
      } finally {
        setIsLoading(false);
      }
    };

    generatePreview();
  }, [customBackgroundPath]);

  const refreshVideoPreview = async () => {
    if (!customBackgroundPath) return;
    const ext = customBackgroundPath.split('.').pop()?.toLowerCase();
    const isVideo = ['mp4', 'mkv', 'avi', 'mov'].includes(ext || '');

    if (isVideo) {
      setIsLoading(true);
      try {
        log.info(`Refreshing preview for video: ${customBackgroundPath}`);
        const frameData = await generateVideoThumbnail(customBackgroundPath);
        setPreviewSrc(frameData);
      } catch (e) {
        log.error('Failed to refresh video preview', e);
        createAlert(`Failed to refresh video preview: ${getErrorMessage(e)}`, 'error');
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleClose = () => {
    setIsPanelOpen(false);
    setIsOverlayVisible(false);
    setTimeout(() => {
      setPlaylistThumbnailFormModal(false);
    }, 300);
  };

  const generateThumbnail = async (event: FormEvent) => {
    event.preventDefault();

    // Validate that month is selected
    if (!month) {
      createAlert('Please select a month', 'error');
      return;
    }

    // Validate that a file is uploaded
    if (!customBackgroundPath) {
      createAlert('Please upload a background image', 'error');
      return;
    }

    try {
      setImageSrc("");
      setPlaylistThumbnailFormModal(false);
      createAlert('Generation Started...', 'info');
      setProgress('Putting info together...', 10, true);

      let backgroundImage = '';

      if (previewSrc) {
        backgroundImage = previewSrc;
        setProgress('Background prepared', 30, true);
      } else {
        createAlert('No file provided', 'info');
        return;
      }

      setProgress('Generating thumbnail...', 70, true);
      let image;
      try {
        image = await generatePlaylistThumbnail(backgroundImage, month);
      } catch (error) {
        log.error('Error generating playlist thumbnail:', error);
        createAlert(`Error generating thumbnail: ${getErrorMessage(error)}`, 'error');
        setProgress("", 0, false);
        return;
      }

      setProgress('Thumbnail generated', 100, true);
      setImageSrc(image);
      setProgress("", 0, false);
      createAlert('Playlist thumbnail generated successfully', 'success');

    } catch (error) {
      log.error('Unhandled error in generateThumbnail:', error);
      createAlert(`An unexpected error occurred: ${getErrorMessage(error)}`, 'error');
      setProgress("", 0, false);
    }
  };

  useEscapeToClose(handleClose);

  return ReactDOM.createPortal(
    <AnimatePresence>
      {true && (
        <motion.div
          className={`fixed top-(--app-header-h) left-0 right-0 bottom-(--app-footer-h) z-40 backdrop-blur-sm flex justify-center items-center ${isOverlayVisible ? "opacity-100" : "opacity-0"
            } bg-neutral-900/30`}
          initial={{ opacity: 0 }}
          animate={{ opacity: isOverlayVisible ? 1 : 0 }}
          exit={{ opacity: 0 }}
          onClick={handleClose}
        >
          <motion.div
            className="absolute left-0 top-0 h-full w-2/3 max-w-2xl lg:max-w-4xl rounded-r-2xl bg-white/95 dark:bg-neutral-900/95 backdrop-blur-md shadow-2xl border-r border-y border-white/20 dark:border-white/5 overflow-hidden flex flex-col"
            initial={{ x: "-100%" }}
            animate={{ x: isPanelOpen ? "0%" : "-100%" }}
            exit={{ x: "-100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            ref={focusTrapRef}
            onClick={(e) => e.stopPropagation()}
          >
            <motion.div
              className="z-10 sticky top-0 bg-white/50 dark:bg-neutral-900/50 backdrop-blur-md p-4 border-b border-neutral-200 dark:border-neutral-800 flex justify-between items-center"
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1, type: "spring" }}
            >
              <div className="flex items-center">
                <motion.h2
                  className="text-lg font-bold flex items-center gap-2 text-neutral-800 dark:text-neutral-100"
                  whileHover={{ scale: 1.01 }}
                >
                  <FaImage className="text-amber-500" />
                  Playlist Thumbnail Settings
                </motion.h2>
              </div>
              <motion.button
                className="text-neutral-500 hover:text-red-500 p-2 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                onClick={handleClose}
                whileHover={{ rotate: 90 }}
                whileTap={{ scale: 0.9 }}
              >
                <FaTimes size={18} />
              </motion.button>
            </motion.div>

            <div className="flex-1 overflow-auto custom-scrollbar p-6">
              <form onSubmit={generateThumbnail} className='space-y-6'>

                {/* Background Image - File upload comes first */}
                <div className='bg-neutral-50/50 dark:bg-neutral-800/30 p-4 rounded-xl border border-neutral-200 dark:border-neutral-700/50 shadow-sm'>
                  <h2 className='text-sm font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-4 flex items-center gap-2'>
                    <FaCloudUploadAlt className="text-amber-500" /> Background Image
                  </h2>
                  <NativeFileUpload
                    accepts="any"
                    onFileSelect={setCustomBackgroundPath}
                    currentPath={customBackgroundPath}
                    label="Background Source"
                    helperText="Click to browse image/video or drag & drop"
                  />
                </div>

                {/* Playlist Details */}
                <div className='bg-neutral-50/50 dark:bg-neutral-800/30 p-4 rounded-xl border border-neutral-200 dark:border-neutral-700/50 shadow-sm'>
                  <h2 className='text-sm font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-4 flex items-center gap-2'>
                    <FaList className="text-amber-500" /> Playlist Details
                  </h2>
                  <PlaylistThumbnailInfoSection
                    month={month}
                    setMonth={setMonth}
                  />
                </div>

                {/* Preview Section */}
                {customBackgroundPath && (
                  <div className='bg-neutral-50/50 dark:bg-neutral-800/30 p-4 rounded-xl border border-neutral-200 dark:border-neutral-700/50 shadow-sm'>
                    <div className='flex items-center justify-between mb-4 pb-2 border-b border-neutral-200 dark:border-neutral-700/50'>
                      <h2 className='text-sm font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 flex items-center gap-2'>
                        <FaImage className="text-amber-500" /> Preview
                      </h2>
                      {previewSrc && previewSrc.startsWith('data:') && (
                        <button
                          type="button"
                          onClick={refreshVideoPreview}
                          disabled={isLoading}
                          className={`text-xs bg-white dark:bg-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-600 border border-neutral-200 dark:border-neutral-600 text-neutral-600 dark:text-neutral-300 px-2 py-1 rounded-lg flex items-center gap-1 transition-colors ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
                          title="Get a different random frame"
                        >
                          {isLoading ? <FaSpinner className="animate-spin" size={10} /> : <FaSync size={10} />} Refresh Frame
                        </button>
                      )}
                    </div>
                    {previewSrc && (
                      <div className="flex justify-center">
                        <div className="relative w-48 h-48 bg-neutral-200 dark:bg-neutral-700 rounded-lg overflow-hidden shadow-inner ring-1 ring-neutral-900/5 dark:ring-white/10">
                          <img
                            src={previewSrc}
                            alt="Background preview"
                            className="absolute inset-0 w-full h-full object-cover"
                          />
                        </div>
                      </div>
                    )}
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-2 text-center">
                      Image will be auto-cropped to 1:1 square (centered)
                    </p>
                  </div>
                )}
              </form>
            </div>

            {/* Sticky footer with Generate button */}
            <div className='sticky bottom-0 bg-white/80 dark:bg-neutral-900/80 backdrop-blur-md p-4 border-t border-neutral-200 dark:border-neutral-800 flex justify-end items-center gap-3'>
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2 rounded-lg text-sm font-medium text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
              >
                Cancel
              </button>
              <motion.button
                type="button"
                onClick={generateThumbnail}
                className='bg-blue-500 hover:bg-blue-600 text-white px-6 py-2.5 text-sm rounded-lg shadow-lg shadow-blue-500/20 font-semibold flex items-center gap-2'
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                <FaCheck size={14} />
                Generate Thumbnail
              </motion.button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};

export default PlaylistThumbnailForm;
