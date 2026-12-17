import { describe, expect, it } from 'vitest';

import { SPLIT_PULL } from '../../src/shell/shell.constants';
import { dragLabelAt, pointerAlong, pullAt } from '../../src/shell/split-pull';

const MIN = 15;

describe('pointerAlong', () => {
  it('says where the finger is along the board, in percent from its left', () => {
    expect(pointerAlong({ clientX: 600, left: 100, width: 1000 })).toBe(50);
    expect(pointerAlong({ clientX: 1150, left: 100, width: 1000 })).toBe(105);
  });

  it('says the middle while the board has no width', () => {
    expect(pointerAlong({ clientX: 600, left: 0, width: 0 })).toBe(50);
  });
});

describe('pullAt', () => {
  it('leaves an ordinary drag, within the limits, alone', () => {
    expect(pullAt({ min: MIN, pointer: 50, previous: undefined })).toBeUndefined();
    expect(pullAt({ min: MIN, pointer: 85, previous: undefined })).toBeUndefined();
    expect(pullAt({ min: MIN, pointer: 15, previous: undefined })).toBeUndefined();
  });

  it('follows the finger past the limit with a resistance, towards its side', () => {
    expect(pullAt({ min: MIN, pointer: 89, previous: undefined })).toEqual({
      isSnapped: false,
      offset: 4 * SPLIT_PULL.resistance,
      side: 'end',
    });
    expect(pullAt({ min: MIN, pointer: 12, previous: undefined })?.side).toBe('start');
  });

  it('snaps to the edge once far enough past the limit', () => {
    expect(pullAt({ min: MIN, pointer: 85 + SPLIT_PULL.snapIn, previous: undefined })).toEqual({
      isSnapped: true,
      offset: MIN,
      side: 'end',
    });
    expect(pullAt({ min: MIN, pointer: 15 - SPLIT_PULL.snapIn, previous: undefined })?.isSnapped).toBe(true);
  });

  it('holds on to the edge until the finger is back near the limit, so that it does not flicker', () => {
    const snapped = pullAt({ min: MIN, pointer: 95, previous: undefined });
    expect(pullAt({ min: MIN, pointer: 85 + SPLIT_PULL.snapOut + 1, previous: snapped })?.isSnapped).toBe(true);
    expect(pullAt({ min: MIN, pointer: 85 + SPLIT_PULL.snapOut - 1, previous: snapped })?.isSnapped).toBe(false);
  });

  it('does not carry a snap from one side to the other', () => {
    const snappedEnd = pullAt({ min: MIN, pointer: 95, previous: undefined });
    expect(pullAt({ min: MIN, pointer: 10, previous: snappedEnd })?.isSnapped).toBe(false);
  });
});

describe('dragLabelAt', () => {
  it('sits under the divider, past its limit while it is pulled', () => {
    expect(dragLabelAt({ min: MIN, position: 42, pull: undefined })).toBe(42);
    expect(dragLabelAt({ min: MIN, position: 85, pull: { isSnapped: false, offset: 2, side: 'end' } })).toBe(87);
    expect(dragLabelAt({ min: MIN, position: 15, pull: { isSnapped: false, offset: 2, side: 'start' } })).toBe(13);
  });

  it('sits over the middle of the pane that closes once snapped', () => {
    expect(dragLabelAt({ min: MIN, position: 85, pull: { isSnapped: true, offset: MIN, side: 'end' } })).toBe(92.5);
    expect(dragLabelAt({ min: MIN, position: 15, pull: { isSnapped: true, offset: MIN, side: 'start' } })).toBe(7.5);
  });
});
