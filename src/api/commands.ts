/**
 * Typed wrappers around the Rust commands in src-tauri/src/lib.rs.
 *
 * Keep argument names in camelCase: Tauri maps them to the snake_case
 * parameter names on the Rust side.
 */

import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import type { StarRatings } from '../types';

/** The parts of a BeatSaver map response the renderers read. */
export interface MapPayload {
  id: string;
  metadata: object;
  versions: object[];
}

export type Difficulty = keyof StarRatings;

// Image generation (each returns a PNG data URL)

export function generateCard(map: MapPayload, starRatings: StarRatings, useBackground = true): Promise<string> {
  return invoke('generate_card', { mapData: map, starRatings, useBackground });
}

export function generateReweightCard(
  map: MapPayload,
  oldStarRatings: StarRatings,
  newStarRatings: StarRatings,
  chosenDiff: Difficulty
): Promise<string> {
  return invoke('generate_reweight_card', { mapData: map, oldStarRatings, newStarRatings, chosenDiff });
}

export function generateSsrmThumbnail(
  map: MapPayload,
  chosenDiff: string,
  starRatings: StarRatings,
  backgroundImage: string
): Promise<string> {
  return invoke('generate_ssrm_thumbnail', { mapData: map, chosenDiff, starRatings, backgroundImage });
}

/** `background` is a file path, URL or data URL. */
export function generateBatchThumbnail(background: string, month: string): Promise<string> {
  return invoke('generate_batch_thumbnail', { backgroundUrl: background, month });
}

/** `background` is a file path, URL or data URL. */
export function generatePlaylistThumbnail(background: string, month: string): Promise<string> {
  return invoke('generate_playlist_thumbnail', { backgroundUrl: background, month });
}

// Background helpers

/** Grab a frame from a video file with FFmpeg; returns a PNG data URL. */
export function generateVideoThumbnail(videoPath: string): Promise<string> {
  return invoke('generate_video_thumbnail', { videoPath, videoData: null });
}

export function readImageAsBase64(imagePath: string): Promise<string> {
  return invoke('read_image_as_base64', { imagePath });
}

export const VIDEO_EXTENSIONS = ['mp4', 'mkv', 'avi', 'mov'];

export function isVideoPath(path: string): boolean {
  return VIDEO_EXTENSIONS.includes(path.split('.').pop()?.toLowerCase() ?? '');
}

/** Load a chosen background file as a data URL (a frame for videos, the image itself otherwise). */
export function loadBackground(path: string): Promise<string> {
  return isVideoPath(path) ? generateVideoThumbnail(path) : readImageAsBase64(path);
}

// FFmpeg

export function checkFfmpeg(): Promise<boolean> {
  return invoke('check_ffmpeg');
}

export function installFfmpeg(reinstall = false): Promise<boolean> {
  return invoke(reinstall ? 'reinstall_ffmpeg' : 'install_ffmpeg');
}

/** Progress messages emitted by install_ffmpeg. */
export function onFfmpegInstallProgress(callback: (message: string) => void): Promise<UnlistenFn> {
  return listen<string>('ffmpeg-install-progress', (event) => callback(event.payload));
}

// Service status

export function checkScoreSaber(): Promise<boolean> {
  return invoke('check_scoresaber');
}

export function checkBeatSaver(): Promise<boolean> {
  return invoke('check_beatsaver');
}

// Developer tools

export function openDevtools(): Promise<void> {
  return invoke('open_devtools');
}
