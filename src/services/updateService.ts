/**
 * Self-update via tauri-plugin-updater (signed bundles).
 *
 * The GitHub releases list decides which release the user's channel points at (latest stable,
 * or newest overall on the dev channel). That release's latest.json is then checked and installed
 * by the Rust `check_update` / `install_update` commands, which verify the signature first.
 */

import { Channel, invoke } from '@tauri-apps/api/core';
import { getVersion } from '@tauri-apps/api/app';

import log from '../utils/log';
import { devBranchSetting } from '../state/appState';

const GITHUB_RELEASES_URL = 'https://api.github.com/repos/Spoekle/SSRM-automation/releases';
const RELEASE_DOWNLOAD_BASE = 'https://github.com/Spoekle/SSRM-automation/releases/download';

export interface UpdateProgress {
    event: 'Started' | 'Progress' | 'Finished';
    contentLength?: number;
    downloaded?: number;
    chunkLength?: number;
}

export interface ReleaseInfo {
    version: string;
    notes: string | null;
    date: string | null;
    isBetaVersion: boolean;
}

export interface UpdateCheckResult {
    available: boolean;
    version?: string;
    notes?: string;
    date?: string;
    release?: ReleaseInfo;
    isBetaVersion?: boolean;
}

interface GitHubRelease {
    tag_name: string;
    prerelease: boolean;
    draft: boolean;
}

/** Shape returned by the Rust `check_update` command */
interface RustUpdateInfo {
    version: string;
    currentVersion: string;
    notes: string | null;
    date: string | null;
}

type RustDownloadEvent =
    | { event: 'Started'; data: { contentLength: number | null } }
    | { event: 'Progress'; data: { chunkLength: number } }
    | { event: 'Finished' };

function isDevChannel(): boolean {
    return devBranchSetting.get();
}

/** "3.1.0-4" (bundle format) and "3.1.0-beta.4" (tag format) are both prereleases */
function isPrerelease(version: string): boolean {
    return version.replace(/^v/, '').includes('-');
}

/** Show versions the way tags are written: "3.1.0-4" → "3.1.0-beta.4" */
function toDisplayVersion(version: string): string {
    const clean = version.replace(/^v/, '');
    const match = clean.match(/^(\d+\.\d+\.\d+)-(\d+)$/);
    return match ? `${match[1]}-beta.${match[2]}` : clean;
}

async function fetchTargetRelease(useDevChannel: boolean): Promise<GitHubRelease | null> {
    const response = await fetch(GITHUB_RELEASES_URL, {
        headers: { Accept: 'application/vnd.github.v3+json' },
    });
    if (!response.ok) {
        throw new Error(`GitHub API error: ${response.status} ${response.statusText}`);
    }

    // GitHub lists releases newest first
    const releases = (await response.json() as GitHubRelease[]).filter((r) => !r.draft);
    if (useDevChannel) {
        return releases[0] ?? null;
    }
    return releases.find((r) => !r.prerelease && !isPrerelease(r.tag_name)) ?? null;
}

let pendingRelease: ReleaseInfo | null = null;

export async function checkForUpdate(): Promise<UpdateCheckResult> {
    const useDevChannel = isDevChannel();
    const currentVersion = await getVersion().catch(() => '0.0.0');

    const release = await fetchTargetRelease(useDevChannel);
    if (!release) {
        log.info('[UpdateService] No release found for this channel');
        return { available: false };
    }

    // Moving from a beta build to the stable channel is a downgrade, which the updater
    // only accepts when explicitly allowed
    const allowDowngrade = !useDevChannel && isPrerelease(currentVersion);
    const endpoint = `${RELEASE_DOWNLOAD_BASE}/${release.tag_name}/latest.json`;

    log.info(
        `[UpdateService] Current ${currentVersion}, channel ${useDevChannel ? 'dev' : 'stable'}, checking ${endpoint}`
    );

    const info = await invoke<RustUpdateInfo | null>('check_update', { endpoint, allowDowngrade });
    if (!info) {
        pendingRelease = null;
        return { available: false };
    }

    const version = toDisplayVersion(info.version);
    const isBetaVersion = isPrerelease(info.version);
    pendingRelease = { version, notes: info.notes, date: info.date, isBetaVersion };

    return {
        available: true,
        version,
        notes: info.notes ?? undefined,
        date: info.date ?? undefined,
        release: pendingRelease,
        isBetaVersion,
    };
}

/**
 * Install the update found by the last checkForUpdate(). The app restarts when done
 * (on Windows the installer closes it), so this normally never resolves.
 */
export async function downloadAndInstallUpdate(
    _release: ReleaseInfo,
    onProgress?: (progress: UpdateProgress) => void
): Promise<void> {
    if (!pendingRelease) {
        throw new Error('No update pending; check for updates first');
    }

    let downloaded = 0;
    let contentLength: number | undefined;
    const channel = new Channel<RustDownloadEvent>();
    channel.onmessage = (message) => {
        switch (message.event) {
            case 'Started':
                contentLength = message.data.contentLength ?? undefined;
                onProgress?.({ event: 'Started', contentLength, downloaded: 0 });
                break;
            case 'Progress':
                downloaded += message.data.chunkLength;
                onProgress?.({
                    event: 'Progress',
                    contentLength,
                    downloaded,
                    chunkLength: message.data.chunkLength,
                });
                break;
            case 'Finished':
                onProgress?.({ event: 'Finished', contentLength, downloaded });
                break;
        }
    };

    log.info(`[UpdateService] Installing ${pendingRelease.version}`);
    await invoke('install_update', { onEvent: channel });
}

export async function checkAndInstallUpdate(
    onProgress?: (progress: UpdateProgress) => void
): Promise<boolean> {
    const result = await checkForUpdate();
    if (result.available && result.release) {
        await downloadAndInstallUpdate(result.release, onProgress);
        return true;
    }
    return false;
}
