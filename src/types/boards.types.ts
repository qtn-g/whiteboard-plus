import type { PaneId } from './layout.types';
import type { Board, BoardId, BoardRepository, SettingsService } from './storage.types';

/** The boards, and which pane shows which: two panes never show one board, as each would save over the other. */
export interface BoardStore extends BoardRepository {
  /** The board a pane showed last, kept across reloads. */
  remembered(paneId: PaneId): BoardId | undefined;
  /** A pane shows a board now: the other panes keep off it, and a reload shows it there again. */
  claim(claim: { readonly paneId: PaneId; readonly boardId: BoardId }): void;
  /** A pane shows its board no more, such as when it shows another app. */
  release(paneId: PaneId): void;
  /** The boards the other panes show now. */
  takenFrom(paneId: PaneId): ReadonlySet<BoardId>;
}

export interface BoardStoreDependencies {
  readonly repository: BoardRepository;
  readonly settings: Pick<SettingsService, 'get' | 'set'>;
}

export interface BoardChoice {
  readonly boards: readonly Board[];
  readonly remembered: BoardId | undefined;
  readonly taken: ReadonlySet<BoardId>;
}

/** What the board list shows: the boards, the one shown here, and those shown in another pane. */
export interface BoardListing {
  readonly boards: readonly Board[];
  readonly currentId: BoardId | undefined;
  readonly taken: ReadonlySet<BoardId>;
}
