import { useState, useRef, useEffect } from 'react';
import { FaCog } from 'react-icons/fa';
import { checkBeatSaver, checkScoreSaber } from '../../api/commands';
import Settings, { SettingsHandles } from '../../pages/Settings/Settings';
import log from '../../utils/log';
import { determineBestUpdateVersion } from '../../helpers/versionHelpers';
import { useCssVarHeight } from '../../hooks/useCssVarHeight';
import { latestStableVersionSetting } from '../../state/appState';

interface FooterProps {
  appVersion: string;
  latestVersion: string;
  isVersionLoading?: boolean;
  isDevBranch?: boolean;
  getLatestVersion: () => void;
}

interface ApiStatus {
  ScoreSaber: boolean | null;
  BeatSaver: boolean | null;
}

const POLL_MS = 5 * 60 * 1000;

export default function Footer({
  appVersion,
  latestVersion,
  isVersionLoading = false,
  isDevBranch = false,
  getLatestVersion,
}: FooterProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showUpdateTab, setShowUpdateTab] = useState(false);
  const [hasUpdate, setHasUpdate] = useState(false);
  const [apiStatus, setApiStatus] = useState<ApiStatus>({ ScoreSaber: null, BeatSaver: null });

  const settingsRef = useRef<SettingsHandles>(null);
  const footerRef = useCssVarHeight<HTMLDivElement>('--app-footer-h');

  // Check the APIs on mount, then every 5 minutes while the window is visible
  useEffect(() => {
    const checkApis = async () => {
      const [ScoreSaber, BeatSaver] = await Promise.all([
        checkScoreSaber().catch(() => false),
        checkBeatSaver().catch(() => false),
      ]);
      setApiStatus({ ScoreSaber, BeatSaver });
    };

    let interval: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      if (interval) return;
      checkApis();
      interval = setInterval(checkApis, POLL_MS);
    };
    const stop = () => {
      if (interval) clearInterval(interval);
      interval = null;
    };
    const handleVisibility = () => (document.hidden ? stop() : start());

    if (!document.hidden) start();
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  useEffect(() => {
    if (isVersionLoading || !latestVersion) return;
    try {
      const stable = latestStableVersionSetting.get() || (!latestVersion.includes('-') ? latestVersion : null);
      const beta = latestVersion.includes('-') ? latestVersion : null;
      const info = determineBestUpdateVersion(appVersion, stable, beta, isDevBranch);
      setHasUpdate(info.shouldUpdate);
      if (info.shouldUpdate) log.info(`Footer: update to ${info.updateToVersion} available (${info.reason})`);
    } catch (error) {
      log.error('Error comparing versions:', error);
    }
  }, [appVersion, latestVersion, isVersionLoading, isDevBranch]);

  const openSettings = (updateTab: boolean) => {
    setShowUpdateTab(updateTab);
    setSettingsOpen(true);
  };

  const handleCogClick = () => {
    if (settingsOpen) settingsRef.current?.close();
    else openSettings(false);
  };

  const updateLabel =
    !isDevBranch && appVersion.includes('-') ? 'Switch to stable' : 'Update available';

  // Only show services that are down or still being checked
  const problems = (Object.entries(apiStatus) as [string, boolean | null][]).filter(([, ok]) => ok !== true);

  return (
    <>
      <div
        ref={footerRef}
        className="no-move flex-none grid grid-cols-[1fr_auto_1fr] items-center px-4 py-2.5 bg-white/80 dark:bg-neutral-900/80 backdrop-blur-md border-t border-neutral-200 dark:border-neutral-800 text-neutral-950 dark:text-neutral-200 transition-colors duration-200"
      >
        <div />

        <div className="flex items-center gap-3" aria-live="polite">
          {problems.map(([name, ok]) => (
            <div key={name} className="flex items-center gap-1.5" title={`${name}: ${ok === null ? 'Checking…' : 'Offline'}`}>
              <div className={`h-2 w-2 rounded-full ${ok === null ? 'bg-yellow-500 animate-pulse' : 'bg-red-500'}`} />
              <span className="text-xs text-neutral-500 dark:text-neutral-400">
                {name}{ok === false && ' offline'}
              </span>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleCogClick}
            title="Settings"
            aria-label="Settings"
            className="p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800 transition-colors duration-200"
          >
            <FaCog size={18} className="text-neutral-600 dark:text-neutral-400" />
          </button>

          {hasUpdate ? (
            <button
              type="button"
              onClick={() => openSettings(true)}
              title={updateLabel}
              className="flex items-center gap-1.5 rounded-sm bg-blue-500 hover:bg-blue-600 px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-white transition-colors"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-white" />
              v{appVersion} · {updateLabel}
            </button>
          ) : (
            <span className="text-[10px] uppercase tracking-wider font-medium text-neutral-500">
              v{appVersion}{isDevBranch && ' (dev)'}
            </span>
          )}
        </div>
      </div>

      {settingsOpen && (
        <Settings
          ref={settingsRef}
          isDevBranch={isDevBranch}
          appVersion={appVersion}
          getLatestVersion={getLatestVersion}
          latestVersion={latestVersion}
          showUpdateTab={showUpdateTab}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </>
  );
}
