import { Jadis } from '@jadis/core';

import { followGestures } from '../services/touch-gesture/touch-gesture.service';
import { BLANK_PAPER, DEFAULT_INK_SETTINGS } from './ink.constants';
import { composeViewports, fitContain, fitWidth, IDENTITY_VIEWPORT, moveView, toInk, zoomStep } from './ink-geometry';
import {
  extendGesture,
  finishGesture,
  isErasing,
  showsChange,
  startGesture,
  startRuledGesture,
  visibleStrokes,
} from './ink-gesture';
import { clear, createHistory, redo, scaleHistory, undo } from './ink-history';
import { paintLiveStroke, paintPaper, paintScene } from './ink-render';
import styles from './ink-surface.css?inline';
import {
  holdInstrument,
  instrumentEdgeNear,
  moveInstrument,
  raiseInstrument,
  readInstrument,
  toggleInstrument,
} from './instruments';
import { paintInstruments } from './instruments-render';

import type {
  InkBackground,
  InkGesture,
  InkHistory,
  InkPageMargin,
  InkPaper,
  InkPoint,
  InkSettings,
  InkSize,
  InkViewport,
  Stroke,
  ZoomDirection,
} from '../types/ink.types';
import type { Instrument, InstrumentHold } from '../types/instruments.types';
import type { ViewChange } from '../types/touch-gesture.types';
import type { InstrumentName } from './instruments.constants';

/**
 * The canvas ink is drawn on, with a finger or the board's pointer. Four canvases: the page's pattern under the ink,
 * drawn again only when the view moves; the finished strokes, drawn again only when they change; the instruments over
 * them, those that show; and the stroke under way on top, drawn again at each point. A finger that lands on an
 * instrument slides or turns it and draws nothing; a pen or highlighter stroke started beside one of its edges is ruled
 * along it. A zoomable surface, as the whiteboard's is, also moves its view with two fingers, a wheel or a trackpad: the
 * strokes keep their own units, and one drawn zoomed in is finer, as the pen's width is a width on the screen.
 */
export class WbInkSurface extends Jadis {
  static readonly selector = 'wb-ink-surface';

  readonly events = this.useEvents<{ change: InkHistory; view: InkViewport }>();

  /** The tool, colour and width the next stroke takes: nothing shows them, so nothing draws when they change. */
  settings: InkSettings = DEFAULT_INK_SETTINGS;

  /** Whether the view zooms and slides: the whiteboard's does; the ink over the shared screen stays on its picture. */
  zoomable = false;

  /**
   * How the content fits the canvas: none, contained whole, as the shared screen is; margins, fitted to the canvas's
   * width within them, from the top, as a worksheet's page on its ground. Set before the content.
   */
  pageMargin: InkPageMargin | undefined = undefined;

  /** The size of the ink's own units: the shared screen's, a PDF's page, fitted into the canvas. None: CSS pixels. */
  readonly content = this.useChange<InkSize | undefined>(undefined, () => this.resize());

  /** What the page shows under the ink, such as the whiteboard's lines: it moves and zooms with the ink. */
  readonly paper = this.useChange<InkPaper>(BLANK_PAPER, () => this.paintPaper());

  /** The instruments lying over the ink, in its own units, the last one on top: never part of the strokes. */
  readonly instruments = this.useChange<readonly Instrument[]>([], () => this.paintInstruments());

  /** An image under the ink, such as the frozen frame of the shared screen. */
  readonly background = this.useChange<InkBackground | undefined>(undefined, () => this.paintFinished());

  private readonly _history = this.useChange<InkHistory>(createHistory(), (history) => {
    this.paintFinished();
    this.events.emit('change', history);
  });

  private _gesture: InkGesture | undefined = undefined;

  /** A finger sliding or turning an instrument. */
  private _hold: InstrumentHold | undefined = undefined;

  private _origin: InkPoint = [0, 0];

  /** Where the ink's units land without the teacher's view: the content fitted into the canvas. */
  private _base: InkViewport = IDENTITY_VIEWPORT;

  /** The teacher's zoom and slide over the base. */
  private _view: InkViewport = IDENTITY_VIEWPORT;

  /** Where the ink's units land on the canvas: the base, seen through the view. */
  private _viewport: InkViewport = IDENTITY_VIEWPORT;

  private _pixelRatio = 1;

  private readonly _refs = this.useRefs((ref) => ({
    finished: ref<HTMLCanvasElement>('.finished'),
    instruments: ref<HTMLCanvasElement>('.instruments'),
    live: ref<HTMLCanvasElement>('.live'),
    paper: ref<HTMLCanvasElement>('.paper'),
  }));

  templateHtml(): Node {
    return (
      <>
        <canvas class="paper" />
        <canvas class="finished" />
        <canvas class="instruments" />
        <canvas class="live" />
      </>
    );
  }

