import Dexie from 'dexie';

import { DATABASE_NAME, DATABASE_SCHEMA_V1, DATABASE_SCHEMA_V2 } from './storage.constants';

import type { Table } from 'dexie';
import type { Board, BoardId, StoredSetting, Worksheet, WorksheetFile, WorksheetId } from '../../types/storage.types';

/** The app's one database, in the browser's IndexedDB, on the Mac: nothing in it leaves it. */
export class WbDatabase extends Dexie {
  readonly boards: Table<Board, BoardId>;

  readonly settings: Table<StoredSetting, string>;

  readonly worksheets: Table<Worksheet, WorksheetId>;

  /** Apart from the worksheets: listing them, or writing their ink, never reads or writes their files. */
  readonly worksheetFiles: Table<WorksheetFile, WorksheetId>;

  constructor(name: string = DATABASE_NAME) {
    super(name);
    this.version(1).stores(DATABASE_SCHEMA_V1);
    this.version(2).stores(DATABASE_SCHEMA_V2);
    this.boards = this.table('boards');
    this.settings = this.table('settings');
    this.worksheets = this.table('worksheets');
    this.worksheetFiles = this.table('worksheetFiles');
  }
}

export const database = new WbDatabase();
