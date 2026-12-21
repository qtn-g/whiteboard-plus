import { Jadis } from '@jadis/core';
import { JlBadge, JlButton, JlDialog, JlEmpty, JlIcon } from '@syware/jlib';

import { i18n } from '../../i18n/i18n';
import { platformWords } from '../../i18n/platform-words';
import { paintThumbnail } from '../../ink/ink-render';
import { notifier } from '../../services/notifier/notifier.service';
import styles from './board-list.css?inline';
import { boardName, formatBoardDate } from './board-name';
import { BOARD_CREATE_ICON_SIZE, BOARD_ICON, BOARD_PAPER, BOARD_REMOVE_ICON_SIZE } from './whiteboard.constants';
import { backgroundOf, numberSameNames } from './whiteboard.rules';

import type { BoardListing, BoardPlace } from '../../types/boards.types';
import type { Board, BoardId } from '../../types/storage.types';

/**
 * The boards kept on this Mac, as tiles of one size: a new board first, then each board by its picture (its
 * background behind its ink), its name and when it changed. A tap on a tile opens it; the bin beside its name removes it, after asking. The board shown here
 * and the one shown beside say so on their picture: the one beside cannot be opened twice, nor removed.
 */
export class WbBoardList extends Jadis {
  static readonly selector = 'wb-board-list';

  readonly events = this.useEvents<{ open: BoardId; create: undefined; remove: BoardId }>();

  private _listing: BoardListing = { boards: [], currentId: undefined, taken: new Set() };

  private readonly _refs = this.useRefs((ref) => ({
    boards: ref<HTMLDivElement>('.boards'),
    createName: ref<HTMLSpanElement>('.create .name'),
    dialog: ref(JlDialog),
    empty: ref(JlEmpty),
  }));

  constructor() {
    super();
    this.useTranslation(i18n, () => this.writeTexts());
  }

  templateHtml(): Node {
    return (
      <JlDialog size="lg">
        <div class="boards">
          <button class="tile create" type="button" onclick={() => this.choose(() => this.events.emit('create'))}>
            <span class="picture">
              <JlIcon name={BOARD_ICON.create} size={BOARD_CREATE_ICON_SIZE} />
            </span>
            <span class="text">
              <span class="name" />
            </span>
          </button>
        </div>
        <JlEmpty icon={BOARD_ICON.empty} />
      </JlDialog>
    );
  }

  templateCss(): string {
    return styles;
  }

  /** Shows the boards, or shows them again after one is removed. */
  show(listing: BoardListing): void {
    this._listing = listing;
    this.drawBoards();
    this._refs.dialog.show();
  }

  /** The new board's tile stays first; the boards' tiles after it are drawn again. */
  private drawBoards(): void {
    const { boards } = this._listing;
    const numbers = numberSameNames({ boards, nameOf: (board) => formatBoardDate(board.createdAt) });
    const create = this._refs.boards.querySelector('.create');
    this._refs.empty.hidden = boards.length > 0;
    this._refs.boards.replaceChildren(
      ...(create ? [create] : []),
      ...boards.map((board) => this.createTile({ board, number: numbers.get(board.id) })),
    );
  }

  private createTile({ board, number }: { readonly board: Board; readonly number: number | undefined }): HTMLElement {
    const place = placeOf({ boardId: board.id, listing: this._listing });
    const name = boardName({ board, number });
    const thumbnail: HTMLCanvasElement = <canvas class="thumbnail" />;
    paintThumbnail(thumbnail, { paper: BOARD_PAPER[backgroundOf(board)], strokes: board.strokes });
    const badge = BOARD_PLACE_BADGE[place];
    const tile: HTMLElement = (
      <div class={`board ${place}`}>
        <button
          class="tile open"
          type="button"
          disabled={place === 'elsewhere'}
          onclick={() => this.choose(() => this.open({ boardId: board.id, place }))}
        >
          <span class="picture">
            {thumbnail}
            {badge ? (
              <JlBadge class="place" label={i18n.t(badge)} tone={place === 'here' ? 'accent' : 'neutral'} />
            ) : (
              ''
            )}
          </span>
          <span class="text">
            <span class="name">{name}</span>
            <span class="date">
              {i18n.t('apps.whiteboard.boards.changed', { date: formatBoardDate(board.updatedAt) })}
            </span>
          </span>
        </button>
        <JlButton
          class="remove"
          disabled={place === 'elsewhere'}
          hint={i18n.t('apps.whiteboard.boards.remove')}
          variant="ghost"
          onPress={() => void this.askRemove(board.id)}
        >
          <JlIcon name={BOARD_ICON.remove} size={BOARD_REMOVE_ICON_SIZE} />
          <span class="sr-only">{i18n.t('apps.whiteboard.boards.removeNamed', { name })}</span>
        </JlButton>
      </div>
    );
    return tile;
  }

  /** The board shown here is open already: its tile only closes the list. */
  private open({ boardId, place }: { readonly boardId: BoardId; readonly place: BoardPlace }): void {
    if (place === 'here') {
      return;
    }
    this.events.emit('open', boardId);
  }

  private choose(emit: () => void): void {
    this._refs.dialog.close();
    emit();
  }

  /** A board removed is gone from the Mac: it asks first. */
  private async askRemove(boardId: BoardId): Promise<void> {
    const isConfirmed = await notifier.confirm({
      cancelLabel: i18n.t('apps.whiteboard.boards.removeCancel'),
      confirmLabel: i18n.t('apps.whiteboard.boards.removeConfirm'),
      heading: i18n.t('apps.whiteboard.boards.removeHeading'),
      text: i18n.t('apps.whiteboard.boards.removeText', platformWords()),
      tone: 'danger',
    });
    if (!isConfirmed) {
      return;
    }
    this.events.emit('remove', boardId);
  }

  private writeTexts(): void {
    const { createName, dialog, empty } = this._refs;
    dialog.heading.set(i18n.t('apps.whiteboard.boards.heading'));
    empty.heading.set(i18n.t('apps.whiteboard.boards.emptyHeading'));
    empty.description.set(i18n.t('apps.whiteboard.boards.emptyText', platformWords()));
    createName.textContent = i18n.t('apps.whiteboard.boards.create');
    this.drawBoards();
  }
}

/** What a board's picture says of where it is shown: nothing when no pane shows it. */
const BOARD_PLACE_BADGE = {
  elsewhere: 'apps.whiteboard.boards.openElsewhere',
  free: undefined,
  here: 'apps.whiteboard.boards.openHere',
} as const satisfies Record<BoardPlace, string | undefined>;

const placeOf = ({ boardId, listing }: { readonly boardId: BoardId; readonly listing: BoardListing }): BoardPlace => {
  if (boardId === listing.currentId) {
    return 'here';
  }
  return listing.taken.has(boardId) ? 'elsewhere' : 'free';
};

WbBoardList.register();
