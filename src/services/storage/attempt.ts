import { UNAVAILABLE_ERROR_NAMES } from './storage.constants';

import type { StorageError, Stored } from '../../types/storage.types';

// By its name, not `instanceof`: Dexie's errors and the browser's DOMException come from several realms.
const errorOf = (error: unknown): StorageError =>
  typeof error === 'object' &&
  error !== null &&
  'name' in error &&
  UNAVAILABLE_ERROR_NAMES.some((name) => name === error.name)
    ? 'unavailable'
    : 'failed';

/** Runs a database operation and gives its outcome as a `Result`: a storage error never throws into a view. */
export const attempt = async <T>(operation: () => Promise<T>): Stored<T> => {
  try {
    return { ok: true, value: await operation() };
  } catch (error) {
    return { error: errorOf(error), ok: false };
  }
};
