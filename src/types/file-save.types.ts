/** What kind of file is saved, as the save window offers it: its name for the teacher, its type and its extension. */
export interface SavedFileType {
  readonly description: string;
  readonly mime: string;
  readonly extension: string;
}

/** A file to save, made before the tap that saves it. */
export interface FileToSave {
  readonly blob: Blob;
  readonly name: string;
  readonly type: SavedFileType;
}

/**
 * How a save ended: written where the teacher picked in the save window, put in the downloads, cancelled in the save
 * window, or not written where picked, as on a USB key pulled out.
 */
export type FileSaveOutcome =
  | { readonly kind: 'saved'; readonly name: string }
  | { readonly kind: 'downloaded'; readonly name: string }
  | { readonly kind: 'cancelled' }
  | { readonly kind: 'writeFailed' };

/** The options of the browser's save window, as far as the app uses them. */
export interface SaveFilePickerOptions {
  readonly suggestedName: string;
  readonly types: readonly {
    readonly description: string;
    readonly accept: Readonly<Record<string, readonly string[]>>;
  }[];
}

/** The place picked in the save window, as far as the app writes to it. */
export interface PickedFile {
  readonly name: string;
  createWritable(): Promise<{ write(data: Blob): Promise<void>; close(): Promise<void> }>;
}

/** Chrome's save window: absent from Safari. */
export type SaveFilePicker = (options: SaveFilePickerOptions) => Promise<PickedFile>;

/** What the save window gave: a place to write to, nothing as it was cancelled, or nothing as it did not open. */
export type PickerAnswer =
  | { readonly kind: 'picked'; readonly file: PickedFile }
  | { readonly kind: 'cancelled' }
  | { readonly kind: 'refused' };
