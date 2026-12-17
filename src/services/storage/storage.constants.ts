export const DATABASE_NAME = 'whiteboard-plus';

/** Dexie's errors when the browser keeps nothing at all, rather than one operation failing. */
export const UNAVAILABLE_ERROR_NAMES: readonly string[] = ['MissingAPIError', 'OpenFailedError', 'DatabaseClosedError'];

// Dexie's schemas, one per version: the primary key first, then what is looked up by. A version only adds to the one
// before it, so a Mac that kept boards with version 1 keeps them.
export const DATABASE_SCHEMA_V1: Readonly<Record<'boards' | 'settings', string>> = {
  boards: 'id, updatedAt',
  settings: 'key',
};

/** Version 2: the PDF worksheets, and their files apart, read only to show one. */
export const DATABASE_SCHEMA_V2: Readonly<Record<'boards' | 'settings' | 'worksheets' | 'worksheetFiles', string>> = {
  ...DATABASE_SCHEMA_V1,
  worksheetFiles: 'id',
  worksheets: 'id, updatedAt',
};

/** The largest PDF kept, in bytes: three times a scanned 10 MB worksheet, and small enough for Safari's IndexedDB. */
export const WORKSHEET_MAX_BYTES = 30 * 1024 * 1024;
