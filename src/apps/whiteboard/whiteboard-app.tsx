import { Jadis } from '@jadis/core';

import { i18n } from '../../i18n/i18n';
import { platformWords } from '../../i18n/platform-words';
import { downloadCanvas, fileStamp } from '../../ink/ink-download';
import { renderBoardPicture } from '../../ink/ink-render';
import { createInkSaver } from '../../ink/ink-save';
import { WbInkSurface } from '../../ink/ink-surface';
import { inkStateOf } from '../../ink/ink-target';
import { inkTargets } from '../../services/ink-target/ink-target.service';
import { warnStorageFailed } from '../../services/settings/settings.service';
import { DEFAULT_BOARD_BACKGROUND } from '../../shared.constants';
import { WbBoardList } from './board-list';
import { boardName } from './board-name';
import { BOARD_ICON, BOARD_PAPER } from './whiteboard.constants';
import { backgroundOf, chooseBoard, createBoard } from './whiteboard.rules';
import styles from './whiteboard-app.css?inline';

import type { InstrumentName } from '../../ink/instruments.constants';
import type { BoardBackground } from '../../shared.constants';
import type { AppContext } from '../../types/app.types';
import type { InkHolder, InkSettings, Stroke } from '../../types/ink.types';
import type { InkCommand, InkTarget, InkTargetState } from '../../types/ink-target.types';
import type { Result } from '../../types/result.types';
import type { Board, BoardId, StorageError } from '../../types/storage.types';

/**
 * A board as big as its pane, drawn with the dock's tools, kept on the Mac as it is drawn: its strokes are
 * written as the hand rests, and its background as it is chosen, so a reload, or another app in the pane, loses nothing. Its background
 * (dots, lines, squares, staves) moves and zooms with the ink. Its ink is in CSS pixels: a narrower pane hides,
 * not shrinks. Two fingers, a trackpad or the dock zoom and slide it; each board opens at 100 %, on its first
 * screen, with room to slide and write on every side of it. Its pane's header names the board, says it is kept, and
 * opens the list of boards.
 */
export class WbWhiteboardApp extends Jadis implements InkHolder, InkTarget {
  static readonly selector = 'wb-whiteboard-app';

  appContext: AppContext | undefined = undefined;

  /** The board shown, with its ink as the surface has it. */
  private _board: Board | undefined = undefined;

  /** Whether the board shown is kept: a new one is, once it holds ink. */
  private _isKept = false;

  /** The ink as it was last written, or read: nothing to write while the surface still has it. */
  private _writtenStrokes: readonly Stroke[] = [];

  /** The background as it was last written, or read. */
  private _writtenBackground: BoardBackground = DEFAULT_BOARD_BACKGROUND;

  /** Whether the Mac cannot keep boards: the database did not answer, or a write failed. Leaving then loses ink. */
  private _isStorageBroken = false;

  /** Saves the ink once the hand rests: set as the app connects. */
  private _saveSoon: () => void = () => undefined;

  /** A board has no picture under its ink: nothing to freeze. It saves as a picture of the whole board. */
  private readonly _commands: Readonly<Record<InkCommand, () => void>> = {
    clear: () => this._refs.surface.clear(),
    compass: () => this.toggleInstrument('compass'),
    freeze: () => undefined,
    redo: () => this._refs.surface.redo(),
    ruler: () => this.toggleInstrument('ruler'),
    save: () => this.savePicture(),
    setSquare: () => this.toggleInstrument('setSquare'),
    undo: () => this._refs.surface.undo(),
    unfreeze: () => undefined,
    zoomIn: () => this._refs.surface.zoomStep('in'),
    zoomOut: () => this._refs.surface.zoomStep('out'),
    zoomReset: () => this._refs.surface.resetView(),
  };

  private readonly _refs = this.useRefs((ref) => ({
    boardList: ref(WbBoardList),
    surface: ref(WbInkSurface),
  }));

  constructor() {
    super();
    this.useTranslation(i18n, () => this.writeTexts());
  }

