import { i18n } from '../../i18n/i18n';
import {
  BACKUP_CANCELLED_ERROR,
  BACKUP_DOWNLOAD_URL_LIFETIME_MS,
  BACKUP_EXTENSION,
  BACKUP_MIME_TYPE,
} from './backup.constants';

import type { BackupSaveOutcome, SaveFilePicker } from '../../types/backup.types';

const isSaveFilePicker = (value: unknown): value is SaveFilePicker => typeof value === 'function';

/** Chrome's save window, where the browser has one. */
const savePicker = (): SaveFilePicker | undefined => {
  const picker: unknown = Reflect.get(window, 'showSaveFilePicker');
  return isSaveFilePicker(picker) ? picker.bind(window) : undefined;
};

// By its name, not `instanceof`: the browser's DOMException is not always an Error of this realm.
const isCancelled = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && 'name' in error && error.name === BACKUP_CANCELLED_ERROR;

/**
 * Puts the file in the browser's downloads. Synchronous on purpose: Safari downloads only from within the tap that
 * asked. Its address lives on a while, as Safari reads it after the tap.
 */
const downloadBackupFile = ({ blob, name }: { readonly blob: Blob; readonly name: string }): BackupSaveOutcome => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), BACKUP_DOWNLOAD_URL_LIFETIME_MS);
  return { kind: 'downloaded', name };
};

/** Writes the file where the teacher chose in the save window; cancelled, nothing is written. */
const writeWithPicker = async ({
  blob,
  name,
  picker,
}: {
  readonly blob: Blob;
  readonly name: string;
  readonly picker: SaveFilePicker;
}): Promise<BackupSaveOutcome> => {
  try {
    const handle = await picker({
      suggestedName: name,
      types: [
        { accept: { [BACKUP_MIME_TYPE]: [BACKUP_EXTENSION] }, description: i18n.t('apps.launcher.backup.fileType') },
      ],
    });
    const writable = await handle.createWritable();
    await writable.write(blob);
    await writable.close();
    return { kind: 'saved', name: handle.name };
  } catch (error) {
    // Any other failure, such as a window the browser refused to open, still gives the teacher the file.
    return isCancelled(error) ? { kind: 'cancelled' } : downloadBackupFile({ blob, name });
  }
};

/**
 * Saves a backup file the teacher's way: in Chrome's save window, onto the USB key or the school's drive; where there
 * is none, as in Safari, in the downloads, within the tap. Call it from the tap, with the file already made.
 */
export const saveBackupFile = ({
  blob,
  name,
}: {
  readonly blob: Blob;
  readonly name: string;
}): Promise<BackupSaveOutcome> => {
  const picker = savePicker();
  return picker ? writeWithPicker({ blob, name, picker }) : Promise.resolve(downloadBackupFile({ blob, name }));
};
