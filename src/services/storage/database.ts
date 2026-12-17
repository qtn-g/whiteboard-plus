import Dexie from 'dexie';

import { DATABASE_NAME, DATABASE_SCHEMA } from './storage.constants';

import type { Table } from 'dexie';
import type { Board, BoardId, StoredSetting } from '../../types/storage.types';

/** The app's one database, in the browser's IndexedDB, on the Mac: nothing in it leaves it. */
export class WbDatabase extends Dexie {
  readonly boards: Table<Board, BoardId>;

  readonly settings: Table<StoredSetting, string>;

  constructor(name: string = DATABASE_NAME) {
    super(name);
    this.version(1).stores(DATABASE_SCHEMA);
    this.boards = this.table('boards');
    this.settings = this.table('settings');
  }
}

export const database = new WbDatabase();
