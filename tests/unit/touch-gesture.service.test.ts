import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { followGestures } from '../../src/services/touch-gesture/touch-gesture.service';
import { pointer } from './support/pointer';

import type { GestureHandlers } from '../../src/types/touch-gesture.types';

const handlersSpy = () => {
  const handlers = {
    strokeCancel: vi.fn<GestureHandlers['strokeCancel']>(),
    strokeEnd: vi.fn<GestureHandlers['strokeEnd']>(),
    strokeLost: vi.fn<GestureHandlers['strokeLost']>(),
    strokeMove: vi.fn<GestureHandlers['strokeMove']>(),
    strokeStart: vi.fn<GestureHandlers['strokeStart']>(),
    view: vi.fn<GestureHandlers['view']>(),
  };
  return handlers;
};

const wheel = (target: Element, init: WheelEventInit): void => {
  target.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, ...init }));
};

describe('followGestures', () => {
  let controller = new AbortController();
  let element = document.createElement('div');
  let handlers = handlersSpy();

  beforeEach(() => {
    controller = new AbortController();
    element = document.body.appendChild(document.createElement('div'));
    handlers = handlersSpy();
    followGestures(element, { handlers, signal: controller.signal });
  });

  afterEach(() => {
    controller.abort();
    document.body.replaceChildren();
  });

  it("draws with one finger, or the board's one pointer: down, along, up", () => {
    const finger = pointer(element);

    finger.down([10, 10]);
    finger.move([20, 10], [30, 10]);
    finger.up([30, 10]);

    expect(handlers.strokeStart).toHaveBeenCalledOnce();
    expect(handlers.strokeMove).toHaveBeenCalledTimes(2);
    expect(handlers.strokeEnd).toHaveBeenCalledOnce();
    expect(handlers.view).not.toHaveBeenCalled();
  });

  it('says the stroke is lost when the pointer comes up out of sight, or the browser takes it away', () => {
    const finger = pointer(element);
    finger.down([10, 10]);
    finger.hover([20, 10]);
    expect(handlers.strokeLost).toHaveBeenCalledOnce();

    finger.down([10, 10]);
    finger.lose([10, 10]);

    expect(handlers.strokeLost).toHaveBeenCalledTimes(2);
    expect(handlers.strokeEnd).not.toHaveBeenCalled();
  });

  it('loses nothing when the browser gives the pointer back after the finger is up', () => {
    const finger = pointer(element);

    finger.down([10, 10]);
    finger.up([10, 10]);
    finger.lose([10, 10]);

    expect(handlers.strokeEnd).toHaveBeenCalledOnce();
    expect(handlers.strokeLost).not.toHaveBeenCalled();
  });

  it('cancels the stroke when the system takes the pointer back', () => {
    const finger = pointer(element);

    finger.down([10, 10]);
    finger.cancel([10, 10]);

    expect(handlers.strokeCancel).toHaveBeenCalledOnce();
    expect(handlers.strokeEnd).not.toHaveBeenCalled();
  });

  it('turns a stroke into a pinch at the second finger: spread apart, the view zooms in around their middle', () => {
    const first = pointer(element);
    const second = pointer(element, { id: 2, primary: false });

    first.down([100, 100]);
    second.down([200, 100]);
    second.move([300, 100]);

    expect(handlers.strokeCancel).toHaveBeenCalledOnce();
    expect(handlers.view).toHaveBeenCalledExactlyOnceWith({ center: [200, 100], pan: [50, 0], zoom: 2 });
  });

  it('slides the view with two fingers moved together', () => {
    const first = pointer(element);
    const second = pointer(element, { id: 2, primary: false });
    first.down([100, 100]);
    second.down([200, 100]);

    first.move([100, 140]);
    second.move([200, 140]);

    expect(handlers.view.mock.calls.map(([change]) => change.pan)).toEqual([
      [0, 20],
      [0, 20],
    ]);
  });

  it('draws nothing with the finger left after a pinch, until every finger is up', () => {
    const first = pointer(element);
    const second = pointer(element, { id: 2, primary: false });
    first.down([100, 100]);
    second.down([200, 100]);

    second.up([200, 100]);
    first.move([120, 100]);
    first.up([120, 100]);
    expect(handlers.strokeStart).toHaveBeenCalledOnce();

    first.down([10, 10]);

    expect(handlers.strokeStart).toHaveBeenCalledTimes(2);
  });

  it("draws nothing with a mouse's other buttons", () => {
    element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 2, buttons: 2, pointerId: 1 }));

    expect(handlers.strokeStart).not.toHaveBeenCalled();
  });

  it('slides the view with the wheel, and zooms it with Ctrl, as a trackpad pinches', () => {
    wheel(element, { deltaX: 0, deltaY: 30 });
    wheel(element, { ctrlKey: true, deltaY: -10 });

    const [slide, pinch] = handlers.view.mock.calls.map(([change]) => change);
    expect(slide).toEqual({ center: [0, 0], pan: [-0, -30], zoom: 1 });
    expect(pinch?.zoom).toBeCloseTo(Math.exp(0.1));
  });

  it('keeps the page from scrolling or zooming under the board', () => {
    const event = new WheelEvent('wheel', { bubbles: true, cancelable: true, ctrlKey: true, deltaY: 5 });

    element.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
  });

  it('keeps the view of a stroke under way', () => {
    pointer(element).down([10, 10]);

    wheel(element, { deltaY: 30 });

    expect(handlers.view).not.toHaveBeenCalled();
  });

  it("zooms with Safari's own pinch, by what it scaled since the last event", () => {
    const safari = (type: string, scale: number): void => {
      element.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { clientX: 50, clientY: 60, scale }));
    };

    safari('gesturestart', 1);
    safari('gesturechange', 1.5);
    safari('gesturechange', 3);
    safari('gestureend', 3);

    expect(handlers.view.mock.calls.map(([change]) => [change.zoom, change.center])).toEqual([
      [1.5, [50, 60]],
      [2, [50, 60]],
    ]);
  });

  it('follows nothing once its signal aborts', () => {
    controller.abort();

    pointer(element).down([10, 10]);
    wheel(element, { deltaY: 30 });

    expect(handlers.strokeStart).not.toHaveBeenCalled();
    expect(handlers.view).not.toHaveBeenCalled();
  });
});
