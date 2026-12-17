import { Jadis } from '@jadis/core';

import { DEFAULT_INK_SETTINGS } from './ink.constants';
import { fitContain, IDENTITY_VIEWPORT, toInk } from './ink-geometry';
import { extendGesture, finishGesture, startGesture, visibleStrokes } from './ink-gesture';
import { clear, createHistory, redo, scaleHistory, undo } from './ink-history';
import { paintLiveStroke, paintScene } from './ink-render';
import styles from './ink-surface.css?inline';

import type {
  InkBackground,
  InkGesture,
  InkHistory,
  InkPoint,
  InkSettings,
  InkSize,
  InkViewport,
  Stroke,
} from '../types/ink.types';

/**
 * The canvas ink is drawn on, with a finger or the board's pointer. Two canvases: the finished strokes, drawn again
 * only when they change, and the stroke under way on top, drawn again at each point.
 */
export class WbInkSurface extends Jadis {
  static readonly selector = 'wb-ink-surface';

  readonly events = this.useEvents<{ change: InkHistory }>();

  /** The tool, colour and width the next stroke takes: nothing shows them, so nothing draws when they change. */
  settings: InkSettings = DEFAULT_INK_SETTINGS;

  /** The size of the ink's own units: the shared screen's, fitted into the canvas. None: CSS pixels. */
  readonly content = this.useChange<InkSize | undefined>(undefined, () => this.resize());

  /** An image under the ink, such as the frozen frame of the shared screen. */
  readonly background = this.useChange<InkBackground | undefined>(undefined, () => this.paintFinished());

  private readonly _history = this.useChange<InkHistory>(createHistory(), (history) => {
    this.paintFinished();
    this.events.emit('change', history);
  });

  private _gesture: InkGesture | undefined = undefined;

  private _pointerId: number | undefined = undefined;

  private _origin: InkPoint = [0, 0];

  private _viewport: InkViewport = IDENTITY_VIEWPORT;

  private _pixelRatio = 1;

  private readonly _refs = this.useRefs((ref) => ({
    finished: ref<HTMLCanvasElement>('.finished'),
    live: ref<HTMLCanvasElement>('.live'),
  }));

  templateHtml(): Node {
    return (
      <>
        <canvas class="finished" />
        <canvas class="live" />
      </>
    );
  }

  templateCss(): string {
    return styles;
  }

  onConnect(): void {
    const live = this._refs.live;
    this.on(live, 'pointerdown', (event) => this.down(event));
    this.on(live, 'pointermove', (event) => this.move(event));
    this.on(live, 'pointerup', (event) => this.up(event));
    this.on(live, 'pointercancel', (event) => this.cancel(event));
    // The pointer went elsewhere without coming up here, such as to another app: the stroke ends where it was.
    this.on(live, 'lostpointercapture', (event) => this.up(event));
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

  /** Shows other ink, such as another board's, with nothing to undo yet. */
  load(strokes: readonly Stroke[]): void {
    this.endGesture();
    this._history.set(createHistory(strokes));
    this.paintLive();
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

  /** The canvases follow the element's size and the screen's pixel density, and the ink is drawn again. */
  private resize(): void {
    const box = { height: this.clientHeight, width: this.clientWidth };
    const content = this.content.get();
    this._viewport = content ? fitContain(content, box) : IDENTITY_VIEWPORT;
    this._pixelRatio = window.devicePixelRatio || 1;
    [this._refs.finished, this._refs.live].forEach((canvas) => {
      canvas.width = Math.round(box.width * this._pixelRatio);
      canvas.height = Math.round(box.height * this._pixelRatio);
    });
    this.paintFinished();
    this.paintLive();
  }

  /** One gesture at a time: a second finger, or another button than the main one, draws nothing. */
  private down(event: PointerEvent): void {
    if (this._gesture || !event.isPrimary || event.button !== 0) {
      return;
    }
    // A stroke selects no text and starts no drag on its way.
    event.preventDefault();
    const rect = this._refs.live.getBoundingClientRect();
    this._origin = [rect.left, rect.top];
    this._pointerId = event.pointerId;
    this._refs.live.setPointerCapture?.(event.pointerId);
    this._gesture = startGesture({
      point: this.toInk(event),
      scale: this._viewport.scale,
      settings: this.settings,
      strokes: this.strokes(),
    });
    this.paintGesture();
  }

  private move(event: PointerEvent): void {
    const gesture = this._gesture;
    if (!gesture || event.pointerId !== this._pointerId) {
      return;
    }
    // No button pressed any more: the finger came up where this surface could not see it.
    if (event.buttons === 0) {
      this.up(event);
      return;
    }
    const next = extendGesture(gesture, { points: this.pointsOf(event), strokes: this.strokes() });
    if (next === gesture) {
      return;
    }
    this._gesture = next;
    this.paintGesture();
  }

  private up(event: PointerEvent): void {
    const gesture = this._gesture;
    if (!gesture || event.pointerId !== this._pointerId) {
      return;
    }
    this.endGesture();
    this._history.set(finishGesture(gesture, this._history.get()));
    this.paintLive();
  }

  /** The system took the pointer back: the gesture leaves nothing. */
  private cancel(event: PointerEvent): void {
    if (!this._gesture || event.pointerId !== this._pointerId) {
      return;
    }
    this.endGesture();
    this.paintFinished();
    this.paintLive();
  }

  private endGesture(): void {
    this._gesture = undefined;
    this._pointerId = undefined;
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
    if (this._gesture?.kind === 'erase') {
      this.paintFinished();
      return;
    }
    this.paintLive();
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
    if (gesture?.kind !== 'draw') {
      paintScene(context, scene);
      return;
    }
    paintLiveStroke(context, { ...scene, live: gesture.stroke });
  }
}

WbInkSurface.register();
