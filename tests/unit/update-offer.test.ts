import { afterEach, describe, expect, it, vi } from 'vitest';

import { offerUpdate } from '../../src/pwa/update-offer';

import type { Notice, Offer } from '../../src/types/notifier.types';

const offers: Offer[] = [];
const notices: Notice[] = [];

const notifier = {
  notify: (notice: Notice) => {
    notices.push(notice);
  },
  offer: (offer: Offer) => {
    offers.push(offer);
  },
};

/** Taps "update" on the offer shown last, and waits for what it does. */
const tapUpdate = async (): Promise<void> => {
  offers.at(-1)?.onAction();
  await new Promise((resolve) => setTimeout(resolve));
};

const guardOf = ({ holdsInk, keepsInk }: { holdsInk: boolean; keepsInk: boolean }) => ({
  ask: vi.fn(() => Promise.resolve(!keepsInk)),
  holdsInk: () => holdsInk,
});

describe('offerUpdate', () => {
  afterEach(() => {
    offers.splice(0);
    notices.splice(0);
  });

  it('stays until tapped, and updates at once when no ink would be lost', async () => {
    const guard = guardOf({ holdsInk: false, keepsInk: false });
    const update = vi.fn(() => Promise.resolve());

    offerUpdate({ guard, notifier, update });
    expect(offers).toHaveLength(1);
    expect(notices).toEqual([]);
    expect(update).not.toHaveBeenCalled();
    await tapUpdate();

    expect(guard.ask).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledOnce();
  });

  it('asks first when a pane holds ink, and offers the update again when the ink is kept', async () => {
    const guard = guardOf({ holdsInk: true, keepsInk: true });
    const update = vi.fn(() => Promise.resolve());

    offerUpdate({ guard, notifier, update });
    await tapUpdate();

    expect(guard.ask).toHaveBeenCalledOnce();
    expect(update).not.toHaveBeenCalled();
    expect(offers).toHaveLength(2);
  });

  it('updates once the teacher lets the ink go', async () => {
    const guard = guardOf({ holdsInk: true, keepsInk: false });
    const update = vi.fn(() => Promise.resolve());

    offerUpdate({ guard, notifier, update });
    await tapUpdate();

    expect(update).toHaveBeenCalledOnce();
  });
});
