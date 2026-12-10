import React, { useState, useEffect, forwardRef, useImperativeHandle } from 'react';
import { motion } from 'framer-motion';
import { FaTimes } from 'react-icons/fa';
import log from '../../utils/log';
import { useConfirmationModal } from '../../contexts/ConfirmationModalContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useNotifications } from '../../contexts/NotificationContext';
import { useEscapeToClose } from '../../hooks/useEscapeToClose';
import { useMapInfo } from '../../hooks/useMapInfo';
import { usePersistent } from '../../utils/persistentStore';
import { devBranchSetting, latestStableVersionSetting } from '../../state/appState';
import { determineBestUpdateVersion } from '../../helpers/versionHelpers';
import { checkFfmpeg as checkFfmpegInstalled, installFfmpeg, onFfmpegInstallProgress } from '../../api/commands';
import { checkForUpdate, downloadAndInstallUpdate, UpdateProgress } from '../../services/updateService';

// Section components
import ThemeSection from './components/ThemeSection';
import DataManagementSection from './components/DataManagementSection';
import FFmpegSection from './components/FFmpegSection';
import UpdateSection from './components/UpdateSection';
import BranchSection from './components/BranchSection';
import DeveloperToolsSection from './components/DeveloperToolsSection';
import CreditsSection from './components/CreditsSection';

export interface SettingsHandles {
  close: () => void;
}

interface SettingsProps {
  onClose: () => void;
  appVersion: string;
  latestVersion: string;
  showUpdateTab?: boolean;
  isVersionLoading?: boolean;
  isDevBranch?: boolean;
  getLatestVersion?: () => void;
}

