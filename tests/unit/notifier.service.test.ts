import { Jadis } from '@jadis/core';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { NOTIFIER_UNTIL_CLOSED } from '../../src/services/notifier/notifier.constants';
import { noticeBus, notifier } from '../../src/services/notifier/notifier.service';
import { stubModalDialogs } from './support/fake-capture';

import type { JlButton, JlDialog, toast } from '@syware/jlib';
import type { Question } from '../../src/types/notifier.types';

type ToastOptions = Parameters<typeof toast>[0];

const toasts: ToastOptions[] = [];

vi.mock('@syware/jlib', async (original) => ({
  ...(await original()),
  toast: (options: ToastOptions) => {
    toasts.push(options);
    return { dismiss: () => undefined, update: () => undefined };
  },
}));

const NOTICE = { heading: 'Heading', text: 'Text', tone: 'info' } as const;

describe('notifier', () => {
  beforeAll(() => stubModalDialogs());

  afterEach(() => {
    toasts.splice(0);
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

  it('says each message once it shows, so that what must stay above it goes back up', () => {
    const shown: number[] = [];
    noticeBus.register('shown', () => shown.push(toasts.length), new AbortController().signal);

    notifier.notify(NOTICE);
    notifier.offer({ ...NOTICE, actionLabel: 'Go', onAction: () => undefined });

    expect(shown).toEqual([1, 2]);
  });

  describe('asks a question', () => {
    const QUESTION: Question = {
      cancelLabel: 'Garder le dessin',
      confirmLabel: 'Effacer le dessin',
      heading: 'Effacer le dessin ?',
      text: 'Cela ne peut pas être annulé.',
      tone: 'danger',
    };

    const open = () => {
      const answer = notifier.confirm(QUESTION);
      // The one just opened: an earlier one leaves the page once its close has been told.
      const host = [...document.querySelectorAll('wb-question-dialog')].at(-1);
      const find = <T extends Element>(selector: string): T | null | undefined =>
        host?.shadowRoot?.querySelector<T>(selector);
      return { answer, dialog: find<JlDialog>('jl-dialog'), find, host };
    };

    it('in a dialog of its own words, its confirm red when it loses something', () => {
      const { dialog, find } = open();

      expect(dialog?.open.get()).toBe(true);
      expect([dialog?.heading.get(), dialog?.description.get()]).toEqual([QUESTION.heading, QUESTION.text]);
      expect(find<JlButton>('.cancel')?.label.get()).toBe(QUESTION.cancelLabel);
      expect(find<JlButton>('.confirm')?.label.get()).toBe(QUESTION.confirmLabel);
      expect(find<JlButton>('.confirm')?.variant.get()).toBe('danger');
      find<JlButton>('.cancel')?.events.emit('press');
    });

    afterEach(async () => {
      await new Promise((resolve) => setTimeout(resolve));
    });

    it('resolves true once confirmed, and leaves the page', async () => {
      const { answer, find } = open();

      find<JlButton>('.confirm')?.events.emit('press');

      await expect(answer).resolves.toBe(true);
      await Jadis.settled();
      expect(document.querySelector('wb-question-dialog')).toBeNull();
    });

    it('resolves false once cancelled or closed', async () => {
      const cancelled = open();
      cancelled.find<JlButton>('.cancel')?.events.emit('press');
      await expect(cancelled.answer).resolves.toBe(false);

      const closed = open();
      closed.dialog?.close();
      await expect(closed.answer).resolves.toBe(false);
    });
  });
});
