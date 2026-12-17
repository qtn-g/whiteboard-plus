import type { ShareDialogTexts, ShareDialogView } from '../../types/share-dialog.types';

export const SHARE_DIALOG_TEXTS: Record<ShareDialogView, ShareDialogTexts> = {
  blocked: {
    confirm: 'shareDialog.retry',
    dismiss: 'shareDialog.close',
    hasSteps: true,
    heading: 'shareDialog.blocked.heading',
    text: 'shareDialog.blocked.text',
  },
  failed: {
    confirm: 'shareDialog.retry',
    dismiss: 'shareDialog.close',
    hasSteps: false,
    heading: 'shareDialog.failed.heading',
    text: 'shareDialog.failed.text',
  },
  tip: {
    confirm: 'shareDialog.tip.confirm',
    dismiss: 'shareDialog.cancel',
    hasSteps: false,
    heading: 'shareDialog.tip.heading',
    text: 'shareDialog.tip.text',
  },
  unsupported: {
    confirm: undefined,
    dismiss: 'shareDialog.close',
    hasSteps: false,
    heading: 'shareDialog.unsupported.heading',
    text: 'shareDialog.unsupported.text',
  },
};
