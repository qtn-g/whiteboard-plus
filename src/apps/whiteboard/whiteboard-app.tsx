import { Jadis } from '@jadis/core';
import { JlButton, registerIcons } from '@syware/jlib';
import { LayoutGrid } from 'lucide';

import { i18n } from '../../i18n/i18n';
import { linkToolbox } from '../../ink/ink-link';
import { WbInkSurface } from '../../ink/ink-surface';
import { WbInkToolbox } from '../../ink/ink-toolbox';
import { warnStorageFailed } from '../../services/settings/settings.service';
import { WbBoardList } from './board-list';
import { BOARD_ICON, BOARD_SAVE_DELAY } from './whiteboard.constants';
import { chooseBoard, createBoard } from './whiteboard.rules';
import styles from './whiteboard-app.css?inline';

import type { AppContext } from '../../types/app.types';
import type { InkHolder, Stroke } from '../../types/ink.types';
import type { Result } from '../../types/result.types';
import type { Board, BoardId, StorageError } from '../../types/storage.types';

registerIcons({ [BOARD_ICON.list]: LayoutGrid });

/**
 * A board as big as its pane, its tools under it, kept on the Mac as it is drawn: a reload, or another app in the
 * pane, loses nothing. Its ink is in CSS pixels: a narrower pane hides, not shrinks.
 */
export class WbWhiteboardApp extends Jadis implements InkHolder {
  static readonly selector = 'wb-whiteboard-app';

  appContext: AppContext | undefined = undefined;

  /** The board shown, with its ink as the surface has it. */
  private _board: Board | undefined = undefined;

  /** Whether the board shown is kept: a new one is, once it holds ink. */
  private _isKept = false;

  /** The ink as it was last written, or read: nothing to write while the surface still has it. */
  private _writtenStrokes: readonly Stroke[] = [];

  private _saveTimer: ReturnType<typeof setTimeout> | undefined = undefined;

  private _hasSaveFailed = false;

  private readonly _refs = this.useRefs((ref) => ({
    boardList: ref(WbBoardList),
    boards: ref<JlButton>('.boards'),
    surface: ref(WbInkSurface),
  }));

  constructor() {
    super();
    this.useTranslation(i18n, () => this.writeTexts());
  }

  templateHtml(): Node {
    const surface: WbInkSurface = <WbInkSurface class="surface" />;
    const toolbox: WbInkToolbox = (
      <WbInkToolbox>
        <JlButton class="boards" icon={BOARD_ICON.list} onPress={() => void this.showBoards()} />
      </WbInkToolbox>
    );
    linkToolbox(surface, toolbox);
    surface.events.register('change', (history) => this.scheduleSave(history.strokes));
    return (
      <div class="whiteboard">
        {surface}
        {toolbox}
        <WbBoardList
          onCreate={() => this.show({ board: createBoard(Date.now()), isKept: false })}
          onOpen={(boardId) => void this.openBoard(boardId)}
          onRemove={(boardId) => void this.removeBoard(boardId)}
        />
      </div>
    );
  }

  templateCss(): string {
    return styles;
  }

  onConnect(): void {
    const context = this.appContext;
    if (!context) {
      return;
    }
    // Leaving the page, or the pane showing another app: what is drawn is written at once.
    this.on(window, 'pagehide', () => this.saveNow());
    this.killSignal.addEventListener('abort', () => {
      this.saveNow();
      context.boards.release(context.paneId);
    });
    void this.openFirstBoard(context);
  }

  /** Whether leaving would lose a drawing: only when the Mac could not keep it. */
  hasInk(): boolean {
    return this._hasSaveFailed && this._refs.surface.strokes().length > 0;
  }

  private async openFirstBoard(context: AppContext): Promise<void> {
    const board = this._board;
    if (board) {
      context.boards.claim({ boardId: board.id, paneId: context.paneId });
      return;
    }
    const listed = await context.boards.list();
    if (!this.isConnected) {
      return;
    }
    const kept = chooseBoard({
      boards: this.boardsFrom(listed),
      remembered: context.boards.remembered(context.paneId),
      taken: context.boards.takenFrom(context.paneId),
    });
    this.show(kept ? { board: kept, isKept: true } : { board: createBoard(Date.now()), isKept: false });
  }

  private boardsFrom(listed: Result<readonly Board[], StorageError>): readonly Board[] {
    if (listed.ok) {
      return listed.value;
    }
    warnStorageFailed();
    return [];
  }

  private show({ board, isKept }: { readonly board: Board; readonly isKept: boolean }): void {
    const context = this.appContext;
    if (!context) {
      return;
    }
    this.saveNow();
    this._board = board;
    this._isKept = isKept;
    this._writtenStrokes = board.strokes;
    context.boards.claim({ boardId: board.id, paneId: context.paneId });
    this._refs.surface.load(board.strokes);
  }

  private scheduleSave(strokes: readonly Stroke[]): void {
    if (strokes === this._writtenStrokes) {
      return;
    }
    clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => this.saveNow(), BOARD_SAVE_DELAY);
  }

  private saveNow(): void {
    clearTimeout(this._saveTimer);
    this._saveTimer = undefined;
    const board = this._board;
    const context = this.appContext;
    const strokes = this._refs.surface.strokes();
    // A board starts being kept once it holds ink: an empty new one is not worth a card in the list.
    if (!(board && context) || strokes === this._writtenStrokes || (!this._isKept && strokes.length === 0)) {
      return;
    }
    const saved = { ...board, strokes, updatedAt: Date.now() };
    this._board = saved;
    this._isKept = true;
    this._writtenStrokes = strokes;
    void context.boards.save(saved).then((written) => this.afterSave(written));
  }

  private afterSave(written: Result<void, StorageError>): void {
    this._hasSaveFailed = !written.ok;
    if (written.ok) {
      return;
    }
    warnStorageFailed();
  }

  private async showBoards(): Promise<void> {
    const context = this.appContext;
    if (!context) {
      return;
    }
    // Written first, so the list shows this board as it is: the database runs the two in order.
    this.saveNow();
    const listed = await context.boards.list();
    if (!this.isConnected) {
      return;
    }
    this._refs.boardList.show({
      boards: this.boardsFrom(listed),
      currentId: this._board?.id,
      taken: context.boards.takenFrom(context.paneId),
    });
  }

  private async openBoard(boardId: BoardId): Promise<void> {
    const listed = await this.appContext?.boards.list();
    const board = listed?.ok ? listed.value.find((each) => each.id === boardId) : undefined;
    if (!(board && this.isConnected)) {
      return;
    }
    this.show({ board, isKept: true });
  }

  /** A board removed from the list; the one shown here gives way to the next, or to a new one. */
  private async removeBoard(boardId: BoardId): Promise<void> {
    const context = this.appContext;
    if (!context) {
      return;
    }
    const removed = await context.boards.remove(boardId);
    if (!removed.ok) {
      warnStorageFailed();
      return;
    }
    await this.leaveRemoved({ boardId, context });
    await this.showBoards();
  }

  /** The board shown here was removed: nothing of it is written again, and the pane opens another. */
  private async leaveRemoved({
    boardId,
    context,
  }: {
    readonly boardId: BoardId;
    readonly context: AppContext;
  }): Promise<void> {
    if (this._board?.id !== boardId) {
      return;
    }
    clearTimeout(this._saveTimer);
    this._board = undefined;
    await this.openFirstBoard(context);
  }

  private writeTexts(): void {
    this._refs.boards.label.set(i18n.t('apps.whiteboard.boards.list'));
  }
}

WbWhiteboardApp.register();
