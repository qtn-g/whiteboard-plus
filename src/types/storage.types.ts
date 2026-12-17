import type { BoardBackground } from '../shared.constants';
import type { InkColor, InkSettings, Stroke } from './ink.types';
import type { LayoutState, PaneId } from './layout.types';
import type { Result } from './result.types';
import type { TimerState } from './timer.types';

export type BoardId = string;

/** A whiteboard as it is kept on the Mac: its ink, its background, and when it was made and last changed. */
export interface Board {
  readonly id: BoardId;
  readonly createdAt: number;
  readonly updatedAt: number;
  readonly strokes: readonly Stroke[];
  /** What its page shows under the ink. None on a board kept before boards had one: it shows the dots. */
  readonly background?: BoardBackground;
}

/** `unavailable`: the browser keeps nothing here, such as in a private window. `failed`: one read or write did not. */
export type StorageError = 'unavailable' | 'failed';

export type Stored<T> = Promise<Result<T, StorageError>>;

/** What the app remembers between two lessons. */
export interface Settings {
  readonly layout: LayoutState;
  readonly locale: string;
  readonly ink: InkSettings;
  /** The colours used before the one chosen, the last first. */
  readonly recentColors: readonly InkColor[];
  /** The board each pane showed, so a reload shows it again. */
  readonly boardOfPane: Readonly<Record<PaneId, BoardId>>;
  /** The timer each pane runs, so a reload shows it still running, or ended. */
  readonly timerOfPane: Readonly<Record<PaneId, TimerState>>;
  /** Whether a countdown chimes at its end. */
  readonly timerSound: boolean;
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
