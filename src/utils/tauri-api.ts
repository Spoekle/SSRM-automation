// Native file dialogs (open / save). Rust commands live in src/api/commands.ts.
import { invoke } from '@tauri-apps/api/core';
import { open, save } from '@tauri-apps/plugin-dialog';
import { dirname, downloadDir, join } from '@tauri-apps/api/path';
import log from './log';

// Remember the folder of the last save so the next save dialog opens there
const LAST_SAVE_DIR_KEY = 'lastSaveDir';

// Where a save dialog opens: the last folder saved to, otherwise Downloads
// (Windows would otherwise start in Documents).
export async function getDefaultSavePath(defaultName: string): Promise<string> {
  try {
    const dir = localStorage.getItem(LAST_SAVE_DIR_KEY) || (await downloadDir());
    return await join(dir, defaultName);
  } catch {
    return defaultName;
  }
}

export async function rememberSaveDir(path: string): Promise<void> {
  try {
    localStorage.setItem(LAST_SAVE_DIR_KEY, await dirname(path));
  } catch {
    // Not critical: the next dialog just opens in the default folder
  }
}

export const nativeDialog = {
  selectVideoFile: async (): Promise<string | null> => {
    return nativeDialog.selectFile('video');
  },

  selectFile: async (type: 'image' | 'video' | 'any' = 'any'): Promise<string | null> => {
    try {
      let filters = [];
      if (type === 'video') {
        filters = [{ name: 'Video', extensions: ['mp4', 'mkv', 'avi', 'mov'] }];
      } else if (type === 'image') {
        filters = [{ name: 'Image', extensions: ['png', 'jpg', 'jpeg', 'webp'] }];
      } else {
        filters = [{ name: 'Media', extensions: ['png', 'jpg', 'jpeg', 'webp', 'mp4', 'mkv', 'avi', 'mov'] }];
      }

      const file = await open({
        multiple: false,
        filters: filters
      });
      return typeof file === 'string' ? file : null;
    } catch (e) {
      log.error('Dialog error:', e);
      return null;
    }
  },

  saveImage: async (base64Data: string, defaultName: string): Promise<boolean> => {
    try {
      log.info('[saveImage] Opening save dialog for:', defaultName);
      const path = await save({
        defaultPath: await getDefaultSavePath(defaultName),
        filters: [{ name: 'Image', extensions: ['png', 'jpg'] }]
      });

      if (!path) {
        log.info('[saveImage] User cancelled save dialog');
        return false;
      }

      log.info('[saveImage] Saving to path:', path);
      log.info('[saveImage] Data length:', base64Data.length);

      await invoke('save_file', { path, dataBase64: base64Data });
      await rememberSaveDir(path);
      log.info('[saveImage] File saved successfully');
      return true;
    } catch (e) {
      log.error('[saveImage] Save error:', e);
      return false;
    }
  },

  saveFile: async (base64Data: string, defaultName: string, filters: { name: string; extensions: string[] }[]): Promise<boolean> => {
    try {
      log.info('[saveFile] Opening save dialog for:', defaultName);
      const path = await save({
        defaultPath: await getDefaultSavePath(defaultName),
        filters: filters
      });

      if (!path) {
        log.info('[saveFile] User cancelled save dialog');
        return false;
      }

      log.info('[saveFile] Saving to path:', path);
      log.info('[saveFile] Data length:', base64Data.length);

      await invoke('save_file', { path, dataBase64: base64Data });
      await rememberSaveDir(path);
      log.info('[saveFile] File saved successfully');
      return true;
    } catch (e) {
      log.error('[saveFile] Save error:', e);
      return false;
    }
  }
};
