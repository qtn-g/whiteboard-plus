import type { PaneId } from './layout.types';
import type { Board, BoardId, BoardRepository, SettingsService } from './storage.types';

/** The boards, and which pane shows which: two panes never show one board, as each would save over the other. */
export interface BoardStore extends BoardRepository {
  /** The board a pane showed last, kept across reloads. */
  remembered(paneId: PaneId): BoardId | undefined;
  /** A pane shows a board now: the other panes keep off it, and a reload shows it there again. */
  claim(claim: { readonly paneId: PaneId; readonly boardId: BoardId }): void;
  /** A pane shows its board no more, as it shows another app or is closed: it forgets that board. */
  release(paneId: PaneId): void;
  /** The boards the other panes show now. */
  takenFrom(paneId: PaneId): ReadonlySet<BoardId>;
  /** The boards the other panes show, or will show again: the ones they remember, while they load after a reload. */
  reservedFrom(paneId: PaneId): ReadonlySet<BoardId>;
}

export interface BoardStoreDependencies {
  readonly repository: BoardRepository;
  readonly settings: Pick<SettingsService, 'get' | 'set'>;
}

export interface BoardChoice {
  /** Every board kept, the one changed last first. */
  readonly ids: readonly BoardId[];
  readonly remembered: BoardId | undefined;
  /** Shown in another pane: never opened here. */
  readonly taken: ReadonlySet<BoardId>;
  /** Shown in another pane, or remembered there: not opened here unless this pane remembers it. */
  readonly reserved: ReadonlySet<BoardId>;
}

/** What the board list shows: the boards, the one shown here, and those shown in another pane. */
export interface BoardListing {
  readonly boards: readonly Board[];
  readonly currentId: BoardId | undefined;
  readonly taken: ReadonlySet<BoardId>;
}

/** Where a board is shown: in this pane, in the other one, or nowhere. */
export type BoardPlace = 'here' | 'elsewhere' | 'free';
