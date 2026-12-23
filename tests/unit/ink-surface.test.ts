import { Jadis } from '@jadis/core';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { i18n } from '../../src/i18n/i18n';
import { DEFAULT_INK_SETTINGS } from '../../src/ink/ink.constants';
import { WbInkSurface } from '../../src/ink/ink-surface';
import { pointer } from './support/pointer';

import type { JlButton } from '@syware/jlib';
import type { InstrumentName } from '../../src/ink/instruments.constants';
import type { InkHistory, InkPoint, InkSize, InkViewport } from '../../src/types/ink.types';
import type { RenderedSurface } from '../types/ink-surface.test.types';

const renderSurface = async (): Promise<RenderedSurface> => {
  const surface = document.body.appendChild(new WbInkSurface());
  await Jadis.settled();
  const changes: InkHistory[] = [];
  surface.events.register('change', (history) => changes.push(history));
  const canvas = surface.shadowRoot?.querySelector<HTMLCanvasElement>('.live');
  if (!canvas) {
    throw new Error('The surface has no live canvas.');
  }
  return { canvas, changes, surface };
};

/** Where an instrument lies on the surface: nowhere when it is off it. */
const placeOf = (surface: WbInkSurface, name: InstrumentName): object | undefined =>
  surface.instruments.get().find((instrument) => instrument.name === name)?.place;

const namesOn = (surface: WbInkSurface): string[] => surface.instruments.get().map(({ name }) => name);

