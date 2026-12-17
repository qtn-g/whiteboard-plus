import { confirmDialog, toast } from '@syware/jlib';

import { NOTIFIER_UNTIL_CLOSED } from './notifier.constants';

import type { Notifier } from '../../types/notifier.types';

/** The notifier on jlib's toasts and confirm dialog: the one module that shows them. */
export const notifier: Notifier = {
  confirm: (question) => confirmDialog(question),
  notify: (notice) => {
    toast(notice);
  },
  offer: (offer) => {
    toast({ ...offer, closable: true, duration: NOTIFIER_UNTIL_CLOSED });
  },
};
