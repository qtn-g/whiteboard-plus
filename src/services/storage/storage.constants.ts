export const DATABASE_NAME = 'whiteboard-plus';

/** Dexie's errors when the browser keeps nothing at all, rather than one operation failing. */
export const UNAVAILABLE_ERROR_NAMES: readonly string[] = ['MissingAPIError', 'OpenFailedError', 'DatabaseClosedError'];

// Dexie's schema: the primary key first, then what is looked up by.
export const DATABASE_SCHEMA: Readonly<Record<'boards' | 'settings', string>> = {
  boards: 'id, updatedAt',
  settings: 'key',
};
