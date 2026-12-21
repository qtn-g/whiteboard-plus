import type { ShownWork } from '../../types/backup.types';

/** What a backup file starts with, readable in any text editor: it says what the file is before anything is read. */
export const BACKUP_FILE_MARK = 'Whiteboard+ backup\n';

/**
 * The number of the format this version writes. A later version reads every number up to its own; this one refuses a
 * higher one, written by a newer Whiteboard+.
 */
export const BACKUP_FORMAT_VERSION = 1;

/** After the mark, two numbers of this many bytes, little-endian: the format's number, then the manifest's length. */
export const BACKUP_NUMBER_BYTES = 4;

/** The mark, then the format's number and the manifest's length. */
export const BACKUP_HEADER_BYTES = BACKUP_FILE_MARK.length + 2 * BACKUP_NUMBER_BYTES;

/** A backup's own kind of file, and the only one the open window offers. */
export const BACKUP_EXTENSION = '.wbplus';

/** A backup's type for the save window and the download: no registered type says what it is. */
export const BACKUP_MIME_TYPE = 'application/octet-stream';

/** The error a save window gives when the teacher cancels it. */
export const BACKUP_CANCELLED_ERROR = 'AbortError';

/** No board or worksheet shown in another pane: a restore then leaves nothing alone. */
export const BACKUP_NOTHING_SHOWN: ShownWork = { boards: new Set(), worksheets: new Set() };

/** How long a downloaded backup's address lives, in milliseconds: Safari reads it after the tap, not within it. */
export const BACKUP_DOWNLOAD_URL_LIFETIME_MS = 60_000;