const Settings = forwardRef<SettingsHandles, SettingsProps>(
  ({ onClose, getLatestVersion, appVersion, latestVersion, showUpdateTab = false, isVersionLoading = false, isDevBranch = false }, ref) => {
    // Panel state
    const [isPanelOpen, setIsPanelOpen] = useState(false);
    const [isOverlayVisible, setIsOverlayVisible] = useState(false);

    // Theme state
    const { theme, setTheme } = useTheme();

    // Branch state
    const [isDevMode, setIsDevMode] = usePersistent(devBranchSetting);

    // FFmpeg state
    const [ffmpegInstalled, setFfmpegInstalled] = useState<boolean | null>(null);
    const [ffmpegLoading, setFfmpegLoading] = useState(false);
    const [installStatus, setInstallStatus] = useState("");
    const [installProgressPercent, setInstallProgressPercent] = useState<number | null>(null);

    // Data management state
    const { mapInfo } = useMapInfo();
    const loadedMapInfo = mapInfo ? JSON.stringify(mapInfo) : null;

    // Update state
    const [isUpdating, setIsUpdating] = useState(false);
    const [updateProgress, setUpdateProgress] = useState("");
    const [latestStableVersion] = usePersistent(latestStableVersionSetting);
    const [shouldUpdateToStable, setShouldUpdateToStable] = useState<boolean>(false);

    const updateSectionRef = React.useRef<HTMLDivElement>(null);
    const { showConfirmation } = useConfirmationModal();
    const { createAlert } = useNotifications();

    // Animation variants
    const sectionVariants = {
      hidden: { opacity: 0, y: 20 },
      visible: (i: number) => ({
        opacity: 1,
        y: 0,
        transition: {
          delay: i * 0.1,
          duration: 0.5,
          ease: "easeOut" as const,
        },
      }),
    };

    // Effects
    useEffect(() => {
      if (appVersion && latestVersion) {
        const latestBetaVersion = latestVersion.includes('-') ? latestVersion : null;
        const updateInfo = determineBestUpdateVersion(
          appVersion,
          latestStableVersion || null,
          latestBetaVersion,
          isDevBranch
        );
        setShouldUpdateToStable(updateInfo.useStable);
      }
    }, [appVersion, latestVersion, latestStableVersion, isDevBranch]);

    useEffect(() => {
      setIsOverlayVisible(true);
      setIsPanelOpen(true);

      if (showUpdateTab && updateSectionRef.current) {
        setTimeout(() => {
          updateSectionRef.current?.scrollIntoView({ behavior: "smooth" });
        }, 300);
      }
    }, [showUpdateTab]);

    useEffect(() => {
      checkFfmpeg();
      const unlisten = onFfmpegInstallProgress(updateInstallStatus);
      return () => {
        unlisten.then((fn) => fn()).catch(() => undefined);
      };
    }, []);

    // Handlers
    const updateApplication = async () => {
      try {
        setIsUpdating(true);
        setUpdateProgress("Checking for updates...");

        const result = await checkForUpdate();

        if (!result.available || !result.release) {
          setUpdateProgress("No update available");
          setIsUpdating(false);
          return;
        }

        const betaLabel = result.isBetaVersion ? ' (beta)' : '';
        setUpdateProgress(`Downloading v${result.version}${betaLabel}...`);

        await downloadAndInstallUpdate(result.release, (progress: UpdateProgress) => {
          if (progress.event === 'Progress' && progress.contentLength) {
            const percent = Math.round((progress.downloaded! / progress.contentLength) * 100);
            setUpdateProgress(`Downloading... ${percent}%`);
          } else if (progress.event === 'Finished') {
            setUpdateProgress("Launching installer...");
          }
        });
        // App will restart automatically after install
      } catch (error) {
        log.error("Error updating application:", error);
        setIsUpdating(false);
        setUpdateProgress("");
        const reason = error instanceof Error ? error.message : String(error);
        createAlert(`Failed to update the application: ${reason}`, "error");
      }
    };

    const updateInstallStatus = (progressMessage: string) => {
      setInstallStatus(progressMessage);
      const match = progressMessage.match(/(\d+)%/);
      setInstallProgressPercent(match ? parseInt(match[1], 10) : null);
    };

    const checkFfmpeg = async () => {
      try {
        const installed = await checkFfmpegInstalled();
        setFfmpegInstalled(installed);
      } catch (error) {
        log.error("Error checking ffmpeg:", error);
        setFfmpegInstalled(false);
      }
    };

    const handleFfmpegAction = async (type: "install" | "reinstall") => {
      setFfmpegLoading(true);
      setInstallStatus("");
      setInstallProgressPercent(null);
      try {
        await installFfmpeg(type === "reinstall");
        createAlert("FFmpeg installed successfully", "success");
      } catch (err) {
        log.error(`Error ${type}ing ffmpeg:`, err);
        createAlert(`FFmpeg ${type} failed: ${err instanceof Error ? err.message : String(err)}`, "error");
      } finally {
        setFfmpegLoading(false);
        checkFfmpeg();
      }
    };

    const toggleBranch = () => {
      const newBranchSetting = !isDevMode;
      const switchToDev = !isDevMode;

      if (switchToDev) {
        showConfirmation({
          title: "Switch to Development Branch",
          message: "Switching to development branch will install pre-release versions which may contain bugs or incomplete features. Continue?",
          confirmText: "Switch",
          cancelText: "Cancel",
          onConfirm: () => {
            applyBranchChange(newBranchSetting);
            getLatestVersion && getLatestVersion();
            window.location.reload();
          }
        });
      } else {
        showConfirmation({
          title: "Switch to Stable Branch",
          message: "Are you sure you want to switch to the stable branch? This will downgrade to the latest stable version.",
          confirmText: "Switch",
          cancelText: "Cancel",
          onConfirm: () => {
            applyBranchChange(newBranchSetting);
            getLatestVersion && getLatestVersion();
            window.location.reload();
          }
        });
      }
    };

    const applyBranchChange = (newBranchSetting: boolean) => {
      setIsDevMode(newBranchSetting);
    };

    const resetLocalStorage = () => {
      showConfirmation({
        title: "Reset All Local Storage",
        message: "Are you sure you want to reset all local storage? This will clear all saved settings and data.",
        confirmText: "Reset All",
        cancelText: "Cancel",
        onConfirm: () => {
          localStorage.clear();
          window.location.reload();
        }
      });
    };

    const handleClose = () => {
      setIsPanelOpen(false);
      setIsOverlayVisible(false);
      setTimeout(() => onClose(), 300);
    };

    useEscapeToClose(handleClose);

    useImperativeHandle(ref, () => ({ close: handleClose }));

    return (
      <>
        <motion.div
          className={`fixed top-(--app-header-h) left-0 right-0 bottom-(--app-footer-h) z-40 backdrop-blur-sm flex justify-center items-center ${isOverlayVisible ? "opacity-100" : "opacity-0"
            } bg-neutral-900/30`}
          initial={{ opacity: 0 }}
          animate={{ opacity: isOverlayVisible ? 1 : 0 }}
          onClick={handleClose}
        >
          <motion.div
            className="absolute right-0 top-0 h-full w-2/3 max-w-2xl rounded-l-2xl bg-white/95 dark:bg-neutral-900/95 backdrop-blur-md shadow-2xl border-l border-y border-white/20 dark:border-white/5 overflow-y-auto custom-scrollbar"
            initial={{ x: "100%" }}
            animate={{ x: isPanelOpen ? "0%" : "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            onClick={(e) => e.stopPropagation()}
            id="settings-panel"
          >
            {/* Header */}
            <motion.div
              className="z-10 sticky top-0 bg-white/50 dark:bg-neutral-900/50 backdrop-blur-md p-3 border-b border-neutral-200 dark:border-neutral-800 flex justify-between items-center"
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1, type: "spring" }}
            >
              <motion.h2
                className="text-lg font-bold flex items-center gap-2 text-neutral-800 dark:text-neutral-100"
                whileHover={{ scale: 1.01 }}
              >
                Settings
              </motion.h2>
              <motion.button
                onClick={handleClose}
                className="p-2 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                whileHover={{ scale: 1.1, rotate: 90 }}
                whileTap={{ scale: 0.9 }}
              >
                <FaTimes size={16} className="text-neutral-500 hover:text-red-500 transition-colors" />
              </motion.button>
            </motion.div>

            {/* Content */}
            <div className="p-5">
              <div className="space-y-5">
                <ThemeSection
                  theme={theme}
                  setTheme={setTheme}
                  sectionVariants={sectionVariants}
                />

                <DataManagementSection
                  loadedMapInfo={loadedMapInfo}
                  resetLocalStorage={resetLocalStorage}
                  sectionVariants={sectionVariants}
                />

                <FFmpegSection
                  ffmpegInstalled={ffmpegInstalled}
                  ffmpegLoading={ffmpegLoading}
                  installStatus={installStatus}
                  installProgressPercent={installProgressPercent}
                  handleFfmpegAction={handleFfmpegAction}
                  sectionVariants={sectionVariants}
                />

                <UpdateSection
                  sectionRef={updateSectionRef}
                  appVersion={appVersion}
                  latestVersion={latestVersion}
                  latestStableVersion={latestStableVersion}
                  isVersionLoading={isVersionLoading}
                  isDevBranch={isDevBranch}
                  isUpdating={isUpdating}
                  updateProgress={updateProgress}
                  shouldUpdateToStable={shouldUpdateToStable}
                  updateApplication={updateApplication}
                  getLatestVersion={getLatestVersion}
                  sectionVariants={sectionVariants}
                />

                <BranchSection
                  isDevMode={isDevMode}
                  toggleBranch={toggleBranch}
                  sectionVariants={sectionVariants}
                />

                <DeveloperToolsSection sectionVariants={sectionVariants} />

                <CreditsSection sectionVariants={sectionVariants} />
              </div>
            </div>
          </motion.div>
        </motion.div>
      </>
    );
  },
);

export default Settings;
