import { describe, expect, it } from 'vitest';

import {
  isScaleGesture,
  pinchChange,
  scaleChange,
  wheelChange,
} from '../../src/services/touch-gesture/touch-gesture.rules';

const WHEEL = { ctrlKey: false, deltaMode: 0, deltaX: 0, deltaY: 0, point: [10, 20] } as const;

describe('pinchChange', () => {
  it('follows the middle of two fingers, and zooms by how much they spread', () => {
    expect(
      pinchChange({
        from: [
          [0, 0],
          [100, 0],
        ],
        to: [
          [0, 50],
          [200, 50],
        ],
      }),
    ).toEqual({ center: [100, 50], pan: [50, 50], zoom: 2 });
  });

  it('zooms nothing with two fingers on one point', () => {
    expect(
      pinchChange({
        from: [
          [10, 10],
          [10, 10],
        ],
        to: [
          [20, 10],
          [40, 10],
        ],
      }).zoom,
    ).toBe(1);
  });
});

describe('wheelChange', () => {
  it('slides the view the other way than the wheel, as a page scrolls', () => {
    expect(wheelChange({ ...WHEEL, deltaX: 5, deltaY: 30 })).toEqual({ center: [10, 20], pan: [-5, -30], zoom: 1 });
  });

  it('counts a wheel in lines in pixels', () => {
    expect(wheelChange({ ...WHEEL, deltaMode: 1, deltaY: 2 }).pan).toEqual([-0, -32]);
  });

  it('zooms with Ctrl around the pointer, in as the trackpad pinches out, by a step at most for a notch', () => {
    const pinchOut = wheelChange({ ...WHEEL, ctrlKey: true, deltaY: -10 });
    const notch = wheelChange({ ...WHEEL, ctrlKey: true, deltaY: 100 });

    expect(pinchOut).toEqual({ center: [10, 20], pan: [0, 0], zoom: Math.exp(0.1) });
    expect(notch.zoom).toBeCloseTo(Math.exp(-0.25));
  });
});

describe('scaleChange', () => {
  it("zooms by what Safari's pinch scaled since its last event", () => {
    expect(scaleChange({ center: [1, 2], from: 1.5, to: 3 })).toEqual({ center: [1, 2], pan: [0, 0], zoom: 2 });
  });
});

describe('isScaleGesture', () => {
  it("knows Safari's pinch by its scale and its place", () => {
    expect(isScaleGesture(Object.assign(new Event('gesturechange'), { clientX: 1, clientY: 2, scale: 1.2 }))).toBe(
      true,
    );
    expect(isScaleGesture(new Event('gesturechange'))).toBe(false);
  });
});
