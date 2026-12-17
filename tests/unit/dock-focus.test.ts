import { describe, expect, it } from 'vitest';

import { nextFocusIndex } from '../../src/shell/dock-focus';

describe('nextFocusIndex', () => {
  it('moves to the next button with the arrows, round from either end', () => {
    expect(nextFocusIndex({ count: 5, index: 2, key: 'ArrowRight' })).toBe(3);
    expect(nextFocusIndex({ count: 5, index: 4, key: 'ArrowRight' })).toBe(0);
    expect(nextFocusIndex({ count: 5, index: 0, key: 'ArrowLeft' })).toBe(4);
  });

  it('goes to the first and the last with Home and End, and leaves other keys alone', () => {
    expect(nextFocusIndex({ count: 5, index: 2, key: 'Home' })).toBe(0);
    expect(nextFocusIndex({ count: 5, index: 2, key: 'End' })).toBe(4);
    expect(nextFocusIndex({ count: 5, index: 2, key: 'ArrowUp' })).toBeUndefined();
    expect(nextFocusIndex({ count: 5, index: 2, key: 'Enter' })).toBeUndefined();
  });
});
