import { afterEach, describe, expect, it, vi } from 'vitest';

import { offerUpdate } from '../../src/pwa/update-offer';

import type { toast } from '@syware/jlib';

type ToastOptions = Parameters<typeof toast>[0];

const toasts: ToastOptions[] = [];

vi.mock('@syware/jlib', async (original) => ({
  ...(await original()),
  toast: (options: ToastOptions) => {
    toasts.push(options);
    return { dismiss: () => undefined, update: () => undefined };
  },
}));

/** Taps "update" on the toast shown last, and waits for what it does. */
const tapUpdate = async (): Promise<void> => {
  toasts.at(-1)?.onAction?.();
  await new Promise((resolve) => setTimeout(resolve));
};

const guardOf = ({ holdsInk, keepsInk }: { holdsInk: boolean; keepsInk: boolean }) => ({
  ask: vi.fn(() => Promise.resolve(!keepsInk)),
  holdsInk: () => holdsInk,
});

describe('offerUpdate', () => {
  afterEach(() => {
    toasts.splice(0);
  });

  it('stays until tapped, and updates at once when no ink would be lost', async () => {
    const guard = guardOf({ holdsInk: false, keepsInk: false });
    const update = vi.fn(() => Promise.resolve());

    offerUpdate({ guard, update });
    expect(toasts.at(-1)?.duration).toBe(0);
    expect(update).not.toHaveBeenCalled();
    await tapUpdate();

    expect(guard.ask).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledOnce();
  });

  it('asks first when a pane holds ink, and offers the update again when the ink is kept', async () => {
    const guard = guardOf({ holdsInk: true, keepsInk: true });
    const update = vi.fn(() => Promise.resolve());

    offerUpdate({ guard, update });
    await tapUpdate();

    expect(guard.ask).toHaveBeenCalledOnce();
    expect(update).not.toHaveBeenCalled();
    expect(toasts).toHaveLength(2);
  });

  it('updates once the teacher lets the ink go', async () => {
    const guard = guardOf({ holdsInk: true, keepsInk: false });
    const update = vi.fn(() => Promise.resolve());

    offerUpdate({ guard, update });
    await tapUpdate();

    expect(update).toHaveBeenCalledOnce();
  });
});
