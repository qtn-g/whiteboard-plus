import type { PaneId } from './layout.types';
import type { SettingsService, Worksheet, WorksheetId, WorksheetRepository } from './storage.types';

/**
 * The worksheets, and which pane shows which: two panes never show one worksheet, as each would write its ink over
 * the other's.
 */
export interface WorksheetStore extends WorksheetRepository {
  /** The worksheet a pane showed last, kept across reloads. */
  remembered(paneId: PaneId): WorksheetId | undefined;
  /** A pane shows a worksheet now: the other panes keep off it, and a reload shows it there again. */
  claim(claim: { readonly paneId: PaneId; readonly worksheetId: WorksheetId }): void;
  /** A pane shows its worksheet no more, as it shows the list, another app, or is closed: it forgets it. */
  release(paneId: PaneId): void;
  /** The worksheets the other panes show now. */
  takenFrom(paneId: PaneId): ReadonlySet<WorksheetId>;
}

export interface WorksheetStoreDependencies {
  readonly repository: WorksheetRepository;
  readonly settings: Pick<SettingsService, 'get' | 'set'>;
}

/** What the list of worksheets shows: the worksheets, the newest first, and those another pane shows. */
export interface WorksheetListing {
  readonly worksheets: readonly Worksheet[];
  readonly taken: ReadonlySet<WorksheetId>;
}