  templateHtml(): Node {
    return (
      <div class="whiteboard">
        <WbInkSurface
          class="surface"
          zoomable={true}
          onChange={() => this.inkChanged()}
          onView={() => this.viewMoved()}
        />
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
    // Nothing draws until the board is read: what was drawn before would be replaced by it.
    this.toggleClass('ready', Boolean(this._board));
    this._saveSoon = createInkSaver({
      isDrawing: () => this._refs.surface.isDrawing(),
      save: () => this.saveNow(),
      signal: this.killSignal,
    });
    // Leaving the page, or the pane showing another app: whatever is not written yet is, at once.
    this.on(document, 'visibilitychange', () => this.saveNow());
    // A write begun as the page hides may not end: one begun before it unloads does.
    this.on(window, 'beforeunload', () => this.saveNow());
    this.on(window, 'pagehide', () => this.saveNow());
    this.killSignal.addEventListener('abort', () => {
      this.saveNow();
      context.boards.release(context.paneId);
    });
    void this.openFirstBoard(context);
  }

  /** Whether leaving would lose a drawing: only when the Mac cannot keep it. */
  hasInk(): boolean {
    return this._isStorageBroken && this._refs.surface.strokes().length > 0;
  }

  inkState(): InkTargetState {
    const history = this._refs.surface.history();
    return inkStateOf({
      frame: 'none',
      history,
      page: {
        background: this.background(),
        instruments: this._refs.surface.instruments.get().map(({ name }) => name),
      },
      // A picture of an empty page is nothing to take out.
      save: history.strokes.length === 0 ? 'empty' : 'ready',
      zoom: this._refs.surface.zoom(),
    });
  }

  /**
   * The page on another background: written at once, so a new board with only a background chosen is
   * kept. Undo and redo do not go back to the one before: they are the ink's.
   */
  useBackground(background: BoardBackground): void {
    const board = this._board;
    if (!board || backgroundOf(board) === background) {
      return;
    }
    this._board = { ...board, background };
    this._refs.surface.paper.set(BOARD_PAPER[background]);
    this.saveNow();
    inkTargets.refresh(this);
  }

  useInkSettings(settings: InkSettings): void {
    this._refs.surface.settings = settings;
  }

  releaseInk(): void {
    this._refs.surface.deselect();
  }

  runInk(command: InkCommand): void {
    this._commands[command]();
  }

  private background(): BoardBackground {
    return this._board ? backgroundOf(this._board) : DEFAULT_BOARD_BACKGROUND;
  }

  /**
   * "Save": the whole board as a PNG, on its paper and its background, from the ink in the pane, so it saves also when
   * the Mac failed to keep the board. Synchronous: Safari downloads only within the tap.
   */
  private savePicture(): void {
    const strokes = this._refs.surface.strokes();
    if (strokes.length === 0) {
      return;
    }
    const canvas = renderBoardPicture({ paper: BOARD_PAPER[this.background()], strokes });
    downloadCanvas(canvas, `${i18n.t('ink.fileName', { stamp: fileStamp(new Date()) })}.png`);
  }

  /**
   * An instrument on the board, or off it. It lies over the ink, never in it: it stays where it is when another board
   * opens in the pane, and goes with a reload.
   */
  private toggleInstrument(name: InstrumentName): void {
    this._refs.surface.toggleInstrument(name);
    inkTargets.refresh(this);
  }

  /** The view moved, the background with the ink: the dock shows the zoom. */
  private viewMoved(): void {
    inkTargets.refresh(this);
  }

  /** A stroke ended, or was undone: it is written once the hand rests, and the dock shows what undo, redo and clear can do now. */
  private inkChanged(): void {
    this._saveSoon();
    inkTargets.refresh(this);
  }

  private async openFirstBoard(context: AppContext): Promise<void> {
    const board = this._board;
    if (board) {
      context.boards.claim({ boardId: board.id, paneId: context.paneId });
      return;
    }
    const ids = await context.boards.ids();
    const keptId = chooseBoard({
      ids: this.storedOr({ fallback: [], stored: ids }),
      remembered: context.boards.remembered(context.paneId),
      reserved: context.boards.reservedFrom(context.paneId),
      taken: context.boards.takenFrom(context.paneId),
    });
    const kept = keptId === undefined ? undefined : await context.boards.get(keptId);
    const keptBoard = kept ? this.storedOr({ fallback: undefined, stored: kept }) : undefined;
    if (!this.isConnected) {
      return;
    }
    // Another pane chose the same board while this one was reading it: choose again, among the boards left.
    if (keptBoard && context.boards.takenFrom(context.paneId).has(keptBoard.id)) {
      await this.openFirstBoard(context);
      return;
    }
    this.show(keptBoard ? { board: keptBoard, isKept: true } : { board: createBoard(Date.now()), isKept: false });
  }

  /** What the database gave, or the fallback when it failed: the board goes on, in memory, and leaving asks. */
  private storedOr<T>({ fallback, stored }: { readonly fallback: T; readonly stored: Result<T, StorageError> }): T {
    if (stored.ok) {
      return stored.value;
    }
    this.noteStorageBroken();
    return fallback;
  }

  private noteStorageBroken(): void {
    this._isStorageBroken = true;
    warnStorageFailed();
    this.drawHeading();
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
    this._writtenBackground = backgroundOf(board);
    context.boards.claim({ boardId: board.id, paneId: context.paneId });
    this._refs.surface.paper.set(BOARD_PAPER[backgroundOf(board)]);
    this._refs.surface.load(board.strokes);
    inkTargets.refresh(this);
    this.toggleClass('ready', true);
    this.drawHeading();
  }

  private saveNow(): void {
    const board = this._board;
    const context = this.appContext;
    if (!(board && context)) {
      return;
    }
    const strokes = this._refs.surface.strokes();
    const background = backgroundOf(board);
    const isBackgroundWritten = background === this._writtenBackground;
    const isWritten = strokes === this._writtenStrokes && isBackgroundWritten;
    // A board starts being kept once it holds ink or another background: an empty new one is not worth a card.
    if (isWritten || (!this._isKept && strokes.length === 0 && isBackgroundWritten)) {
      return;
    }
    const saved = { ...board, background, strokes, updatedAt: Date.now() };
    this._board = saved;
    this._isKept = true;
    this._writtenStrokes = strokes;
    this._writtenBackground = background;
    void context.boards.save(saved).then((written) => this.afterSave(written));
  }

  private afterSave(written: Result<void, StorageError>): void {
    if (written.ok) {
      this._isStorageBroken = false;
      this.drawHeading();
      return;
    }
    this.noteStorageBroken();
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
      boards: this.storedOr({ fallback: [], stored: listed }),
      currentId: this._board?.id,
      taken: context.boards.takenFrom(context.paneId),
    });
  }

  private async openBoard(boardId: BoardId): Promise<void> {
    // Written first: the board read may be the one shown.
    this.saveNow();
    const read = await this.appContext?.boards.get(boardId);
    const board = read?.ok ? read.value : undefined;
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
    // Written first: a save still to come would bring the board back.
    this.saveNow();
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
    this._board = undefined;
    this.toggleClass('ready', false);
    await this.openFirstBoard(context);
  }

  /** The pane's header: the board's name, whether the Mac keeps it, and the list of boards. */
  private drawHeading(): void {
    const board = this._board;
    this.appContext?.showHeading({
      action: {
        icon: BOARD_ICON.list,
        label: i18n.t('apps.whiteboard.boards.list'),
        run: () => void this.showBoards(),
      },
      drawsOwnBar: false,
      status: this.storageStatus(),
      subject: board ? boardName({ board, number: undefined }) : '',
    });
  }

  /**
   * Where the board is kept, said only once it is true: nothing while it is read, nor for a new board, kept once it
   * holds ink. Not kept whenever the Mac failed to keep it.
   */
  private storageStatus(): string {
    if (this._isStorageBroken) {
      return i18n.t('apps.whiteboard.notSaved', platformWords());
    }
    if (!(this._board && this._isKept)) {
      return '';
    }
    return i18n.t('apps.whiteboard.saved', platformWords());
  }

  private writeTexts(): void {
    this.drawHeading();
  }
}

WbWhiteboardApp.register();
