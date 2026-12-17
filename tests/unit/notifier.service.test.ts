import { afterEach, describe, expect, it, vi } from 'vitest';

import { NOTIFIER_UNTIL_CLOSED } from '../../src/services/notifier/notifier.constants';
import { notifier } from '../../src/services/notifier/notifier.service';

import type { confirmDialog, toast } from '@syware/jlib';

type ToastOptions = Parameters<typeof toast>[0];
type ConfirmOptions = Parameters<typeof confirmDialog>[0];

const toasts: ToastOptions[] = [];
const questions: ConfirmOptions[] = [];

vi.mock('@syware/jlib', async (original) => ({
  ...(await original()),
  confirmDialog: (options: ConfirmOptions) => {
    questions.push(options);
    return Promise.resolve(true);
  },
  toast: (options: ToastOptions) => {
    toasts.push(options);
    return { dismiss: () => undefined, update: () => undefined };
  },
}));

const NOTICE = { heading: 'Heading', text: 'Text', tone: 'info' } as const;

describe('notifier', () => {
  afterEach(() => {
    toasts.splice(0);
    questions.splice(0);
  });

  it('shows a notice as a toast that leaves by itself', () => {
    notifier.notify(NOTICE);

    expect(toasts).toEqual([NOTICE]);
  });

  it('keeps an offer until it is closed, with its action', () => {
    const onAction = vi.fn();

    notifier.offer({ ...NOTICE, actionLabel: 'Go', onAction });
    toasts.at(-1)?.onAction?.();

    expect(toasts.at(-1)).toMatchObject({ actionLabel: 'Go', closable: true, duration: NOTIFIER_UNTIL_CLOSED });
    expect(onAction).toHaveBeenCalledOnce();
  });

  it('asks a question in a confirm dialog and gives its answer', async () => {
    const question = {
      cancelLabel: 'No',
      confirmLabel: 'Yes',
      heading: 'Sure?',
      text: 'Text',
      tone: 'danger',
    } as const;

    await expect(notifier.confirm(question)).resolves.toBe(true);
    expect(questions).toEqual([question]);
  });
});
