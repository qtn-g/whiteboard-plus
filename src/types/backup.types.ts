import type { Result } from './result.types';
import type { Board, BoardId, StorageError, Stored, Worksheet, WorksheetFile, WorksheetId } from './storage.types';

/** A worksheet as a backup carries it: its record and its PDF file, byte for byte. */
export interface BackupWorksheet {
  readonly worksheet: Worksheet;
  readonly file: WorksheetFile;
}

/** The work a computer keeps: every board, and every worksheet with its file. Nothing of the room's settings. */
export interface BackupContent {
  readonly boards: readonly Board[];
  readonly worksheets: readonly BackupWorksheet[];
}

/** The work, as of when it was saved to a file. */
export interface Backup extends BackupContent {
  readonly savedAt: number;
}

/** What the file says of each worksheet besides its record: how many bytes of the file's end its PDF takes. */
export interface BackupManifestWorksheet {
  readonly worksheet: Worksheet;
  readonly fileSize: number;
}

/** The file's part written as JSON, after its mark: the records, and the sizes of the PDFs that follow it. */
export interface BackupManifest {
  readonly savedAt: number;
  readonly boards: readonly Board[];
  readonly worksheets: readonly BackupManifestWorksheet[];
}

/** What the file's header says once its format is known to read: how long its manifest is. */
export interface BackupHeader {
  readonly manifestLength: number;
}

/** Why a file is not restored: not a backup at all, a backup that does not read, or one from a newer Whiteboard+. */
export type BackupReadError = 'notBackup' | 'damaged' | 'newer';

/** Why a backup is refused, read or written. */
export type BackupRefusal = BackupReadError | StorageError;

/**
 * What a restore does with one board or worksheet of the file: adds it, replaces the one here with it, keeps the one
 * here, or leaves alone the one another pane shows.
 */
export type RestoreAction = 'add' | 'replace' | 'keep' | 'open';

/** A board or a worksheet by what a restore compares: its id, and when it was last changed. */
export interface DatedWork {
  readonly id: string;
  readonly updatedAt: number;
}

/** What this computer keeps, as a restore compares it. */
export interface KeptWork {
  readonly boards: readonly DatedWork[];
  readonly worksheets: readonly DatedWork[];
}

/** The boards and worksheets another pane shows now. */
export interface ShownWork {
  readonly boards: ReadonlySet<BoardId>;
  readonly worksheets: ReadonlySet<WorksheetId>;
}

export interface PlannedBoard {
  readonly action: RestoreAction;
  readonly board: Board;
}

export interface PlannedWorksheet {
  readonly action: RestoreAction;
  readonly entry: BackupWorksheet;
}

/** What the notice says once restored. */
export interface RestoreCounts {
  readonly added: number;
  readonly updated: number;
  readonly unchanged: number;
  readonly open: number;
}

export interface RestorePlan {
  readonly boards: readonly PlannedBoard[];
  readonly worksheets: readonly PlannedWorksheet[];
  readonly counts: RestoreCounts;
}

/** How many boards and worksheets this computer keeps, or a backup holds. */
export interface WorkCounts {
  readonly boards: number;
  readonly worksheets: number;
}

export interface BackupRepository {
  /** How many boards and worksheets are kept. */
  count(): Stored<WorkCounts>;
  /** Every board and worksheet kept, by its id and its last change. */
  readDates(): Stored<KeptWork>;
  /** Every board, and every worksheet with its file, read together. */
  readAll(): Stored<BackupContent>;
  /** Writes what a plan adds and replaces, all of it or nothing. */
  restore(plan: RestorePlan): Stored<void>;
}

/** A backup ready to save: its file, made once, before the tap that saves it, and the date its contents give. */
export interface PreparedBackup {
  readonly blob: Blob;
  readonly counts: WorkCounts;
  readonly savedAt: number;
}

/** How a save ended: written where the teacher chose, in the downloads, or cancelled in the save window. */
export type BackupSaveOutcome =
  | { readonly kind: 'saved'; readonly name: string }
  | { readonly kind: 'downloaded'; readonly name: string }
  | { readonly kind: 'cancelled' };

/** The options of the browser's save window, as far as a backup uses them. */
export interface SaveFilePickerOptions {
  readonly suggestedName: string;
  readonly types: readonly {
    readonly description: string;
    readonly accept: Readonly<Record<string, readonly string[]>>;
  }[];
}

/** Chrome's save window: absent from Safari. */
export type SaveFilePicker = (options: SaveFilePickerOptions) => Promise<FileSystemFileHandle>;

/** What the dialog shows: the file being made, the file ready to save, or why it could not be made. */
export type BackupDialogView =
  | { readonly kind: 'preparing' }
  | { readonly kind: 'ready'; readonly prepared: PreparedBackup }
  | { readonly kind: 'readFailed' };

/** The dialog's line for each view: a view added without its line does not compile. */
export type BackupDialogLines = {
  readonly [Kind in BackupDialogView['kind']]: (view: BackupDialogView & { readonly kind: Kind }) => string;
};

export type BackupRead = Result<Backup, BackupReadError>;
