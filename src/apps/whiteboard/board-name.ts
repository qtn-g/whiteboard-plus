import { i18n } from '../../i18n/i18n';

import type { Board } from '../../types/storage.types';

/** A date and time in the language shown, as boards are named by them. */
export const formatBoardDate = (time: number): string =>
  new Intl.DateTimeFormat(i18n.locale, { dateStyle: 'medium', timeStyle: 'short' }).format(time);

/** A board by when it was created: those created in the same minute also by their number. */
export const boardName = ({
  board,
  number,
}: {
  readonly board: Board;
  readonly number: number | undefined;
}): string => {
  const date = formatBoardDate(board.createdAt);
  return number === undefined
    ? i18n.t('apps.whiteboard.boards.name', { date })
    : i18n.t('apps.whiteboard.boards.nameNumbered', { date, number });
};