describe('wb-ink-surface', () => {
  beforeAll(() => {
    // jsdom draws nothing: the surface skips painting without a 2D context.
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  afterEach(async () => {
    document.body.replaceChildren();
    await i18n.setLocale('fr');
  });

  it('draws a stroke from a finger down, along, and up, as one change', async () => {
    const { canvas, changes, surface } = await renderSurface();
    const finger = pointer(canvas);

    finger.down([10, 10]);
    finger.move([20, 10], [30, 12]);
    finger.up([30, 12]);

    expect(changes).toHaveLength(1);
    expect(surface.strokes().map((stroke) => stroke.points)).toEqual([
      [
        [10, 10],
        [20, 10],
        [30, 12],
      ],
    ]);
  });

  it('draws with the settings it is given', async () => {
    const { canvas, surface } = await renderSurface();
    surface.settings = { color: 'red', eraser: 'part', highlight: 'pink', tool: 'highlighter', width: 'thick' };

    pointer(canvas).down([5, 5]);
    pointer(canvas).up([5, 5]);

    expect(surface.strokes()[0]).toMatchObject({ color: '#f472b6', tool: 'highlighter' });
    surface.settings = { ...surface.settings, tool: 'pen' };
    pointer(canvas).down([50, 50]);
    pointer(canvas).up([50, 50]);

    expect(surface.strokes()[1]).toMatchObject({ color: '#dc2626', tool: 'pen' });
  });

  it('leaves nothing when the system cancels the gesture', async () => {
    const { canvas, changes, surface } = await renderSurface();
    const finger = pointer(canvas);

    finger.down([10, 10]);
    finger.move([40, 10]);
    finger.cancel([40, 10]);

    expect(surface.strokes()).toEqual([]);
    expect(changes).toEqual([]);
  });

  it('draws one stroke at a time: a second finger cancels it, and the view stays where it is', async () => {
    const { canvas, changes, surface } = await renderSurface();
    const first = pointer(canvas);
    const second = pointer(canvas, { id: 2, primary: false });

    first.down([10, 10]);
    first.move([20, 10]);
    second.down([100, 100]);
    second.move([200, 100]);
    second.up([200, 100]);
    first.up([20, 10]);

    expect(surface.strokes()).toEqual([]);
    expect(changes).toEqual([]);
    expect(surface.zoom()).toBe(1);
  });

  describe("zoomable, as the whiteboard's", () => {
    const zoomable = async () => {
      const rendered = await renderSurface();
      rendered.surface.zoomable = true;
      const views: number[] = [];
      rendered.surface.events.register('view', (view) => views.push(view.scale));
      return { ...rendered, views };
    };

    it("zooms in as two fingers spread, and draws in the ink's units: finer, where the fingers showed", async () => {
      const { canvas, surface, views } = await zoomable();
      const first = pointer(canvas);
      const second = pointer(canvas, { id: 2, primary: false });
      first.down([100, 100]);
      second.down([200, 100]);
      second.move([300, 100]);
      second.up([300, 100]);
      first.up([100, 100]);
      expect(views).toEqual([2]);

      pointer(canvas).down([200, 100]);
      pointer(canvas).up([200, 100]);

      const [stroke] = surface.strokes();
      // The fingers' middle, at (200, 100), stayed over the ink at (150, 100): a 2× zoom halves what is around it.
      expect(stroke?.points).toEqual([[150, 100]]);
      expect(stroke?.size).toBe(3);
    });

    it("zooms by the dock's steps, and goes back to its own size and first screen", async () => {
      const { surface, views } = await zoomable();

      surface.zoomStep('in');
      surface.zoomStep('in');
      surface.zoomStep('out');
      surface.resetView();

      expect(views).toEqual([1.5, 2, 1.5, 1]);
      expect(surface.zoom()).toBe(1);
    });

    it('rubs as far as 16 CSS pixels round the finger, zoomed in: half as far in the board’s units', async () => {
      const { canvas, surface } = await zoomable();
      const finger = pointer(canvas);
      finger.down([0, 100]);
      finger.move([200, 100], [400, 100]);
      finger.up([400, 100]);
      surface.zoomStep('in');
      surface.zoomStep('in');
      surface.settings = { ...surface.settings, eraser: 'part', tool: 'eraser' };
      // At 200 %, the line shows at y 200, 12 CSS pixels wide: the eraser reaches it from 16 + 6 CSS pixels away.
      const [stroke] = surface.strokes();

      finger.down([400, 200 - 23]);
      finger.up([400, 200 - 23]);
      expect(surface.strokes()).toEqual([stroke]);
      finger.down([400, 200 - 21]);
      finger.up([400, 200 - 21]);

      expect(surface.strokes()).toHaveLength(2);
    });

    describe('with "Déplacer"', () => {
      /** The view where the surface says it moved, the tool chosen. */
      const moving = async () => {
        const rendered = await zoomable();
        rendered.surface.settings = { ...rendered.surface.settings, tool: 'move' };
        const places: InkViewport[] = [];
        rendered.surface.events.register('view', (view) => places.push(view));
        return { ...rendered, places };
      };

      const sized = (surface: WbInkSurface, { height, width }: InkSize): void => {
        Object.defineProperty(surface, 'clientWidth', { configurable: true, value: width });
        Object.defineProperty(surface, 'clientHeight', { configurable: true, value: height });
      };

      it('moves the view as far as the finger goes, zoomed or not, with no stroke and no step to undo', async () => {
        const { canvas, changes, places, surface } = await moving();
        const finger = pointer(canvas);

        finger.down([300, 300]);
        finger.move([250, 280], [200, 240]);
        finger.up([200, 240]);
        expect(places.at(-1)).toEqual({ left: -100, scale: 1, top: -60 });
        surface.resetView();
        surface.zoomStep('in');
        const zoomed = places.at(-1);
        finger.down([300, 300]);
        finger.move([200, 240]);
        finger.up([200, 240]);

        expect(places.at(-1)).toEqual({
          left: (zoomed?.left ?? 0) - 100,
          scale: 1.5,
          top: (zoomed?.top ?? 0) - 60,
        });
        expect(surface.strokes()).toEqual([]);
        expect(changes).toEqual([]);
      });

      it('moves the page over an instrument, which goes with it', async () => {
        const { canvas, places, surface } = await moving();
        surface.toggleInstrument('ruler');
        const lying = placeOf(surface, 'ruler');
        const finger = pointer(canvas);

        finger.down([0, 0]);
        finger.move([-50, -40]);
        finger.up([-50, -40]);

        expect(places.at(-1)).toEqual({ left: -50, scale: 1, top: -40 });
        expect(placeOf(surface, 'ruler')).toEqual(lying);
      });

      it('stops with the finger lifted, taken back or lost, and draws again with the pen', async () => {
        const { canvas, places, surface } = await moving();
        const finger = pointer(canvas);
        const leaving = [finger.up, finger.cancel, finger.lose];
        leaving.forEach((leave) => {
          finger.down([100, 100]);
          leave([100, 100]);
          finger.move([50, 50]);
        });
        expect(places).toEqual([]);

        surface.settings = { ...surface.settings, tool: 'pen' };
        finger.down([10, 10]);
        finger.up([10, 10]);

        expect(surface.strokes()).toHaveLength(1);
      });

      it('leaves the first screen and the far ink within reach, and brings them back once the pane shrinks', async () => {
        const { canvas, places, surface } = await moving();
        sized(surface, { height: 600, width: 1000 });
        const finger = pointer(canvas);
        const push = (): void => {
          finger.down([900, 500]);
          finger.move([-9000, -9000]);
          finger.up([-9000, -9000]);
        };

        push();
        expect(places.at(-1)).toEqual({ left: 96 - 1000, scale: 1, top: 96 - 600 });

        // The window half as wide and as high, seen again: the first screen is smaller, and still in view.
        sized(surface, { height: 300, width: 500 });
        surface.content.set(undefined);
        finger.down([100, 100]);
        finger.move([100, 100]);
        finger.up([100, 100]);
        expect(places.at(-1)).toEqual({ left: 96 - 500, scale: 1, top: 96 - 300 });
      });

      it('slides a blank board down and right too, and writes up and left of where it opened', async () => {
        const { canvas, places, surface } = await moving();
        sized(surface, { height: 600, width: 1000 });
        const finger = pointer(canvas);

        finger.down([300, 300]);
        finger.move([500, 400]);
        finger.up([500, 400]);
        expect(places.at(-1)).toEqual({ left: 200, scale: 1, top: 100 });
        surface.settings = { ...surface.settings, tool: 'pen' };
        finger.down([50, 40]);
        finger.up([50, 40]);

        expect(surface.strokes()[0]?.points).toEqual([[-150, -60]]);
      });

      it('brings the page back in view as the pane changes size, with no finger', async () => {
        const { canvas, surface } = await moving();
        sized(surface, { height: 600, width: 1000 });
        const finger = pointer(canvas);
        finger.down([900, 500]);
        finger.move([-9000, -9000]);
        finger.up([-9000, -9000]);

        sized(surface, { height: 300, width: 500 });
        surface.content.set(undefined);

        // The pen, in the top left corner of the pane, writes 96 pixels short of the first screen's far corner.
        surface.settings = { ...surface.settings, tool: 'pen' };
        finger.down([0, 0]);
        finger.up([0, 0]);
        expect(surface.strokes()[0]?.points).toEqual([[500 - 96, 300 - 96]]);
      });
    });

    it('shows another board from its first screen at its own size', async () => {
      const { surface } = await zoomable();
      surface.zoomStep('in');

      surface.load([]);

      expect(surface.zoom()).toBe(1);
    });
  });

  it('keeps its view when it is not zoomable, as the ink over the shared screen', async () => {
    const { canvas, surface } = await renderSurface();

    canvas.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, ctrlKey: true, deltaY: -20 }));
    surface.zoomStep('in');

    expect(surface.zoom()).toBe(1);
  });

  it('erases the strokes the eraser crosses, whole, with "Trait entier"', async () => {
    const { canvas, surface } = await renderSurface();
    const finger = pointer(canvas);
    finger.down([0, 50]);
    finger.move([100, 50]);
    finger.up([100, 50]);
    finger.down([0, 200]);
    finger.move([100, 200]);
    finger.up([100, 200]);
    surface.settings = { ...surface.settings, eraser: 'stroke', tool: 'eraser' };

    finger.down([50, 30]);
    finger.move([50, 60]);
    finger.up([50, 60]);

    expect(surface.strokes().map((stroke) => stroke.points[0])).toEqual([[0, 200]]);
  });

  it('rubs out the ink the eraser passes over, as one step to undo and redo; over no ink, no step', async () => {
    const { canvas, changes, surface } = await renderSurface();
    const finger = pointer(canvas);
    finger.down([0, 50]);
    finger.move([100, 50], [200, 50]);
    finger.up([200, 50]);
    const [stroke] = surface.strokes();
    surface.settings = { ...surface.settings, eraser: 'part', tool: 'eraser' };

    finger.down([100, 0]);
    finger.move([100, 100]);
    finger.up([100, 100]);
    finger.down([100, 300]);
    finger.move([200, 300]);
    finger.up([200, 300]);

    expect(changes).toHaveLength(2);
    const pieces = surface.strokes();
    expect(pieces.map((piece) => [piece.points[0], piece.points.length > 1])).toEqual([
      [[0, 50], true],
      [expect.anything(), true],
    ]);
    surface.undo();
    expect(surface.strokes()).toEqual([stroke]);
    surface.redo();
    expect(surface.strokes()).toEqual(pieces);
  });

  it('undoes, redoes and clears', async () => {
    const { canvas, surface } = await renderSurface();
    pointer(canvas).down([1, 1]);
    pointer(canvas).up([1, 1]);

    surface.undo();
    expect(surface.strokes()).toEqual([]);
    surface.redo();
    expect(surface.strokes()).toHaveLength(1);
    surface.clear();
    expect(surface.strokes()).toEqual([]);
    surface.undo();
    expect(surface.strokes()).toHaveLength(1);
  });

  it('ends the stroke where it was when the pointer comes up out of sight', async () => {
    const { canvas, surface } = await renderSurface();
    const finger = pointer(canvas);

    finger.down([10, 10]);
    finger.move([20, 10]);
    finger.hover([80, 80]);
    finger.hover([90, 90]);

    expect(surface.strokes().map((stroke) => stroke.points)).toEqual([
      [
        [10, 10],
        [20, 10],
      ],
    ]);
    finger.down([50, 50]);
    finger.up([50, 50]);
    expect(surface.strokes()).toHaveLength(2);
  });

  it('ends the stroke when the browser takes the pointer away, and draws again at the next touch', async () => {
    const { canvas, surface } = await renderSurface();
    const finger = pointer(canvas);

    finger.down([10, 10]);
    finger.move([20, 10]);
    finger.lose([20, 10]);
    finger.down([50, 50]);
    finger.up([50, 50]);

    expect(surface.strokes()).toHaveLength(2);
  });

  it('draws again at the new pixel density when the window moves to another screen', async () => {
    const changes: Array<() => void> = [];
    vi.stubGlobal('matchMedia', () => ({
      addEventListener: (_type: string, listener: () => void) => changes.push(listener),
    }));
    const { surface } = await renderSurface();
    Object.defineProperty(surface, 'clientWidth', { configurable: true, value: 100 });
    Object.defineProperty(surface, 'clientHeight', { configurable: true, value: 50 });
    vi.stubGlobal('devicePixelRatio', 2);

    changes.forEach((change) => {
      change();
    });

    expect(surface.shadowRoot?.querySelector('canvas')?.width).toBe(200);
    vi.unstubAllGlobals();
  });

  it('fits a page to its width within its margins, and keeps its ink in the page’s units at any width', async () => {
    const { canvas, surface } = await renderSurface();
    surface.pageMargin = { side: 24, top: 96 };
    const page = { height: 842, width: 595 };
    const widen = (width: number): void => {
      Object.defineProperty(surface, 'clientWidth', { configurable: true, value: width });
      Object.defineProperty(surface, 'clientHeight', { configurable: true, value: 700 });
      surface.content.set({ ...page });
    };

    widen(24 + 595 * 2 + 24);
    expect(surface.fittedScale()).toBe(2);
    pointer(canvas).down([24 + 200, 96 + 100]);
    pointer(canvas).up([24 + 200, 96 + 100]);
    widen(24 + 595 + 24);
    pointer(canvas).down([24 + 100, 96 + 50]);
    pointer(canvas).up([24 + 100, 96 + 50]);

    expect(surface.strokes().map((stroke) => stroke.points)).toEqual([[[100, 50]], [[100, 50]]]);
  });

  it('scales the whole history, a stroke kept by several steps staying one stroke', async () => {
    const { canvas, surface } = await renderSurface();
    pointer(canvas).down([10, 20]);
    pointer(canvas).up([10, 20]);
    pointer(canvas).down([30, 40]);
    pointer(canvas).up([30, 40]);

    surface.rescale(2);
    surface.undo();

    expect(surface.strokes().map((stroke) => stroke.points)).toEqual([[[20, 40]]]);
  });

  it('keeps the page from selecting text under a stroke', async () => {
    const { canvas } = await renderSurface();
    const down = new PointerEvent('pointerdown', {
      bubbles: true,
      button: 0,
      buttons: 1,
      cancelable: true,
      isPrimary: true,
    });

    canvas.dispatchEvent(down);

    expect(down.defaultPrevented).toBe(true);
  });

  describe('with the set square on it', () => {
    /** Level, the middle of its long edge at 300, 300: the edge runs from 20 to 580, the right angle at 300, 20. */
    const withSetSquare = async () => {
      const rendered = await renderSurface();
      rendered.surface.zoomable = true;
      rendered.surface.instruments.set([{ name: 'setSquare', place: { angle: 0, origin: [300, 300] } }]);
      return rendered;
    };

    it('lays it in the middle of the view, level, and takes it off', async () => {
      const { surface } = await renderSurface();

      surface.toggleInstrument('setSquare');
      expect(placeOf(surface, 'setSquare')).toEqual({ angle: 0, origin: [0, 140] });
      surface.toggleInstrument('setSquare');

      expect(surface.instruments.get()).toEqual([]);
    });

    it('rules a pen stroke started beside its long edge straight along it, as a normal stroke', async () => {
      const { canvas, changes, surface } = await withSetSquare();
      const finger = pointer(canvas);

      finger.down([100, 315]);
      finger.move([150, 340], [200, 290]);
      finger.up([200, 290]);

      const [stroke] = surface.strokes();
      expect(changes).toHaveLength(1);
      expect(stroke).toMatchObject({ size: 6, tool: 'pen' });
      // Against the edge, outside it, half the pen's width off it.
      expect(stroke?.points.every(([, y]) => y === 303)).toBe(true);
      expect(stroke?.points[0]?.[0]).toBeCloseTo(100);
      expect(stroke?.points.at(-1)?.[0]).toBeCloseTo(200);
      surface.undo();
      expect(surface.strokes()).toEqual([]);
    });

    it('slides with one finger on its body, and draws nothing, the pen chosen', async () => {
      const { canvas, changes, surface } = await withSetSquare();
      const finger = pointer(canvas);

      finger.down([300, 200]);
      finger.move([340, 220]);
      finger.up([340, 220]);
      finger.down([300, 200]);
      finger.up([300, 200]);

      expect(surface.strokes()).toEqual([]);
      expect(changes).toEqual([]);
      expect(placeOf(surface, 'setSquare')).toEqual({ angle: 0, origin: [340, 320] });
    });

    it('turns as its handle is dragged round, landing on 45°', async () => {
      const { canvas, surface } = await withSetSquare();
      const finger = pointer(canvas);
      const radians = (43 * Math.PI) / 180;

      finger.down([580, 300]);
      finger.move([300 + 280 * Math.cos(radians), 300 + 280 * Math.sin(radians)]);
      finger.up([300, 300]);

      expect(placeOf(surface, 'setSquare')).toEqual({ angle: 45, origin: [300, 300] });
      expect(surface.strokes()).toEqual([]);
    });

    it('lets the eraser erase beside it, never ruled', async () => {
      const { canvas, surface } = await withSetSquare();
      pointer(canvas).down([100, 315]);
      pointer(canvas).up([100, 315]);
      surface.settings = { ...DEFAULT_INK_SETTINGS, eraser: 'stroke', tool: 'eraser' };

      pointer(canvas).down([100, 310]);
      pointer(canvas).up([100, 310]);

      expect(surface.strokes()).toEqual([]);
    });

    it('moves the view with two fingers on it, as anywhere else', async () => {
      const { canvas, surface } = await withSetSquare();
      const first = pointer(canvas);
      const second = pointer(canvas, { id: 2, primary: false });

      first.down([300, 200]);
      second.down([400, 200]);
      second.move([500, 200]);
      second.up([500, 200]);
      first.up([300, 200]);

      expect(surface.zoom()).toBe(2);
      expect(placeOf(surface, 'setSquare')).toEqual({ angle: 0, origin: [300, 300] });
    });
  });

  describe('with the ruler on it', () => {
    /** Level, its 0 at 100, 300: its body from 80 to 960 across and from 300 to 400 down. */
    const withRuler = async (): Promise<RenderedSurface> => {
      const rendered = await renderSurface();
      rendered.surface.zoomable = true;
      rendered.surface.instruments.set([{ name: 'ruler', place: { angle: 0, origin: [100, 300] } }]);
      return rendered;
    };

    it('lays it level, its middle in the middle of the view, and takes it off', async () => {
      const { surface } = await renderSurface();
      Object.defineProperty(surface, 'clientWidth', { configurable: true, value: 1000 });
      Object.defineProperty(surface, 'clientHeight', { configurable: true, value: 800 });

      surface.toggleInstrument('ruler');
      expect(placeOf(surface, 'ruler')).toEqual({ angle: 0, origin: [80, 350] });
      surface.toggleInstrument('ruler');

      expect(surface.instruments.get()).toEqual([]);
    });

    it('slides with one finger on its body, and draws nothing, the pen or the eraser chosen', async () => {
      const { canvas, changes, surface } = await withRuler();
      const finger = pointer(canvas);

      finger.down([500, 350]);
      finger.move([540, 370]);
      finger.up([540, 370]);
      surface.settings = { ...surface.settings, tool: 'eraser' };
      finger.down([540, 370]);
      finger.move([550, 370]);
      finger.up([550, 370]);

      expect(placeOf(surface, 'ruler')).toEqual({ angle: 0, origin: [150, 320] });
      expect(changes).toEqual([]);
    });

    it('turns about its 0 as its handle is dragged round, landing on 90°', async () => {
      const { canvas, surface } = await withRuler();
      const finger = pointer(canvas);

      // The handle's middle, 860 along from the 0 and 50 down; then as far, upright, a little past the vertical.
      finger.down([960, 350]);
      finger.move([100 - 60, 300 + 860]);
      finger.up([100 - 60, 300 + 860]);

      expect(placeOf(surface, 'ruler')).toEqual({ angle: 90, origin: [100, 300] });
      expect(surface.strokes()).toEqual([]);
    });

    it('rules a stroke started beside either long edge along it, against it, within its ends, as one step', async () => {
      const { canvas, changes, surface } = await withRuler();
      surface.settings = { ...surface.settings, width: 'thin' };
      const finger = pointer(canvas);

      finger.down([200, 280]);
      finger.move([600, 200], [2000, 290]);
      finger.up([2000, 290]);
      surface.settings = { ...surface.settings, tool: 'highlighter' };
      finger.down([200, 420]);
      finger.move([300, 450]);
      finger.up([300, 450]);

      const [above, below] = surface.strokes();
      expect(changes).toHaveLength(2);
      expect(above?.points.every(([, y]) => y === 300 - 1.5)).toBe(true);
      expect([above?.points[0]?.[0], above?.points.at(-1)?.[0]]).toEqual([200, 960]);
      // The highlighter, thin, is 12 wide: half of it off the edge.
      expect(below?.points.every(([, y]) => y === 400 + 6)).toBe(true);
    });

    it('leaves free a stroke started farther away, or beside a short end', async () => {
      const { canvas, surface } = await withRuler();
      const finger = pointer(canvas);

      finger.down([500, 270]);
      finger.move([510, 200]);
      finger.up([510, 200]);
      finger.down([70, 350]);
      finger.move([20, 330]);
      finger.up([20, 330]);

      expect(surface.strokes().map((stroke) => stroke.points)).toEqual([
        [
          [500, 270],
          [510, 200],
        ],
        [
          [70, 350],
          [20, 330],
        ],
      ]);
    });

    it('lets the eraser erase beside it, never ruled', async () => {
      const { canvas, surface } = await withRuler();
      const finger = pointer(canvas);
      finger.down([200, 290]);
      finger.up([200, 290]);
      surface.settings = { ...surface.settings, eraser: 'stroke', tool: 'eraser' };

      finger.down([200, 285]);
      finger.up([200, 285]);

      expect(surface.strokes()).toEqual([]);
    });

    it('moves the view with two fingers on it, as anywhere else', async () => {
      const { canvas, surface } = await withRuler();
      const first = pointer(canvas);
      const second = pointer(canvas, { id: 2, primary: false });

      first.down([300, 350]);
      second.down([400, 350]);
      second.move([500, 350]);
      second.up([500, 350]);
      first.up([300, 350]);

      expect(surface.zoom()).toBe(2);
      expect(placeOf(surface, 'ruler')).toEqual({ angle: 0, origin: [100, 300] });
    });
  });

  describe('with the compass on it', () => {
    const at = (degrees: number, reach: number): readonly [number, number] => [
      400 + reach * Math.cos((degrees * Math.PI) / 180),
      400 + reach * Math.sin((degrees * Math.PI) / 180),
    ];

    /** Its point at 400, 400, open to 5 cm, its pencil to the right; its grips behind the point and beyond the tip. */
    const withCompass = async (): Promise<RenderedSurface> => {
      const rendered = await renderSurface();
      rendered.surface.zoomable = true;
      rendered.surface.instruments.set([{ name: 'compass', place: { angle: 0, opening: 200, origin: [400, 400] } }]);
      return rendered;
    };

    const PENCIL_REACH = 240;

    /** One turn of the pencil's grip by a finger, 15° at a time, its distance from the point changing on the way. */
    const turn = (canvas: HTMLCanvasElement, degrees: number): void => {
      const finger = pointer(canvas);
      finger.down(at(0, PENCIL_REACH));
      const directions = Array.from(
        { length: Math.abs(degrees) / 15 },
        (_, index) => Math.sign(degrees) * 15 * (index + 1),
      );
      directions.forEach((direction, index) => {
        finger.move(at(direction, PENCIL_REACH + (index % 2 === 0 ? 60 : -90)));
      });
      finger.up(at(degrees, PENCIL_REACH));
    };

    it('lays it with its point in the middle of the view, open to 5 cm, its pencil to the right; and takes it off', async () => {
      const { surface } = await renderSurface();
      Object.defineProperty(surface, 'clientWidth', { configurable: true, value: 1000 });
      Object.defineProperty(surface, 'clientHeight', { configurable: true, value: 800 });

      surface.toggleInstrument('compass');
      expect(placeOf(surface, 'compass')).toEqual({ angle: 0, opening: 200, origin: [500, 400] });
      surface.toggleInstrument('compass');

      expect(surface.instruments.get()).toEqual([]);
    });

    it('slides by its first grip or by its arm, and draws nothing', async () => {
      const { canvas, changes, surface } = await withCompass();
      const finger = pointer(canvas);

      finger.down([360, 400]);
      finger.move([370, 420]);
      finger.up([370, 420]);
      expect(placeOf(surface, 'compass')).toEqual({ angle: 0, opening: 200, origin: [410, 420] });
      finger.down([500, 425]);
      finger.move([490, 405]);
      finger.up([490, 405]);

      expect(placeOf(surface, 'compass')).toEqual({ angle: 0, opening: 200, origin: [400, 400] });
      expect(changes).toEqual([]);
    });

    it('opens and turns by its last grip, its point unmoved, and draws nothing', async () => {
      const { canvas, changes, surface } = await withCompass();
      const finger = pointer(canvas);

      finger.down(at(0, 294));
      finger.move(at(90, 294 + 41));
      finger.up(at(90, 294 + 41));

      expect(placeOf(surface, 'compass')).toEqual({ angle: 90, opening: 240, origin: [400, 400] });
      expect(changes).toEqual([]);
    });

    it('draws an arc at its opening, whatever the finger’s distance, as one step, and stays where it was left', async () => {
      const { canvas, changes, surface } = await withCompass();
      surface.settings = { ...surface.settings, color: 'red', width: 'thick' };

      turn(canvas, 120);

      const [stroke] = surface.strokes();
      expect(changes).toHaveLength(1);
      expect(stroke).toMatchObject({ color: '#dc2626', size: 12, tool: 'pen' });
      expect(stroke?.points.every(([x, y]) => Math.abs(Math.hypot(x - 400, y - 400) - 200) < 0.01)).toBe(true);
      expect(stroke?.points[0]).toEqual([600, 400]);
      expect(stroke?.points.at(-1)?.[0]).toBeCloseTo(300);
      expect(placeOf(surface, 'compass')).toMatchObject({ angle: expect.closeTo(120), opening: 200 });
      surface.undo();
      expect(surface.strokes()).toEqual([]);
      expect(namesOn(surface)).toEqual(['compass']);
    });

    it('closes a circle on its first point', async () => {
      const { canvas, surface } = await withCompass();

      turn(canvas, -360);

      const [stroke] = surface.strokes();
      expect(stroke?.points.at(-1)).toEqual(stroke?.points[0]);
      expect(stroke?.points.length).toBeGreaterThan(300);
    });

    it('draws nothing, and adds no step, for a tap on its pencil', async () => {
      const { canvas, changes, surface } = await withCompass();

      turn(canvas, 0);

      expect(surface.strokes()).toEqual([]);
      expect(changes).toEqual([]);
    });

    it('draws with the highlighter at its width, and with the pen while the eraser is chosen, erasing nothing', async () => {
      const { canvas, surface } = await withCompass();
      surface.settings = { ...surface.settings, tool: 'highlighter' };
      turn(canvas, 360);
      const eraser = { ...surface.settings, tool: 'eraser' } as const;
      surface.settings = eraser;
      turn(canvas, 360);

      expect(surface.strokes().map(({ size, tool }) => ({ size, tool }))).toEqual([
        { size: 24, tool: 'highlighter' },
        { size: 6, tool: 'pen' },
      ]);
      expect(surface.settings).toBe(eraser);
    });

    it('leaves free a stroke inside its circle', async () => {
      const { canvas, surface } = await withCompass();
      const finger = pointer(canvas);

      finger.down([450, 480]);
      finger.move([470, 480]);
      finger.up([470, 480]);

      expect(surface.strokes().map((stroke) => stroke.points)).toEqual([
        [
          [450, 480],
          [470, 480],
        ],
      ]);
    });

    it('leaves no arc when a second finger comes to move the view, and stays as the first had turned it', async () => {
      const { canvas, changes, surface } = await withCompass();
      const first = pointer(canvas);
      const second = pointer(canvas, { id: 2, primary: false });

      first.down(at(0, PENCIL_REACH));
      first.move(at(45, PENCIL_REACH));
      second.down([100, 100]);
      second.move([50, 50]);
      second.up([50, 50]);
      first.up(at(45, PENCIL_REACH));

      expect(surface.strokes()).toEqual([]);
      expect(changes).toEqual([]);
      expect(surface.zoom()).not.toBe(1);
      expect(placeOf(surface, 'compass')).toMatchObject({ angle: expect.closeTo(45), origin: [400, 400] });
    });

    it('moves the view with two fingers on it', async () => {
      const { canvas, surface } = await withCompass();
      const first = pointer(canvas);
      const second = pointer(canvas, { id: 2, primary: false });

      first.down([450, 400]);
      second.down([550, 400]);
      second.move([650, 400]);
      second.up([650, 400]);
      first.up([450, 400]);

      expect(surface.zoom()).toBe(2);
      expect(placeOf(surface, 'compass')).toEqual({ angle: 0, opening: 200, origin: [400, 400] });
    });

    it('leaves no arc when it is taken off as it draws', async () => {
      const { canvas, changes, surface } = await withCompass();
      const finger = pointer(canvas);

      finger.down(at(0, PENCIL_REACH));
      finger.move(at(45, PENCIL_REACH));
      surface.toggleInstrument('compass');
      finger.move(at(90, PENCIL_REACH));
      finger.up(at(90, PENCIL_REACH));

      expect(changes).toEqual([]);
      expect(surface.instruments.get()).toEqual([]);
    });
  });

  describe('with several instruments on it', () => {
    it('lays one beside the others, and takes it off alone', async () => {
      const { surface } = await renderSurface();

      surface.toggleInstrument('setSquare');
      surface.toggleInstrument('ruler');
      surface.toggleInstrument('compass');
      expect(namesOn(surface)).toEqual(['setSquare', 'ruler', 'compass']);
      surface.toggleInstrument('ruler');

      expect(namesOn(surface)).toEqual(['setSquare', 'compass']);
    });

    it('takes the one on top where two overlap: the last laid, or the last taken', async () => {
      const { canvas, surface } = await renderSurface();
      const finger = pointer(canvas);
      const drag = (from: readonly [number, number]): void => {
        finger.down(from);
        finger.move([from[0] + 10, from[1]]);
        finger.up([from[0] + 10, from[1]]);
      };
      // The set square from 20 to 580 across, up from 300; the ruler over it, from 250 down.
      surface.instruments.set([
        { name: 'setSquare', place: { angle: 0, origin: [300, 300] } },
        { name: 'ruler', place: { angle: 0, origin: [100, 250] } },
      ]);

      drag([300, 280]);
      expect(placeOf(surface, 'ruler')).toEqual({ angle: 0, origin: [110, 250] });
      // The set square taken where it lies alone comes on top.
      drag([300, 150]);
      expect(namesOn(surface)).toEqual(['ruler', 'setSquare']);
      drag([300, 280]);

      expect(placeOf(surface, 'setSquare')).toEqual({ angle: 0, origin: [320, 300] });
      expect(placeOf(surface, 'ruler')).toEqual({ angle: 0, origin: [110, 250] });
    });

    it('rules along the nearest edge between two', async () => {
      const { canvas, surface } = await renderSurface();
      const finger = pointer(canvas);
      // The set square's long edge at y 300, the ruler's graduated one at y 330.
      surface.instruments.set([
        { name: 'ruler', place: { angle: 0, origin: [100, 330] } },
        { name: 'setSquare', place: { angle: 0, origin: [300, 300] } },
      ]);

      [310, 320].forEach((y) => {
        finger.down([200, y]);
        finger.move([300, y]);
        finger.up([300, y]);
      });

      expect(surface.strokes().map((stroke) => stroke.points[0]?.[1])).toEqual([303, 327]);
    });

    it('leaves the instruments where they are through undo, redo and clearing', async () => {
      const { canvas, surface } = await renderSurface();
      surface.toggleInstrument('ruler');
      surface.toggleInstrument('setSquare');
      surface.toggleInstrument('compass');
      const instruments = surface.instruments.get();
      pointer(canvas).down([10, 900]);
      pointer(canvas).up([10, 900]);

      surface.undo();
      surface.redo();
      surface.clear();

      expect(surface.instruments.get()).toBe(instruments);
    });
  });
  describe('with "Sélection"', () => {
    /** What the pane's header and the dock, or a page's buttons, leave free of the surface: jsdom lays out nothing. */
    const setRoom = (
      surface: WbInkSurface,
      {
        height,
        selector = '.selection-room',
        top,
        width,
      }: InkSize & { readonly selector?: string; readonly top: number },
    ): void => {
      Object.entries({ offsetHeight: height, offsetLeft: 0, offsetTop: top, offsetWidth: width }).forEach(
        ([name, value]) => {
          Object.defineProperty(part(surface, selector), name, { configurable: true, value });
        },
      );
    };

    /** Two lines drawn with the pen, 6 CSS pixels wide: one along y 100 from x 100 to 200, one along y 300. */
    const withTwoLines = async () => {
      const rendered = await renderSurface();
      const { canvas, surface } = rendered;
      Object.defineProperty(surface, 'clientWidth', { configurable: true, value: 800 });
      Object.defineProperty(surface, 'clientHeight', { configurable: true, value: 600 });
      setRoom(surface, { height: 600, top: 0, width: 800 });
      setRoom(surface, { height: 0, selector: '.selection-sides', top: 0, width: 800 });
      const finger = pointer(canvas);
      finger.down([100, 100]);
      finger.move([150, 100], [200, 100]);
      finger.up([200, 100]);
      finger.down([100, 300]);
      finger.move([150, 300], [200, 300]);
      finger.up([200, 300]);
      surface.settings = { ...DEFAULT_INK_SETTINGS, tool: 'select' };
      rendered.changes.length = 0;
      return { ...rendered, finger };
    };

    /** A loop round a box, from its top left corner, round, and up. */
    const loopRound = (finger: ReturnType<typeof pointer>, [left, top, right, bottom]: readonly number[]): void => {
      finger.down([left ?? 0, top ?? 0]);
      finger.move([right ?? 0, top ?? 0], [right ?? 0, bottom ?? 0], [left ?? 0, bottom ?? 0]);
      finger.up([left ?? 0, bottom ?? 0]);
    };

    const part = <T extends Element>(surface: WbInkSurface, selector: string): T => {
      const element = surface.shadowRoot?.querySelector<T>(selector);
      if (!element) {
        throw new Error(`The surface has no ${selector}.`);
      }
      return element;
    };

    /** Where an element of the selection is placed, in CSS pixels, as its inline style says. */
    const styledPlaceOf = (element: HTMLElement): readonly number[] =>
      [element.style.left, element.style.top, element.style.width, element.style.height]
        .filter((value) => value !== '')
        .map((value) => Number.parseFloat(value));

    const pointsOf = (surface: WbInkSurface): readonly (readonly InkPoint[])[] =>
      surface.strokes().map((stroke) => stroke.points);

    it('selects with a loop the strokes it takes, and leaves the ink and its history as they were', async () => {
      const { changes, finger, surface } = await withTwoLines();
      const history = surface.history();

      loopRound(finger, [80, 80, 220, 120]);

      expect(surface.selectedStrokes()).toEqual([surface.strokes()[0]]);
      expect(surface.history()).toBe(history);
      expect(changes).toEqual([]);
    });

    it('selects with a tap the stroke under the finger; a tap on no ink lets go of the selection', async () => {
      const { finger, surface } = await withTwoLines();

      finger.down([150, 310]);
      finger.move([155, 312]);
      finger.up([155, 312]);
      expect(surface.selectedStrokes()).toEqual([surface.strokes()[1]]);

      finger.down([500, 500]);
      finger.up([500, 500]);
      expect(surface.selectedStrokes()).toEqual([]);
    });

    it('measures a tap in CSS pixels at any zoom', async () => {
      const { finger, surface } = await withTwoLines();
      surface.zoomable = true;
      surface.zoomStep('in');
      surface.zoomStep('in');

      // At 200 %, around the middle of the pane, the first line shows at y 100 × 2 − 300 = −100: the second at 300.
      finger.down([0, 314]);
      finger.up([0, 314]);

      expect(surface.selectedStrokes()).toEqual([surface.strokes()[1]]);
    });

    it('lets go of a selection as soon as a finger lands outside its frame, and a loop round no ink selects nothing', async () => {
      const { finger, surface } = await withTwoLines();
      loopRound(finger, [80, 80, 220, 120]);

      finger.down([400, 400]);
      expect(surface.selectedStrokes()).toEqual([]);
      finger.move([500, 400], [500, 500], [400, 500]);
      finger.up([400, 500]);

      expect(surface.selectedStrokes()).toEqual([]);
    });

    it('frames the selection 8 CSS pixels round its strokes, its handle and bar named, the same size at any zoom', async () => {
      const { finger, surface } = await withTwoLines();
      surface.zoomable = true;
      const views: InkViewport[] = [];
      surface.events.register('view', (view) => views.push(view));
      // A third line, from 300 to 400 along y 250: on the pane at 50 %, 100 % and 200 % around its middle.
      surface.settings = DEFAULT_INK_SETTINGS;
      finger.down([300, 250]);
      finger.move([400, 250]);
      finger.up([400, 250]);
      surface.settings = { ...DEFAULT_INK_SETTINGS, tool: 'select' };
      finger.down([350, 250]);
      finger.up([350, 250]);
      const frame = part<HTMLElement>(surface, '.selection-frame');
      const handle = part<HTMLElement>(surface, '.selection-handle');
      const bar = part<HTMLElement>(surface, '[role="toolbar"]');
      expect(handle.getAttribute('aria-label')).toBe('Agrandir ou réduire');
      expect(handle.title).toBe('Agrandir ou réduire');
      expect(bar.getAttribute('aria-label')).toBe('Sélection');
      expect([...bar.querySelectorAll('.name')].map((name) => name.textContent)).toEqual(['Dupliquer', 'Supprimer']);

      const zooms: (() => void)[] = [
        () => undefined,
        () => {
          surface.zoomStep('out');
          surface.zoomStep('out');
        },
        () => {
          surface.resetView();
          surface.zoomStep('in');
          surface.zoomStep('in');
        },
      ];
      const places = zooms.map((zoom) => {
        zoom();
        const { left, scale, top } = views.at(-1) ?? { left: 0, scale: 1, top: 0 };
        // The line's box, its width included: 297, 247 to 403, 253 in the ink's units.
        const box = {
          bottom: 253 * scale + top,
          left: 297 * scale + left,
          right: 403 * scale + left,
          top: 247 * scale + top,
        };
        return {
          bar: styledPlaceOf(bar),
          expected: {
            bar: [(box.left + box.right) / 2, box.top - 8 - 12],
            frame: [box.left - 8, box.top - 8, box.right - box.left + 16, box.bottom - box.top + 16],
            handle: [box.right + 8, box.bottom + 8],
          },
          frame: styledPlaceOf(frame),
          handle: styledPlaceOf(handle),
          scale,
        };
      });

      expect(places.map(({ scale }) => scale)).toEqual([1, 0.5, 2]);
      places.forEach((place) => {
        expect(place.frame).toEqual(place.expected.frame);
        expect(place.handle).toEqual(place.expected.handle);
        expect(place.bar).toEqual(place.expected.bar);
      });
    });

    it('puts the bar under the frame where there is no room above it', async () => {
      const { finger, surface } = await withTwoLines();
      surface.settings = DEFAULT_INK_SETTINGS;
      finger.down([300, 10]);
      finger.move([400, 10]);
      finger.up([400, 10]);
      surface.settings = { ...DEFAULT_INK_SETTINGS, tool: 'select' };

      finger.down([350, 12]);
      finger.up([350, 12]);

      // The line's frame goes from y 7 − 8 to 13 + 8: the bar under it, clear of the handle.
      expect(styledPlaceOf(part(surface, '[role="toolbar"]'))).toEqual([350, 21 + 12 + 14]);
    });

    it('keeps the bar clear of the header and the dock: under the frame, or inside it where neither is free', async () => {
      const { finger, surface } = await withTwoLines();
      const bar = part<HTMLElement>(surface, '[role="toolbar"]');
      Object.defineProperty(bar, 'offsetHeight', { configurable: true, value: 60 });
      setRoom(surface, { height: 400, top: 80, width: 800 });

      // The first line's frame goes from y 89 to 111: above it, the bar would be under the header.
      loopRound(finger, [80, 80, 220, 120]);
      expect(styledPlaceOf(bar)).toEqual([150, 111 + 12 + 14]);

      // Both lines' frame goes from y 89 to 311, and the dock starts at y 380.
      setRoom(surface, { height: 300, top: 80, width: 800 });
      loopRound(finger, [60, 60, 240, 340]);
      expect(styledPlaceOf(bar)).toEqual([150, 89 + 12]);
    });

    it('stacks the bar’s buttons where they do not fit side by side, and places it again in another language', async () => {
      const { finger, surface } = await withTwoLines();
      const bar = part<HTMLElement>(surface, '[role="toolbar"]');
      // As a browser lays it out: 366 CSS pixels wide with its buttons side by side, 180 one under the other.
      const row = { width: 366 };
      Object.defineProperty(bar, 'offsetWidth', {
        configurable: true,
        get: () => {
          if (bar.classList.contains('narrow')) {
            return 130;
          }
          return bar.classList.contains('stacked') ? 180 : row.width;
        },
      });

      setRoom(surface, { height: 0, selector: '.selection-sides', top: 0, width: 288 });
      loopRound(finger, [80, 80, 220, 120]);
      expect(bar.classList.contains('stacked')).toBe(true);
      expect(bar.classList.contains('narrow')).toBe(false);
      expect(styledPlaceOf(bar)[0]).toBe(150 - 180 / 2);

      // A pane narrower than that: each button's icon over its name.
      setRoom(surface, { height: 600, top: 0, width: 142 });
      loopRound(finger, [80, 80, 220, 120]);
      expect(bar.classList.contains('narrow')).toBe(true);
      expect(styledPlaceOf(bar)[0]).toBe(142 - 130);
      setRoom(surface, { height: 600, top: 0, width: 800 });

      setRoom(surface, { height: 600, selector: '.selection-sides', top: 0, width: 420 });
      loopRound(finger, [80, 80, 220, 120]);
      expect(bar.classList.contains('stacked')).toBe(false);
      expect(styledPlaceOf(bar)[0]).toBe(0);

      row.width = 240;
      await i18n.setLocale('de');
      expect(styledPlaceOf(bar)[0]).toBe(150 - 240 / 2);
    });

    it('moves the selection with the finger dragged from inside its frame, as one step to undo and redo', async () => {
      const { changes, finger, surface } = await withTwoLines();
      loopRound(finger, [80, 80, 220, 120]);
      const bar = part<HTMLElement>(surface, '[role="toolbar"]');
      const [, second] = surface.strokes();

      finger.down([150, 100]);
      finger.move([250, 120]);
      expect(bar.hidden).toBe(true);
      finger.move([350, 140]);
      finger.up([350, 140]);

      expect(bar.hidden).toBe(false);
      expect(changes).toHaveLength(1);
      expect(pointsOf(surface)[0]).toEqual([
        [300, 140],
        [350, 140],
        [400, 140],
      ]);
      expect(surface.strokes()[1]).toBe(second);
      expect(surface.selectedStrokes()).toEqual([surface.strokes()[0]]);
      surface.undo();
      expect(pointsOf(surface)[0]?.[0]).toEqual([100, 100]);
      surface.redo();
      expect(pointsOf(surface)[0]?.[0]).toEqual([300, 140]);
    });

    it("moves by the finger's move in the ink's units: half as far zoomed in to 200 %", async () => {
      const { finger, surface } = await withTwoLines();
      surface.zoomable = true;
      surface.zoomStep('in');
      surface.zoomStep('in');
      // At 200 %, the second line shows from x 200 − 400 = −200 to 0 … its middle at x −100: the view slid left.
      finger.down([-100, 300]);
      finger.up([-100, 300]);
      expect(surface.selectedStrokes()).toEqual([surface.strokes()[1]]);

      finger.down([-100, 300]);
      finger.move([100, 300]);
      finger.up([100, 300]);

      expect(pointsOf(surface)[1]?.[0]).toEqual([200, 300]);
    });

    it('changes nothing for a tap inside the frame, and keeps the selection', async () => {
      const { changes, finger, surface } = await withTwoLines();
      loopRound(finger, [80, 80, 220, 120]);
      const selected = surface.selectedStrokes();

      finger.down([150, 100]);
      finger.up([150, 100]);

      expect(changes).toEqual([]);
      expect(surface.selectedStrokes()).toEqual(selected);
    });

    it('moves the frame past the first screen’s top and left, where the finger goes', async () => {
      const { finger, surface } = await withTwoLines();
      loopRound(finger, [80, 80, 220, 120]);

      finger.down([150, 100]);
      finger.move([-500, -500]);
      finger.up([-500, -500]);

      // The line from 100, 100, moved by the finger's 650 left and 600 up.
      expect(pointsOf(surface)[0]?.[0]).toEqual([-550, -500]);
    });

    it('resizes the selection by its handle about its frame’s top left corner, as one step to undo', async () => {
      const { changes, finger, surface } = await withTwoLines();
      loopRound(finger, [80, 80, 220, 120]);
      // The frame from 89, 89 to 211, 111: its handle at 211, 111.

      finger.down([211, 111]);
      finger.move([333, 133]);
      finger.up([333, 133]);

      expect(changes).toHaveLength(1);
      const [stroke] = surface.strokes();
      expect(stroke?.size).toBeCloseTo(12);
      expect(stroke?.points[0]?.[0]).toBeCloseTo(89 + 11 * 2);
      expect(stroke?.points.at(-1)?.[0]).toBeCloseTo(89 + 111 * 2);
      surface.undo();
      expect(surface.strokes()[0]?.size).toBe(6);
    });

    it('stops shrinking at a frame of 32 CSS pixels on its longer side', async () => {
      const { finger, surface } = await withTwoLines();
      loopRound(finger, [80, 80, 220, 120]);

      finger.down([211, 111]);
      finger.move([90, 90]);
      finger.up([90, 90]);

      const [stroke] = surface.strokes();
      // The line's box, 106 wide with its width, shrunk to 16: with the frame's margins, 32.
      expect((stroke?.size ?? 0) * (106 / 6)).toBeCloseTo(16);
    });

    it('takes the handle and the frame over the set square, and moves the set square elsewhere on it', async () => {
      const { finger, surface } = await withTwoLines();
      loopRound(finger, [80, 80, 220, 120]);
      // Level, its long edge's middle at 150, 140: its body covers the first line's frame.
      surface.instruments.set([{ name: 'setSquare', place: { angle: 0, origin: [150, 140] } }]);

      finger.down([150, 100]);
      finger.move([150, 150]);
      finger.up([150, 150]);
      expect(pointsOf(surface)[0]?.[0]).toEqual([100, 150]);
      expect(placeOf(surface, 'setSquare')).toEqual({ angle: 0, origin: [150, 140] });

      finger.down([150, 60]);
      finger.move([160, 60]);
      finger.up([160, 60]);
      expect(placeOf(surface, 'setSquare')).toEqual({ angle: 0, origin: [160, 140] });
    });

    it('draws a loop, never a ruled line, started beside the ruler', async () => {
      const { changes, finger, surface } = await withTwoLines();
      // Level, its top edge at 60: the loop starts 10 pixels over it.
      surface.instruments.set([{ name: 'ruler', place: { angle: 0, origin: [50, 60] } }]);

      finger.down([80, 50]);
      finger.move([220, 50], [220, 120], [80, 120]);
      finger.up([80, 120]);

      expect(surface.selectedStrokes()).toEqual([surface.strokes()[0]]);
      expect(changes).toEqual([]);
    });

    it('draws with the pen as the compass turns, one step, what is selected still selected', async () => {
      const { changes, finger, surface } = await withTwoLines();
      loopRound(finger, [80, 80, 220, 120]);
      const selected = surface.selectedStrokes();
      surface.instruments.set([{ name: 'compass', place: { angle: 0, opening: 80, origin: [400, 400] } }]);

      finger.down([520, 400]);
      finger.move([400, 520], [280, 400]);
      finger.up([280, 400]);

      expect(surface.strokes()).toHaveLength(3);
      expect(surface.strokes()[2]?.tool).toBe('pen');
      expect(changes).toHaveLength(1);
      expect(surface.selectedStrokes()).toEqual(selected);
      expect(surface.settings.tool).toBe('select');
    });

    describe('cancelled, by the system or a second finger', () => {
      it('selects nothing with a loop under way', async () => {
        const { finger, surface } = await withTwoLines();

        finger.down([80, 80]);
        finger.move([220, 80], [220, 120]);
        finger.cancel([220, 120]);

        expect(surface.selectedStrokes()).toEqual([]);
      });

      it('puts a move back where it was, the selection kept, and adds no step', async () => {
        const { changes, finger, surface } = await withTwoLines();
        loopRound(finger, [80, 80, 220, 120]);
        const before = surface.strokes();

        finger.down([150, 100]);
        finger.move([350, 140]);
        finger.cancel([350, 140]);

        expect(surface.strokes()).toBe(before);
        expect(surface.selectedStrokes()).toEqual([before[0]]);
        expect(part<HTMLElement>(surface, '[role="toolbar"]').hidden).toBe(false);
        expect(changes).toEqual([]);
      });

      it('puts a resize back as it was when a second finger comes', async () => {
        const { changes, finger, surface } = await withTwoLines();
        loopRound(finger, [80, 80, 220, 120]);
        const before = surface.strokes();
        const second = pointer(part(surface, '.live'), { id: 2, primary: false });

        finger.down([211, 111]);
        finger.move([333, 133]);
        second.down([500, 500]);
        second.up([500, 500]);
        finger.up([333, 133]);

        expect(surface.strokes()).toBe(before);
        expect(surface.selectedStrokes()).toEqual([before[0]]);
        expect(changes).toEqual([]);
      });
    });

    describe('its pointer lost to another app, with no finger lifted', () => {
      const losses: readonly (readonly [string, (finger: ReturnType<typeof pointer>, at: InkPoint) => void])[] = [
        ['the capture taken away', (finger, at) => finger.lose(at)],
        ['a move with no button pressed', (finger, at) => finger.hover(at)],
      ];

      it.each(losses)('selects nothing with a loop under way: %s', async (_way, lose) => {
        const { changes, finger, surface } = await withTwoLines();

        finger.down([80, 80]);
        finger.move([220, 80], [220, 120], [80, 120]);
        lose(finger, [80, 120]);

        expect(surface.selectedStrokes()).toEqual([]);
        expect(changes).toEqual([]);
      });

      it.each(losses)('puts a move back where it was, still selected, with no step: %s', async (_way, lose) => {
        const { changes, finger, surface } = await withTwoLines();
        loopRound(finger, [80, 80, 220, 120]);
        const before = surface.strokes();

        finger.down([150, 100]);
        finger.move([350, 140]);
        lose(finger, [350, 140]);

        expect(surface.strokes()).toBe(before);
        expect(surface.selectedStrokes()).toEqual([before[0]]);
        expect(part<HTMLElement>(surface, '[role="toolbar"]').hidden).toBe(false);
        expect(changes).toEqual([]);
      });

      it.each(losses)('puts a resize back as it was, still selected, with no step: %s', async (_way, lose) => {
        const { changes, finger, surface } = await withTwoLines();
        loopRound(finger, [80, 80, 220, 120]);
        const before = surface.strokes();

        finger.down([211, 111]);
        finger.move([333, 133]);
        lose(finger, [333, 133]);

        expect(surface.strokes()).toBe(before);
        expect(surface.selectedStrokes()).toEqual([before[0]]);
        expect(changes).toEqual([]);
      });
    });

    describe("the bar's buttons", () => {
      const press = (surface: WbInkSurface, selector: string): void => {
        part<JlButton>(surface, selector).events.emit('press');
      };

      it('"Dupliquer" adds a copy 32 CSS pixels lower and to the right, as one step, and selects the copy', async () => {
        const { changes, finger, surface } = await withTwoLines();
        loopRound(finger, [80, 80, 220, 120]);

        press(surface, '.copy');

        expect(changes).toHaveLength(1);
        expect(pointsOf(surface)).toHaveLength(3);
        expect(pointsOf(surface)[2]?.[0]).toEqual([132, 132]);
        expect(surface.selectedStrokes()).toEqual([surface.strokes()[2]]);
        surface.undo();
        expect(surface.strokes()).toHaveLength(2);
      });

      it('"Supprimer" removes the selected strokes as one step, and lets go of the selection', async () => {
        const { changes, finger, surface } = await withTwoLines();
        loopRound(finger, [80, 80, 220, 120]);
        const [, second] = surface.strokes();

        press(surface, '.remove');

        expect(changes).toHaveLength(1);
        expect(surface.strokes()).toEqual([second]);
        expect(surface.selectedStrokes()).toEqual([]);
        expect(part<HTMLElement>(surface, '.selection-frame').hidden).toBe(true);
        surface.undo();
        expect(surface.strokes()).toHaveLength(2);
      });
    });

    describe("the bar's colours", () => {
      const colorsOf = (surface: WbInkSurface): HTMLButtonElement[] => [
        ...part(surface, '.selection-bar .colors').querySelectorAll('button'),
      ];
      const tapColor = (surface: WbInkSurface, name: string): void => {
        const color = colorsOf(surface).find((button) => button.getAttribute('aria-label') === name);
        expect(color).toBeDefined();
        color?.click();
      };

      it("names the pen's six colours, in the language of the app", async () => {
        const { surface } = await withTwoLines();
        const names = (): (string | null)[] => colorsOf(surface).map((button) => button.getAttribute('aria-label'));

        expect(names()).toEqual(['Noir', 'Bleu', 'Rouge', 'Vert', 'Orange', 'Violet']);
        expect(part(surface, '.selection-bar .colors').getAttribute('aria-label')).toBe('Couleur');
        await i18n.setLocale('de');
        expect(names()).toEqual(['Schwarz', 'Blau', 'Rot', 'Grün', 'Orange', 'Violett']);
        await i18n.setLocale('fr');
      });

      it('recolours the selected strokes as one step, still selected, and adds none when they all have it', async () => {
        const { changes, finger, surface } = await withTwoLines();
        loopRound(finger, [80, 80, 220, 120]);

        tapColor(surface, 'Noir');
        expect(changes).toEqual([]);
        tapColor(surface, 'Rouge');

        expect(changes).toHaveLength(1);
        expect(surface.strokes().map((stroke) => stroke.color)).toEqual(['#dc2626', '#1f2328']);
        expect(surface.selectedStrokes()).toEqual([surface.strokes()[0]]);
        expect(surface.settings.color).toBe('black');
        surface.undo();
        expect(surface.strokes().map((stroke) => stroke.color)).toEqual(['#1f2328', '#1f2328']);
      });

      it("keeps a highlighter's stroke a highlighter's", async () => {
        const { canvas, surface } = await renderSurface();
        const finger = pointer(canvas);
        surface.settings = { ...surface.settings, tool: 'highlighter' };
        finger.down([100, 100]);
        finger.move([200, 100]);
        finger.up([200, 100]);
        surface.settings = { ...surface.settings, tool: 'select' };
        loopRound(finger, [80, 80, 220, 120]);

        tapColor(surface, 'Bleu');

        expect(surface.strokes()).toMatchObject([{ color: '#1d4ed8', tool: 'highlighter' }]);
      });
    });

    it('lets go of the selection when another tool is chosen, on undo, redo, clear, other ink, and a rescale', async () => {
      const { finger, surface } = await withTwoLines();
      const select = (): void => loopRound(finger, [80, 80, 220, 120]);
      const lettingGo: (() => void)[] = [
        () => {
          surface.settings = DEFAULT_INK_SETTINGS;
          surface.settings = { ...DEFAULT_INK_SETTINGS, tool: 'select' };
        },
        () => surface.undo(),
        () => surface.redo(),
        () => surface.clear(),
        () => {
          surface.undo();
          select();
          surface.load(surface.strokes());
        },
        () => surface.deselect(),
        () => surface.rescale(2),
      ];

      const kept = lettingGo.map((letGo) => {
        select();
        letGo();
        return surface.selectedStrokes().length;
      });

      expect(kept).toEqual([0, 0, 0, 0, 0, 0, 0]);
      expect(part<HTMLElement>(surface, '.selection-frame').hidden).toBe(true);
    });

    it('names its bar and its handle in German', async () => {
      const { finger, surface } = await withTwoLines();
      loopRound(finger, [80, 80, 220, 120]);

      await i18n.setLocale('de');

      expect(part(surface, '[role="toolbar"]').getAttribute('aria-label')).toBe('Auswahl');
      expect(part(surface, '.selection-handle').getAttribute('aria-label')).toBe('Vergrössern oder verkleinern');
      expect([...part(surface, '[role="toolbar"]').querySelectorAll('.name')].map((name) => name.textContent)).toEqual([
        'Duplizieren',
        'Löschen',
      ]);
    });
  });
});
