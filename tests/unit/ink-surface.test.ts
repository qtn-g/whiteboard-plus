import { Jadis } from '@jadis/core';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { WbInkSurface } from '../../src/ink/ink-surface';
import { pointer } from './support/pointer';

import type { InstrumentName } from '../../src/ink/instruments.constants';
import type { InkHistory } from '../../src/types/ink.types';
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

  afterEach(() => {
    document.body.replaceChildren();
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
    surface.settings = { color: 'red', eraser: 'part', tool: 'highlighter', width: 'thick' };

    pointer(canvas).down([5, 5]);
    pointer(canvas).up([5, 5]);

    expect(surface.strokes()[0]).toMatchObject({ color: '#dc2626', tool: 'highlighter' });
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

    it("zooms by the dock's steps, and goes back to its own size and top left corner", async () => {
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

    it('shows another board from its top left corner at its own size', async () => {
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
      surface.settings = { color: 'black', eraser: 'stroke', tool: 'eraser', width: 'medium' };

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
});