  templateCss(): string {
    return styles;
  }

  onConnect(): void {
    followGestures(this._refs.live, {
      handlers: {
        strokeCancel: () => this.cancel(),
        strokeEnd: () => this.up(),
        strokeMove: (event) => this.move(event),
        strokeStart: (event) => this.down(event),
        view: (change) => this.changeView(change),
      },
      signal: this.killSignal,
    });
    this.resize();
    this.watchPixelRatio();
    if (typeof ResizeObserver === 'undefined') {
      return;
    }
    const observer = new ResizeObserver(() => this.resize());
    observer.observe(this);
    this.killSignal.addEventListener('abort', () => observer.disconnect());
  }

  strokes(): readonly Stroke[] {
    return this._history.get().strokes;
  }

  /** The strokes, with what undo and redo go back and forth to. */
  history(): InkHistory {
    return this._history.get();
  }

  undo(): void {
    this._history.set(undo(this._history.get()));
  }

  redo(): void {
    this._history.set(redo(this._history.get()));
  }

  clear(): void {
    this._history.set(clear(this._history.get()));
  }

  /** Shows other ink, such as another board's, with nothing to undo yet, from its top left corner at 100 %. */
  load(strokes: readonly Stroke[]): void {
    this.endGesture();
    this._history.set(createHistory(strokes));
    this.applyView(IDENTITY_VIEWPORT);
  }

  /** How many CSS pixels one of the ink's units takes with the view at 100 %: the content fitted to the canvas. */
  fittedScale(): number {
    return this._base.scale;
  }

  /** How much the view is zoomed: 1 at the ink's own size. */
  zoom(): number {
    return this._view.scale;
  }

  /** One of the dock's zoom steps, in or out, around the middle of the canvas. */
  zoomStep(direction: ZoomDirection): void {
    const zoom = this._view.scale;
    this.changeView({
      center: [this.clientWidth / 2, this.clientHeight / 2],
      pan: [0, 0],
      zoom: zoomStep(zoom, direction) / zoom,
    });
  }

  /** Lays an instrument on the ink, level, in the middle of what shows of it; or takes it off. */
  toggleInstrument(name: InstrumentName): void {
    this.letGo(name);
    const center = toInk(this._viewport, [this.clientWidth / 2, this.clientHeight / 2]);
    this.instruments.set((instruments) => toggleInstrument(instruments, { center, name }));
  }

  /** Back to the ink's own size, from its top left corner. */
  resetView(): void {
    this.applyView(IDENTITY_VIEWPORT);
  }

  /** The ink's units change size, such as a shared screen captured at twice its pixels: the ink stays where it was. */
  rescale(factor: number): void {
    this.endGesture();
    this._history.set(scaleHistory(this._history.get(), factor));
    this.paintLive();
  }

