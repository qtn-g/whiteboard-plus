import { describe, expect, it } from 'vitest';

import { holdPress, movePress, startPress, takenChoice } from '../../src/shell/dock-gesture';

import type { DockPress, PressPoint } from '../../src/types/dock-gesture.types';

/** A press on the middle of a button 100 high, at (500, 900), at time 1000. */
const DOWN: PressPoint = { time: 1000, x: 500, y: 900 };

const press = (): DockPress<string> => startPress<string>(DOWN, 100);

/** The pointer goes that far from where it went down, some time after it did. */
const by = ([x, y]: readonly [number, number], after: number): PressPoint => ({
  time: DOWN.time + after,
  x: DOWN.x + x,
  y: DOWN.y + y,
});

describe('a press on a tool of the bar', () => {
  it('is a tap while it neither lasts nor goes up', () => {
    const moved = movePress(press(), { at: by([3, -4], 90), choice: undefined });

    expect(moved.opened).toBeUndefined();
    expect(takenChoice(moved, 1090)).toBeUndefined();
  });

  it('opens the strip once held, and takes nothing where it is, whatever lies under it', () => {
    const held = holdPress(press(), 1380);

    expect(held.opened?.by).toBe('hold');
    const trembling = movePress(held, { at: by([2, -5], 1500), choice: 'red' });
    expect(takenChoice(trembling, 9000)).toBeUndefined();
  });

  it('does not open for a finger that went away before the hold', () => {
    const away = movePress(press(), { at: by([60, 0], 200), choice: undefined });

    expect(holdPress(away, 1380).opened).toBeUndefined();
  });

  it.each([
    [20, false],
    [24, false],
    [25, true],
    [60, true],
  ])('swiped up by %d, opens the strip: %s', (up, opens) => {
    const swiped = movePress(press(), { at: by([0, -up], 60), choice: undefined });

    expect(swiped.opened !== undefined).toBe(opens);
  });

  it('does not open for a swipe down or sideways', () => {
    expect(movePress(press(), { at: by([0, 80], 60), choice: undefined }).opened).toBeUndefined();
    expect(movePress(press(), { at: by([80, 0], 60), choice: undefined }).opened).toBeUndefined();
  });

  it('takes the choice it slid sideways to, by more than 40 % of the height of the button', () => {
    const opened = movePress(press(), { at: by([0, -30], 60), choice: undefined });

    const short = movePress(opened, { at: by([40, -90], 120), choice: 'blue' });
    const far = movePress(opened, { at: by([41, -90], 120), choice: 'blue' });

    expect(takenChoice(short, 1120)).toBeUndefined();
    expect(takenChoice(far, 1120)).toBe('blue');
  });

  it('takes the choice under it as it goes along, and none once off them all', () => {
    const held = holdPress(press(), 1380);
    const blue = movePress(held, { at: by([-90, -90], 1500), choice: 'blue' });
    const green = movePress(blue, { at: by([10, -90], 1520), choice: 'green' });
    const off = movePress(green, { at: by([10, -300], 1540), choice: undefined });

    expect(takenChoice(blue, 2500)).toBe('blue');
    // It slid far enough already: back in line with the button, it still means the choice it is on.
    expect(takenChoice(green, 2520)).toBe('green');
    expect(takenChoice(off, 2540)).toBeUndefined();
  });

  it('takes none after a quick flick that ends on a choice, and the choice it rests on for 200 ms', () => {
    const flicked = movePress(press(), { at: by([5, -90], 80), choice: 'green' });

    expect(flicked.opened?.by).toBe('swipe');
    expect(takenChoice(flicked, 1080)).toBeUndefined();
    expect(takenChoice(flicked, 1279)).toBeUndefined();
    expect(takenChoice(flicked, 1280)).toBe('green');
  });

  it('rests on a choice from when it came to it, not from another', () => {
    const red = movePress(press(), { at: by([5, -90], 80), choice: 'red' });
    const green = movePress(red, { at: by([20, -90], 250), choice: 'green' });
    const still = movePress(green, { at: by([21, -90], 300), choice: 'green' });

    expect(takenChoice(still, 1400)).toBeUndefined();
    expect(takenChoice(still, 1450)).toBe('green');
  });
});
