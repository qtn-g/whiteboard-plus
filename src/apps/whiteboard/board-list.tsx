import { Jadis } from '@jadis/core';
import { confirmDialog, JlButton, JlCard, JlDialog, JlEmpty, registerIcons } from '@syware/jlib';
import { FolderOpen, Plus, Trash2 } from 'lucide';

import { i18n } from '../../i18n/i18n';
import { paintThumbnail } from '../../ink/ink-render';
import styles from './board-list.css?inline';
import { BOARD_ICON } from './whiteboard.constants';
import { numberSameNames } from './whiteboard.rules';

import type { BoardListing } from '../../types/boards.types';
import type { Board, BoardId } from '../../types/storage.types';

registerIcons({ [BOARD_ICON.create]: Plus, [BOARD_ICON.empty]: FolderOpen, [BOARD_ICON.remove]: Trash2 });

/** The boards kept on this Mac, by their picture: one tap opens one, or starts a new one. */
export class WbBoardList extends Jadis {
  static readonly selector = 'wb-board-list';

  readonly events = this.useEvents<{ open: BoardId; create: undefined; remove: BoardId }>();

  private _listing: BoardListing = { boards: [], currentId: undefined, taken: new Set() };

  private readonly _refs = this.useRefs((ref) => ({
    boards: ref<HTMLDivElement>('.boards'),
    close: ref<JlButton>('.close'),
    create: ref<JlButton>('.create'),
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
        <JlEmpty icon={BOARD_ICON.empty} />
        <div class="boards" />
        <JlButton slot="actions" class="close" onPress={() => this._refs.dialog.close()} />
        <JlButton
          slot="actions"
          class="create"
          icon={BOARD_ICON.create}
          variant="primary"
          onPress={() => this.choose(() => this.events.emit('create'))}
        />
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

  private drawBoards(): void {
    const { boards } = this._listing;
    const numbers = numberSameNames({ boards, nameOf: (board) => formatDate(board.createdAt) });
    this._refs.empty.hidden = boards.length > 0;
    this._refs.boards.replaceChildren(
      ...boards.map((board) => this.createCard({ board, number: numbers.get(board.id) })),
    );
  }

  private createCard({ board, number }: { readonly board: Board; readonly number: number | undefined }): JlCard {
    const { currentId, taken } = this._listing;
    const isHere = board.id === currentId;
    const isElsewhere = taken.has(board.id);
    const thumbnail: HTMLCanvasElement = <canvas slot="media" class="thumbnail" />;
    paintThumbnail(thumbnail, board.strokes);
    return (
      <JlCard
        heading={nameOf({ board, number })}
        description={i18n.t('apps.whiteboard.boards.changed', { date: formatDate(board.updatedAt) })}
      >
        {thumbnail}
        <JlButton
          slot="footer"
          disabled={isHere || isElsewhere}
          label={i18n.t(openLabelKey({ isElsewhere, isHere }))}
          variant="primary"
          onPress={() => this.choose(() => this.events.emit('open', board.id))}
        />
        <JlButton
          slot="footer"
          disabled={isElsewhere}
          icon={BOARD_ICON.remove}
          label={i18n.t('apps.whiteboard.boards.remove')}
          variant="ghost"
          onPress={() => void this.askRemove(board.id)}
        />
      </JlCard>
    );
  }

  private choose(emit: () => void): void {
    this._refs.dialog.close();
    emit();
  }

  /** A board removed is gone from the Mac: it asks first. */
  private async askRemove(boardId: BoardId): Promise<void> {
    const isConfirmed = await confirmDialog({
      cancelLabel: i18n.t('apps.whiteboard.boards.removeCancel'),
      confirmLabel: i18n.t('apps.whiteboard.boards.removeConfirm'),
      heading: i18n.t('apps.whiteboard.boards.removeHeading'),
      text: i18n.t('apps.whiteboard.boards.removeText'),
      tone: 'danger',
    });
    if (!isConfirmed) {
      return;
    }
    this.events.emit('remove', boardId);
  }

  private writeTexts(): void {
    const { close, create, dialog, empty } = this._refs;
    dialog.heading.set(i18n.t('apps.whiteboard.boards.heading'));
    empty.heading.set(i18n.t('apps.whiteboard.boards.emptyHeading'));
    empty.description.set(i18n.t('apps.whiteboard.boards.emptyText'));
    close.label.set(i18n.t('apps.whiteboard.boards.close'));
    create.label.set(i18n.t('apps.whiteboard.boards.create'));
    this.drawBoards();
  }
}

/** A board by when it was created: those created in the same minute also by their number. */
const nameOf = ({ board, number }: { readonly board: Board; readonly number: number | undefined }): string => {
  const date = formatDate(board.createdAt);
  return number === undefined
    ? i18n.t('apps.whiteboard.boards.name', { date })
    : i18n.t('apps.whiteboard.boards.nameNumbered', { date, number });
};

const formatDate = (time: number): string =>
  new Intl.DateTimeFormat(i18n.locale, { dateStyle: 'medium', timeStyle: 'short' }).format(time);

const openLabelKey = ({
  isElsewhere,
  isHere,
}: {
  readonly isElsewhere: boolean;
  readonly isHere: boolean;
}): 'apps.whiteboard.boards.open' | 'apps.whiteboard.boards.openHere' | 'apps.whiteboard.boards.openElsewhere' => {
  if (isHere) {
    return 'apps.whiteboard.boards.openHere';
  }
  return isElsewhere ? 'apps.whiteboard.boards.openElsewhere' : 'apps.whiteboard.boards.open';
};

WbBoardList.register();