  /**
   * The window moved to a screen of another pixel density, such as from the board to the MacBook: the element keeps
   * its size, so only this says the canvases must follow.
   */
  private watchPixelRatio(): void {
    if (typeof window.matchMedia !== 'function') {
      return;
    }
    window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`).addEventListener(
      'change',
      () => {
        this.resize();
        this.watchPixelRatio();
      },
      { once: true, signal: this.killSignal },
    );
  }

  /** A gesture moved the view: a zoomable surface follows it, but not while a stroke is under way. */
  private changeView(change: ViewChange): void {
    if (!this.zoomable || this._gesture || this._hold) {
      return;
    }
    this.applyView(moveView(this._view, change));
  }

  private applyView(view: InkViewport): void {
    this._view = view;
    this.showViewport();
    this.paintPaper();
    this.paintFinished();
    this.paintInstruments();
    this.paintLive();
    this.events.emit('view', view);
  }

  private showViewport(): void {
    this._viewport = composeViewports(this._base, this._view);
  }

  /** The canvases follow the element's size and the screen's pixel density, and the ink is drawn again. */
  private resize(): void {
    const box = { height: this.clientHeight, width: this.clientWidth };
    this._base = this.fitContent(box);
    this.showViewport();
    this._pixelRatio = window.devicePixelRatio || 1;
    [this._refs.paper, this._refs.finished, this._refs.instruments, this._refs.live].forEach((canvas) => {
      canvas.width = Math.round(box.width * this._pixelRatio);
      canvas.height = Math.round(box.height * this._pixelRatio);
    });
    this.paintPaper();
    this.paintFinished();
    this.paintInstruments();
    this.paintLive();
  }

  /** Where the content lands without the teacher's view: contained, or fitted to the width within its margins. */
  private fitContent(box: InkSize): InkViewport {
    const content = this.content.get();
    if (!content) {
      return IDENTITY_VIEWPORT;
    }
    const margin = this.pageMargin;
    return margin ? fitWidth(content, { box, margin }) : fitContain(content, box);
  }

  /**
   * One stroke at a time: the gestures say which pointer draws it. On an instrument, the finger moves it instead, and
   * brings it on top; beside an edge, the stroke is ruled along it.
   */
  private down(event: PointerEvent): void {
    if (this._gesture || this._hold) {
      return;
    }
    const rect = this._refs.live.getBoundingClientRect();
    this._origin = [rect.left, rect.top];
    const point = this.toInk(event);
    const instruments = this.instruments.get();
    const touch = { point, scale: this._viewport.scale };
    const hold = holdInstrument(instruments, touch);
    if (hold) {
      this._hold = hold;
      this.instruments.set(raiseInstrument(instruments, hold.name));
      return;
    }
    const start = { ...touch, settings: this.settings, strokes: this.strokes() };
    const edge = instrumentEdgeNear(instruments, touch);
    this._gesture = edge ? startRuledGesture(start, edge) : startGesture(start);
    this.paintGesture();
  }

  private move(event: PointerEvent): void {
    const hold = this._hold;
    if (hold) {
      this.instruments.set((instruments) => moveInstrument(instruments, { hold, point: this.toInk(event) }));
      return;
    }
    const gesture = this._gesture;
    if (!gesture) {
      return;
    }
    const next = extendGesture(gesture, { points: this.pointsOf(event), strokes: this.strokes() });
    this._gesture = next;
    if (!showsChange(gesture, next)) {
      return;
    }
    this.paintGesture();
  }

  private up(): void {
    if (this._hold) {
      this.endHold();
      return;
    }
    const gesture = this._gesture;
    if (!gesture) {
      return;
    }
    this.endGesture();
    this.paintLive();
    this.commit(finishGesture(gesture, this._history.get()));
  }

  /** The ink after a gesture: an eraser that touched nothing changed nothing, and says no change. */
  private commit(history: InkHistory): void {
    if (history === this._history.get()) {
      return;
    }
    this._history.set(history);
  }

  /**
   * The system took the pointer back, or a second finger came to move the view: the stroke leaves nothing, and the
   * instrument stays where it was moved to.
   */
  private cancel(): void {
    if (this._hold) {
      this.endHold();
      return;
    }
    if (!this._gesture) {
      return;
    }
    this.endGesture();
    this.paintFinished();
    this.paintLive();
  }

  private endGesture(): void {
    this._gesture = undefined;
  }

  /** The instrument about to go is held no more. */
  private letGo(name: InstrumentName): void {
    if (this._hold?.name !== name) {
      return;
    }
    this._hold = undefined;
  }

  private endHold(): void {
    this._hold = undefined;
    this.paintInstruments();
  }

  /** Every point the browser saw since the last event, where it says: a fast stroke stays smooth. */
  private pointsOf(event: PointerEvent): readonly InkPoint[] {
    const coalesced = typeof event.getCoalescedEvents === 'function' ? event.getCoalescedEvents() : [];
    return (coalesced.length > 0 ? coalesced : [event]).map((each) => this.toInk(each));
  }

  private toInk(event: PointerEvent): InkPoint {
    return toInk(this._viewport, [event.clientX - this._origin[0], event.clientY - this._origin[1]]);
  }

  private paintGesture(): void {
    if (this._gesture && isErasing(this._gesture)) {
      this.paintFinished();
      return;
    }
    this.paintLive();
  }

  private paintInstruments(): void {
    const context = this._refs.instruments.getContext('2d');
    if (!context) {
      return;
    }
    const instruments = this.instruments.get();
    paintInstruments(context, {
      instruments,
      pixelRatio: this._pixelRatio,
      reading: this._hold && readInstrument(instruments, this._hold),
      viewport: this._viewport,
    });
  }

  private paintPaper(): void {
    const context = this._refs.paper.getContext('2d');
    if (!context) {
      return;
    }
    paintPaper(context, {
      paper: this.paper.get(),
      pixelRatio: this._pixelRatio,
      size: { height: this.clientHeight, width: this.clientWidth },
      viewport: this._viewport,
    });
  }

  private paintFinished(): void {
    const context = this._refs.finished.getContext('2d');
    if (!context) {
      return;
    }
    paintScene(context, {
      background: this.background.get(),
      pixelRatio: this._pixelRatio,
      strokes: visibleStrokes(this._gesture, this.strokes()),
      viewport: this._viewport,
    });
  }

  private paintLive(): void {
    const context = this._refs.live.getContext('2d');
    if (!context) {
      return;
    }
    const scene = { background: undefined, pixelRatio: this._pixelRatio, strokes: [], viewport: this._viewport };
    const gesture = this._gesture;
    if (!gesture || isErasing(gesture)) {
      paintScene(context, scene);
      return;
    }
    paintLiveStroke(context, { ...scene, live: gesture.stroke });
  }
}

WbInkSurface.register();
