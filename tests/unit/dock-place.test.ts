import { describe, expect, it } from 'vitest';

import { colorStripLeft, overlayLeft } from '../../src/shell/dock-place';

const ROOM = { left: 0, width: 1000 };

describe('overlayLeft', () => {
  it('centres what opens over its button', () => {
    expect(overlayLeft({ anchor: { left: 400, width: 100 }, room: ROOM, width: 300 })).toBe(300);
  });

  it('keeps it whole in the room, at either end', () => {
    expect(overlayLeft({ anchor: { left: 20, width: 100 }, room: ROOM, width: 300 })).toBe(0);
    expect(overlayLeft({ anchor: { left: 900, width: 100 }, room: ROOM, width: 300 })).toBe(700);
  });
});

describe('colorStripLeft', () => {
  it("starts a strip of colours at the bar's left edge", () => {
    expect(colorStripLeft({ anchor: { left: 80, width: 700 }, room: ROOM, width: 800 })).toBe(80);
  });

  it('moves it left only as far as it takes to show it whole', () => {
    expect(colorStripLeft({ anchor: { left: 80, width: 700 }, room: ROOM, width: 960 })).toBe(40);
  });
});
