import { Jadis } from '@jadis/core';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createCoverService } from '../../src/services/cover/cover.service';
import { WbPaneCover } from '../../src/shell/pane-cover';
import { PANE_COVER_GRIP } from '../../src/shell/pane-cover.constants';
import { revealAt } from '../../src/shell/pane-cover.rules';
import { pointer } from './support/pointer';

describe('revealAt', () => {
  it('shows as much of the content as the finger moved down', () => {
    expect(revealAt({ drag: 120, room: 800, start: 0 })).toBe(120);
    expect(revealAt({ drag: 40, room: 800, start: 120 })).toBe(160);
    expect(revealAt({ drag: -50, room: 800, start: 160 })).toBe(110);
  });

  it('never covers more than the whole content, nor lets the edge leave the pane', () => {
    expect(revealAt({ drag: -200, room: 800, start: 100 })).toBe(0);
    expect(revealAt({ drag: 2000, room: 800, start: 0 })).toBe(800 - PANE_COVER_GRIP);
    expect(revealAt({ drag: 50, room: 30, start: 0 })).toBe(0);
  });
});

describe('createCoverService', () => {
  it('covers and uncovers a pane, once each, saying so', () => {
    const covers = createCoverService();
    const changes: string[][] = [];
    covers.bus.register('change', (covered) => changes.push([...covered]), new AbortController().signal);

    covers.cover('pane-1');
    covers.cover('pane-1');
    covers.cover('pane-2');
    covers.uncover('pane-1');
    covers.uncover('pane-1');

    expect(changes).toEqual([['pane-1'], ['pane-1', 'pane-2'], ['pane-2']]);
    expect([covers.isCovered('pane-1'), covers.isCovered('pane-2')]).toEqual([false, true]);
  });
});

describe('wb-pane-cover', () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  const renderCover = async () => {
    const cover = document.body.appendChild(new WbPaneCover());
    await Jadis.settled();
    vi.spyOn(cover, 'clientHeight', 'get').mockReturnValue(700);
    cover.top.set(100);
    const sheet = cover.shadowRoot?.querySelector<HTMLElement>('.sheet');
    if (!sheet) {
      throw new Error('The cover has no sheet.');
    }
    return { cover, sheet };
  };

  it('lays its sheet under the header, and slides its edge down with one finger, line by line', async () => {
    const { cover, sheet } = await renderCover();
    const finger = pointer(sheet);

    finger.down([500, 120]);
    finger.move([500, 160], [500, 200]);
    finger.up([500, 200]);

    expect(cover.revealed()).toBe(80);
    expect(cover.style.getPropertyValue('--cover-top')).toBe('100px');
    expect(cover.style.getPropertyValue('--reveal')).toBe('80px');

    finger.down([500, 200]);
    finger.move([500, 1200]);
    finger.up([500, 1200]);

    expect(cover.revealed()).toBe(700 - 100 - PANE_COVER_GRIP);
  });

  it('keeps a tap on it to itself: it selects nothing, and shows nothing more', async () => {
    const { cover, sheet } = await renderCover();
    const down = new PointerEvent('pointerdown', { bubbles: true, button: 0, cancelable: true, clientY: 150 });

    sheet.dispatchEvent(down);
    pointer(sheet).up([0, 150]);

    expect(down.defaultPrevented).toBe(true);
    expect(cover.revealed()).toBe(0);
  });

  it('is whole again once laid again', async () => {
    const { cover, sheet } = await renderCover();
    pointer(sheet).down([0, 100]);
    pointer(sheet).move([0, 300]);
    pointer(sheet).up([0, 300]);

    cover.reset();

    expect(cover.revealed()).toBe(0);
  });
});
