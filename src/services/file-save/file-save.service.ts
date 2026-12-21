import { downloadBlob } from './download';
import { FILE_SAVE_CANCELLED_ERROR, FILE_SAVE_PICKER } from './file-save.constants';

import type {
  FileSaveOutcome,
  FileToSave,
  PickedFile,
  PickerAnswer,
  SaveFilePicker,
} from '../../types/file-save.types';

const isSaveFilePicker = (value: unknown): value is SaveFilePicker => typeof value === 'function';

/** Chrome's save window, where the browser has one. */
const savePicker = (): SaveFilePicker | undefined => {
  const picker: unknown = Reflect.get(window, FILE_SAVE_PICKER);
  return isSaveFilePicker(picker) ? picker.bind(window) : undefined;
};

// By its name, not `instanceof`: the browser's DOMException is not always an Error of this realm.
const isCancelled = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && 'name' in error && error.name === FILE_SAVE_CANCELLED_ERROR;

const download = ({ blob, name }: FileToSave): FileSaveOutcome => {
  downloadBlob(blob, name);
  return { kind: 'downloaded', name };
};

/** Asks the save window where to write: cancelled by the teacher, or refused by the browser, it gives no place. */
const pickFile = async ({
  file,
  picker,
}: {
  readonly file: FileToSave;
  readonly picker: SaveFilePicker;
}): Promise<PickerAnswer> => {
  try {
    const picked = await picker({
      suggestedName: file.name,
      types: [{ accept: { [file.type.mime]: [file.type.extension] }, description: file.type.description }],
    });
    return { file: picked, kind: 'picked' };
  } catch (error) {
    return isCancelled(error) ? { kind: 'cancelled' } : { kind: 'refused' };
  }
};

/** Writes the file where the teacher picked: a USB key pulled out, or a drive full, writes nothing. */
const writeFile = async ({
  blob,
  picked,
}: {
  readonly blob: Blob;
  readonly picked: PickedFile;
}): Promise<FileSaveOutcome> => {
  try {
    const writable = await picked.createWritable();
    await writable.write(blob);
    await writable.close();
    return { kind: 'saved', name: picked.name };
  } catch {
    return { kind: 'writeFailed' };
  }
};

const saveWithPicker = async ({
  file,
  picker,
}: {
  readonly file: FileToSave;
  readonly picker: SaveFilePicker;
}): Promise<FileSaveOutcome> => {
  const answer = await pickFile({ file, picker });
  if (answer.kind === 'cancelled') {
    return answer;
  }
  // A window the browser refused to open still gives the teacher the file, in the downloads.
  return answer.kind === 'picked' ? writeFile({ blob: file.blob, picked: answer.file }) : download(file);
};

/**
 * Saves a file the teacher's way: in Chrome's save window, onto the USB key or the school's drive; where there is
 * none, as in Safari, in the downloads, within the tap. Call it from the tap, with the file already made.
 */
export const saveFile = (file: FileToSave): Promise<FileSaveOutcome> => {
  const picker = savePicker();
  return picker ? saveWithPicker({ file, picker }) : Promise.resolve(download(file));
};
