import { toast } from '@syware/jlib';

import { NOTIFIER_UNTIL_CLOSED } from './notifier.constants';
import { WbQuestionDialog } from './question-dialog';

import type { Notifier } from '../../types/notifier.types';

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
  },
  offer: (offer) => {
    toast({ ...offer, closable: true, duration: NOTIFIER_UNTIL_CLOSED });
  },
};
