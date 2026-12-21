import type { BoardBackground } from '../shared.constants';
import type { InkSettings, Stroke } from './ink.types';
import type { LayoutState, PaneId } from './layout.types';
import type { Result } from './result.types';
import type { TimerState } from './timer.types';

export type BoardId = string;

export type WorksheetId = string;

/** A whiteboard as it is kept on the Mac: its ink, its background, and when it was made and last changed. */
export interface Board {
  readonly id: BoardId;
  readonly createdAt: number;
  readonly updatedAt: number;
  readonly strokes: readonly Stroke[];
  /** What its page shows under the ink. None on a board kept before boards had one: it shows the dots. */
  readonly background?: BoardBackground;
}

/**
 * A PDF worksheet as it is kept on the Mac, all but its file: its name, its pages' ink, the picture of its first page,
 * the page shown last, and when it was opened and last changed. Its file is kept beside it, read only to show it.
 */
export interface Worksheet {
  readonly id: WorksheetId;
  /** The file's name, as the Finder gave it. */
  readonly name: string;
  readonly pageCount: number;
  /** Each page's strokes, the first page's first, in the page's own units: PDF points at scale 1. */
  readonly pages: readonly (readonly Stroke[])[];
  /** The first page, small, as a data URL: made once, as the file is opened, so the list never renders a PDF. */
  readonly picture: string;
  /** The page shown last, from 1: a reload opens it again. */
  readonly pageShown: number;
  readonly createdAt: number;
  readonly updatedAt: number;
}

/** A worksheet's PDF file, as it came: written once, as it is opened, and never again. */
export interface WorksheetFile {
  readonly id: WorksheetId;
  readonly bytes: ArrayBuffer;
}

/** `unavailable`: the browser keeps nothing here, such as in a private window. `failed`: one read or write did not. */
export type StorageError = 'unavailable' | 'failed';

export type Stored<T> = Promise<Result<T, StorageError>>;

/** What the app remembers between two lessons. */
export interface Settings {
  readonly layout: LayoutState;
  readonly locale: string;
  readonly ink: InkSettings;
  /** The board each pane showed, so a reload shows it again. */
  readonly boardOfPane: Readonly<Record<PaneId, BoardId>>;
  /** The worksheet each pane showed, so a reload shows it again. */
  readonly worksheetOfPane: Readonly<Record<PaneId, WorksheetId>>;
  /** The timer each pane runs, so a reload shows it still running, or ended. */
  readonly timerOfPane: Readonly<Record<PaneId, TimerState>>;
  /** Whether a countdown chimes at its end. */
  readonly timerSound: boolean;
  /** The camera "Autre caméra" showed last, by the id the browser gives it for Whiteboard+ alone. */
  readonly camera: string;
}

export type SettingKey = keyof Settings;

/** A setting as the database holds it: its value is checked when read, as an older version may have written it. */
export interface StoredSetting {
  readonly key: string;
  readonly value: unknown;
}

export type SettingGuards = { readonly [K in SettingKey]: (value: unknown) => value is Settings[K] };

export interface BoardRepository {
  /** Every board, the one changed last first. */
  list(): Stored<readonly Board[]>;
  /** The ids of every board, the one changed last first: what choosing a board needs, without reading any ink. */
  ids(): Stored<readonly BoardId[]>;
  /** One board, with its ink. None: it is not kept, or no longer. */
  get(id: BoardId): Stored<Board | undefined>;
  save(board: Board): Stored<void>;
  remove(id: BoardId): Stored<void>;
}

/** Why a worksheet was not kept: the Mac failed to, or its file is over the size limit. */
export type WorksheetAddError = StorageError | 'tooLarge';

export interface WorksheetRepository {
  /** Every worksheet, without its file, the one changed last first. */
  list(): Stored<readonly Worksheet[]>;
  /** One worksheet, without its file. None: it is not kept, or no longer. */
  get(id: WorksheetId): Stored<Worksheet | undefined>;
  /** A worksheet's PDF file. None: it is not kept, or no longer. */
  file(id: WorksheetId): Stored<ArrayBuffer | undefined>;
  /** Keeps a new worksheet with its file, both or neither: a file over the size limit is refused. */
  add(added: { readonly worksheet: Worksheet; readonly file: WorksheetFile }): Promise<Result<void, WorksheetAddError>>;
  /** Writes a worksheet's ink and page again: its file stays as it was. */
  save(worksheet: Worksheet): Stored<void>;
  /** Removes a worksheet with its file. */
  remove(id: WorksheetId): Stored<void>;
}

export interface SettingsRepository {
  /** Every setting kept and still valid. */
  readAll(): Stored<Partial<Settings>>;
  write<K extends SettingKey>(setting: { readonly key: K; readonly value: Settings[K] }): Stored<void>;
}

/** The settings, read once at start: `get` answers at once, `set` keeps the value and writes it behind. */
export interface SettingsService {
  load(): Stored<void>;
  get<K extends SettingKey>(key: K): Settings[K] | undefined;
  set<K extends SettingKey>(key: K, value: Settings[K]): void;
}

export interface SettingsDependencies {
  readonly repository: SettingsRepository;
  readonly onError: (error: StorageError) => void;
}
