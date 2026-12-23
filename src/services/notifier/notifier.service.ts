import { Bus } from '@jadis/core';
import { toast } from '@syware/jlib';

import { NOTIFIER_UNTIL_CLOSED } from './notifier.constants';
import { WbQuestionDialog } from './question-dialog';

import type { NoticeEvents, Notifier } from '../../types/notifier.types';

/**
 * Says each message shown: jlib lays its messages over everything on the page, so what must stay above them, as what
 * the bar opens, goes back up then.
 */
export const noticeBus = new Bus<NoticeEvents>();

/** The notifier on jlib's toasts and dialog: the one module that shows them. */
export const notifier: Notifier = {
  confirm: async (question) => {
    const dialog = document.body.appendChild(new WbQuestionDialog());
    const confirmed = await dialog.ask(question);
    dialog.remove();
    return confirmed;
  },
  notify: (notice) => {
    toast(notice);
    noticeBus.emit('shown', undefined);
  },
  offer: (offer) => {
    toast({ ...offer, closable: true, duration: NOTIFIER_UNTIL_CLOSED });
    noticeBus.emit('shown', undefined);
  },
};
