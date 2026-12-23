import { Jadis } from '@jadis/core';
import { JlButton, JlIcon } from '@syware/jlib';

import { i18n } from '../i18n/i18n';
import { followGestures } from '../services/touch-gesture/touch-gesture.service';
import { nameButton } from '../shell/button-name';
import { BLANK_PAPER, DEFAULT_INK_SETTINGS, INK_COLOR_ORDER, INK_COLORS, INK_ICON } from './ink.constants';
import {
  boardUsed,
  composeViewports,
  fitContain,
  fitWidth,
  IDENTITY_VIEWPORT,
  limitBoardView,
  limitView,
  moveView,
  toInk,
  zoomStep,
} from './ink-geometry';
import {
  extendGesture,
  finishGesture,
  isErasing,
  isSelectionGesture,
  selectedAfter,
  showsChange,
  startArcGesture,
  startGesture,
  startRuledGesture,
  startSelectionGesture,
  visibleStrokes,
} from './ink-gesture';
import { clear, commit, createHistory, redo, scaleHistory, undo } from './ink-history';
import { paintLiveStroke, paintLoop, paintPaper, paintScene, updateScene } from './ink-render';
import {
  barPlace,
  copyOffset,
  copySelection,
  recolorSelection,
  removeSelection,
  selectionFrame,
  selectionLimits,
  selectionOnScreen,
  selectionPartAt,
  transformViewport,
} from './ink-selection';
import { INK_SELECTION } from './ink-selection.constants';
import styles from './ink-surface.css?inline';
import {
  holdInstrument,
  instrumentEdgeNear,
  moveInstrument,
  raiseInstrument,
  readInstrument,
  replaceInstrument,
  toggleInstrument,
} from './instruments';
import { paintInstruments } from './instruments-render';

import type {
  GestureStart,
  InkBackground,
  InkBounds,
  InkColor,
  InkGesture,
  InkHistory,
  InkPageMargin,
  InkPaper,
  InkPoint,
  InkScene,
  InkSettings,
  InkSize,
  InkViewport,
  Stroke,
  ViewSlide,
  ZoomDirection,
} from '../types/ink.types';
import type { SelectionEdit, SelectionPart } from '../types/ink-selection.types';
import type { Instrument, InstrumentHold } from '../types/instruments.types';
import type { ViewChange } from '../types/touch-gesture.types';
import type { InstrumentName } from './instruments.constants';

/**
 * The canvas ink is drawn on, with a finger or the board's pointer. Four canvases: the page's pattern under the ink,
 * drawn again only when the view moves; the finished strokes, drawn again only when they change; the instruments over
 * them, those that show; and the stroke under way on top, drawn again at each point. A finger that lands on an
 * instrument slides, turns or opens it and draws nothing, but on the compass's pencil, which draws an arc as it turns; a
 * pen or highlighter stroke started beside an instrument's edge is ruled along it. A zoomable surface, as the
 * whiteboard's is, also moves its view with two fingers, a wheel or a trackpad, and with one finger with "Déplacer",
 * some of the page always showing: the strokes keep their own units, and one drawn zoomed in is finer, as the pen's
 * width is a width on the screen.
 *
 * With "Sélection", a finger draws a loop round some ink, or taps a stroke, to select it: a dashed frame goes round
 * it, a handle at its corner, and a bar above it to copy, remove or recolour it. A finger in the frame moves it, on
 * the handle resizes it. None of them is ink: the selection goes with another tool, a step undone or redone, other
 * ink, and is never kept.
 */
export class WbInkSurface extends Jadis {
  static readonly selector = 'wb-ink-surface';

  readonly events = this.useEvents<{ change: InkHistory; view: InkViewport }>();

  private _settings: InkSettings = DEFAULT_INK_SETTINGS;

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
  readonly background = this.useChange<InkBackground | undefined>(undefined, () => {
    this._painted = undefined;
    this.paintFinished();
  });

  private readonly _history = this.useChange<InkHistory>(createHistory(), (history) => {
    this.paintFinished();
    this.events.emit('change', history);
  });

  private _gesture: InkGesture | undefined = undefined;

  /** The strokes selected with "Sélection", among the ink's, in its order. */
  private _selection: readonly Stroke[] = [];

  /** A finger sliding, turning or opening an instrument. */
  private _hold: InstrumentHold | undefined = undefined;

  /** A finger moving the page with "Déplacer". */
  private _slide: ViewSlide | undefined = undefined;

  private _origin: InkPoint = [0, 0];

  /** Where the ink's units land without the teacher's view: the content fitted into the canvas. */
  private _base: InkViewport = IDENTITY_VIEWPORT;

  /** The teacher's zoom and slide over the base. */
  private _view: InkViewport = IDENTITY_VIEWPORT;

  /** Where the ink's units land on the canvas: the base, seen through the view. */
  private _viewport: InkViewport = IDENTITY_VIEWPORT;

  private _pixelRatio = 1;

  /** What the finished canvas shows: none once it is emptied, or its background may have changed. */
  private _painted: InkScene | undefined = undefined;

  /** What the live canvas shows of each gesture under way: its stroke, its loop, or the selection it moves. */
  private readonly _livePainters: Readonly<
    Record<InkGesture['kind'], (context: CanvasRenderingContext2D, scene: InkScene) => void>
  > = {
    arc: (context, scene) => this.paintGestureStroke(context, scene),
    draw: (context, scene) => this.paintGestureStroke(context, scene),
    erase: (context, scene) => paintScene(context, scene),
    loop: (context, scene) => this.paintGestureLoop(context, scene),
    move: (context, scene) => this.paintMovedSelection(context, scene),
    resize: (context, scene) => this.paintMovedSelection(context, scene),
    rub: (context, scene) => paintScene(context, scene),
    rule: (context, scene) => this.paintGestureStroke(context, scene),
  };

  /** The bar's colours, which recolour the selection. */
  private readonly _colors = new Map<InkColor, HTMLButtonElement>();

  private readonly _refs = this.useRefs((ref) => ({
    bar: ref<HTMLDivElement>('.selection-bar'),
    board: ref<HTMLDivElement>('.board'),
    colors: ref<HTMLFieldSetElement>('.colors'),
    copy: ref<JlButton>('.copy'),
    finished: ref<HTMLCanvasElement>('.finished'),
    frame: ref<HTMLDivElement>('.selection-frame'),
    handle: ref<HTMLDivElement>('.selection-handle'),
    instruments: ref<HTMLCanvasElement>('.instruments'),
    live: ref<HTMLCanvasElement>('.live'),
    paper: ref<HTMLCanvasElement>('.paper'),
    remove: ref<JlButton>('.remove'),
    room: ref<HTMLDivElement>('.selection-room'),
    sides: ref<HTMLDivElement>('.selection-sides'),
  }));

  constructor() {
    super();
    this.useTranslation(i18n, () => this.writeTexts());
  }

  /**
   * The tool, colours, width and eraser's way the next gesture takes. Another tool than "Sélection" lets go of the
   * selection, and another than "Déplacer" of the page.
   */
  get settings(): InkSettings {
    return this._settings;
  }

  set settings(settings: InkSettings) {
    this._settings = settings;
    this._slide = settings.tool === 'move' ? this._slide : undefined;
    if (settings.tool === 'select') {
      return;
    }
    this.deselect();
  }

  templateHtml(): Node {
    return (
      <>
        {/* What a finger acts on: the canvases, and the selection's frame and handle over them. */}
        <div class="board">
          <canvas class="paper" />
          <canvas class="finished" />
          <canvas class="instruments" />
          <canvas class="live" />
          <div class="selection-frame" hidden={true} />
          <div class="selection-handle" role="img" hidden={true} />
        </div>
        {/* Never seen: where the bar may go, clear of the pane's header and of the dock; and between a page's buttons. */}
        <div class="selection-room" />
        <div class="selection-sides" />
        {/* Beside the board, not in it: a tap on its buttons draws nothing. */}
        <div class="selection-bar" role="toolbar" hidden={true}>
          <JlButton class="copy" variant="ghost" onPress={() => this.duplicateSelected()}>
            <JlIcon name={INK_ICON.copy} size={INK_SELECTION.iconSize} />
            <span class="name" />
          </JlButton>
          <JlButton class="remove" variant="ghost" onPress={() => this.removeSelected()}>
            <JlIcon name={INK_ICON.remove} size={INK_SELECTION.iconSize} />
            <span class="name" />
          </JlButton>
          <fieldset class="colors">{INK_COLOR_ORDER.map((color) => this.createColor(color))}</fieldset>
        </div>
      </>
    );
  }

  templateCss(): string {
    return styles;
  }

  onConnect(): void {
    followGestures(this._refs.board, {
      handlers: {
        strokeCancel: () => this.cancel(),
        strokeEnd: () => this.up(),
        strokeLost: () => this.lose(),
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
    // The header or the dock on more rows, or fewer: the bar keeps clear of them.
    const roomObserver = new ResizeObserver(() => this.drawSelection());
    [this._refs.room, this._refs.sides].forEach((room) => {
      roomObserver.observe(room);
    });
    this.killSignal.addEventListener('abort', () => {
      observer.disconnect();
      roomObserver.disconnect();
    });
  }

  strokes(): readonly Stroke[] {
    return this._history.get().strokes;
  }

  /** Whether a finger is on the ink: drawing, erasing, selecting, or moving an instrument or the page. */
  isDrawing(): boolean {
    return Boolean(this._gesture || this._hold || this._slide);
  }

  /** The strokes, with what undo and redo go back and forth to. */
  history(): InkHistory {
    return this._history.get();
  }

  /** The strokes selected with "Sélection": none when nothing is. */
  selectedStrokes(): readonly Stroke[] {
    return this._selection;
  }

  undo(): void {
    this.deselect();
    this._history.set(undo(this._history.get()));
  }

  redo(): void {
    this.deselect();
    this._history.set(redo(this._history.get()));
  }

  clear(): void {
    this.deselect();
    this._history.set(clear(this._history.get()));
  }

  /** Shows other ink, such as another board's, with nothing to undo yet, from its first screen at 100 %. */
  load(strokes: readonly Stroke[]): void {
    this.deselect();
    this.endGesture();
    this._history.set(createHistory(strokes));
    this.applyView(IDENTITY_VIEWPORT);
  }

  /** Lets go of the selection, and of a loop, a move or a resize under way: the ink stays where it was. */
  deselect(): void {
    if (this._selection.length === 0 && !this.isSelecting()) {
      return;
    }
    this._selection = [];
    this.dropSelectingGesture();
    this.drawSelection();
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

  /** Back to the ink's own size, at a worksheet's top left corner or a whiteboard's first screen. */
  resetView(): void {
    this.applyView(IDENTITY_VIEWPORT);
  }

  /** The ink's units change size, such as a shared screen captured at twice its pixels: the ink stays where it was. */
  rescale(factor: number): void {
    this.deselect();
    this.endGesture();
    this._history.set(scaleHistory(this._history.get(), factor));
    this.paintLive();
  }

  /** Whether a loop, a move or a resize is under way. */
  private isSelecting(): boolean {
    const gesture = this._gesture;
    return gesture !== undefined && (gesture.kind === 'loop' || isSelectionGesture(gesture));
  }

  /** Drops a loop, a move or a resize under way, the ink painted again without it; any other gesture goes on. */
  private dropSelectingGesture(): void {
    if (!this.isSelecting()) {
      return;
    }
    this.endGesture();
    this.paintFinished();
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
    if (!this.zoomable || this._gesture || this._hold || this._slide) {
      return;
    }
    this.applyView(this.keepInView(moveView(this._view, change)));
  }

  /**
   * A view that keeps something to see: a worksheet's page, or, on a whiteboard, which has no edge any way, its first
   * screen and its ink together.
   */
  private keepInView(view: InkViewport): InkViewport {
    const box = { height: this.clientHeight, width: this.clientWidth };
    const page = this.content.get();
    return page
      ? limitView(view, { base: this._base, box, page })
      : limitBoardView(view, { box, used: boardUsed(this.strokes(), box) });
  }

  private applyView(view: InkViewport): void {
    this._view = view;
    this.showViewport();
    this.paintPaper();
    this.paintFinished();
    this.paintInstruments();
    this.paintLive();
    this.drawSelection();
    this.events.emit('view', view);
  }

  private showViewport(): void {
    this._viewport = composeViewports(this._base, this._view);
  }

  /** The canvases follow the element's size and the screen's pixel density, and the ink is drawn again. */
  private resize(): void {
    const box = { height: this.clientHeight, width: this.clientWidth };
    this._base = this.fitContent(box);
    this._view = this.keepInView(this._view);
    this.showViewport();
    this._pixelRatio = window.devicePixelRatio || 1;
    [this._refs.paper, this._refs.finished, this._refs.instruments, this._refs.live].forEach((canvas) => {
      canvas.width = Math.round(box.width * this._pixelRatio);
      canvas.height = Math.round(box.height * this._pixelRatio);
    });
    // A canvas given a size, even its own, is emptied.
    this._painted = undefined;
    this.paintPaper();
    this.paintFinished();
    this.paintInstruments();
    this.paintLive();
    this.drawSelection();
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
   * One stroke at a time: the gestures say which pointer draws it. On a selection's handle or in its frame, the finger
   * resizes or moves it; on an instrument, elsewhere, it moves the instrument instead, or draws with it, and brings it
   * on top; beside an edge, the stroke is ruled along it. A loop started elsewhere lets go of the selection at once.
   */
  private down(event: PointerEvent): void {
    if (this._gesture || this._hold || this._slide) {
      return;
    }
    if (this._settings.tool === 'move') {
      this.startSlide(event);
      return;
    }
    const rect = this._refs.board.getBoundingClientRect();
    this._origin = [rect.left, rect.top];
    const point = this.toInk(event);
    const selected = this.selectionPartAt(point);
    if (selected) {
      this.startSelectionGesture({ part: selected, point });
      return;
    }
    const instruments = this.instruments.get();
    const touch = { point, scale: this._viewport.scale };
    const hold = holdInstrument(instruments, touch);
    const start = { ...touch, settings: this.settings, strokes: this.strokes() };
    if (hold) {
      this.takeHold(hold, start);
      this.instruments.set(raiseInstrument(instruments, hold.name));
      return;
    }
    this.deselect();
    const edge = instrumentEdgeNear(instruments, touch);
    this._gesture = edge ? startRuledGesture(start, edge) : startGesture(start);
    this.paintGesture();
  }

  /** "Déplacer": the finger takes the page, wherever it lands, an instrument on it included. It never touches the ink. */
  private startSlide(event: PointerEvent): void {
    if (!this.zoomable) {
      return;
    }
    this._slide = { from: [event.clientX, event.clientY], view: this._view };
  }

  /** The page goes as far as the finger went since it took it, stopped where it would leave the view. */
  private slideTo(event: PointerEvent, { from, view }: ViewSlide): void {
    const pan: InkPoint = [event.clientX - from[0], event.clientY - from[1]];
    this.applyView(this.keepInView(moveView(view, { center: from, pan, zoom: 1 })));
  }

  /** The finger moves the instrument it holds; on the compass's pencil, it draws an arc that turns it. */
  private takeHold(hold: InstrumentHold, start: GestureStart): void {
    if (hold.name === 'compass' && hold.gesture.kind === 'draw') {
      this._gesture = startArcGesture(start, hold.gesture.start);
      return;
    }
    this._hold = hold;
  }

  /** The part of the selection under a finger, if anything is selected. */
  private selectionPartAt(point: InkPoint): SelectionPart | undefined {
    const selection = this._selection;
    if (selection.length === 0) {
      return undefined;
    }
    const scale = this._viewport.scale;
    return selectionPartAt({ frame: selectionFrame({ scale, selection }), point, scale });
  }

  /** The selected strokes leave the finished ink, and follow the finger on the live canvas, the bar hidden meanwhile. */
  private startSelectionGesture({ part, point }: { readonly part: SelectionPart; readonly point: InkPoint }): void {
    this._gesture = startSelectionGesture({
      limits: this.limits(),
      part,
      point,
      scale: this._viewport.scale,
      selection: this._selection,
    });
    this.paintFinished();
    this.paintLive();
    this.drawSelection();
  }

  /** Where a selection may go: within the page or the picture, anywhere on the whiteboard. */
  private limits(): InkBounds {
    return selectionLimits(this.content.get());
  }

  private move(event: PointerEvent): void {
    const slide = this._slide;
    if (slide) {
      this.slideTo(event, slide);
      return;
    }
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
    this.turnCompass(next);
    this.paintGesture();
  }

  /** The compass's arm goes with the arc it draws. */
  private turnCompass(gesture: InkGesture): void {
    if (gesture.kind !== 'arc') {
      return;
    }
    const { compass } = gesture.sweep;
    this.instruments.set((instruments) => replaceInstrument(instruments, { name: 'compass', place: compass }));
  }

  private up(): void {
    this._slide = undefined;
    if (this._hold) {
      this.endHold();
      return;
    }
    const gesture = this._gesture;
    if (!gesture) {
      return;
    }
    this.endGesture();
    const before = this._history.get();
    const history = finishGesture(gesture, before);
    this._selection = selectedAfter(gesture, {
      before: before.strokes,
      history,
      scale: this._viewport.scale,
      selection: this._selection,
    });
    this.paintLive();
    this.commit(history);
    this.drawSelection();
  }

  /**
   * The pointer went to another app with no finger lifted, as with Cmd-Tab: a loop, a move or a resize is cancelled,
   * as the teacher never let go of it; what a pen, a highlighter or an eraser did so far stays.
   */
  private lose(): void {
    if (this.isSelecting()) {
      this.cancel();
      return;
    }
    this.up();
  }

  /**
   * The ink after a gesture: an eraser that touched nothing, a loop, or a selection let go where it was changed
   * nothing, and say no change; the strokes a move took from the finished ink go back to it.
   */
  private commit(history: InkHistory): void {
    if (history === this._history.get()) {
      this.paintFinished();
      return;
    }
    this._history.set(history);
  }

  /** An edit of the selection from its bar, as one step to undo: none when it changes nothing. */
  private applySelectionEdit(edit: (current: SelectionEdit) => SelectionEdit): void {
    const history = this._history.get();
    if (this._selection.length === 0 || this._gesture) {
      return;
    }
    const edited = edit({ selection: this._selection, strokes: history.strokes });
    if (edited.strokes === history.strokes) {
      return;
    }
    this._selection = edited.selection;
    this._history.set(commit(history, edited.strokes));
    this.drawSelection();
  }

  /** "Dupliquer": a copy lands 32 CSS pixels lower and to the right, within the edges, and is the selection. */
  private duplicateSelected(): void {
    const scale = this._viewport.scale;
    const frame = selectionFrame({ scale, selection: this._selection });
    const offset = copyOffset({ frame, limits: this.limits(), scale });
    this.applySelectionEdit((current) => copySelection(current, offset));
  }

  /** "Supprimer": the selected strokes go, and the selection with them. */
  private removeSelected(): void {
    this.applySelectionEdit(removeSelection);
  }

  /**
   * A colour of the bar: every selected stroke takes it, a highlighter's still see-through. The pen keeps its own.
   * Strokes that all have it already change nothing.
   */
  private recolorSelected(color: InkColor): void {
    this.applySelectionEdit((current) => recolorSelection(current, INK_COLORS[color]));
  }

  /**
   * The system took the pointer back, or a second finger came to move the view: the stroke leaves nothing, a loop
   * selects nothing, a move or a resize puts the selection back where it was, and the instrument stays where it was
   * moved to.
   */
  private cancel(): void {
    this._slide = undefined;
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
    this.drawSelection();
  }

  private endGesture(): void {
    this._gesture = undefined;
    this._slide = undefined;
  }

  /** The instrument about to go is held no more: the arc the compass was drawing goes with it. */
  private letGo(name: InstrumentName): void {
    const isDrawing = name === 'compass' && this._gesture?.kind === 'arc';
    if (this._hold?.name !== name && !isDrawing) {
      return;
    }
    this.cancel();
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
    const gesture = this._gesture;
    if (gesture && isErasing(gesture)) {
      this.paintFinished();
      return;
    }
    this.paintLive();
    if (!(gesture && isSelectionGesture(gesture))) {
      return;
    }
    this.drawSelection();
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
      reading: this._hold && readInstrument(instruments, { hold: this._hold, locale: i18n.locale }),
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
    const scene: InkScene = {
      background: this.background.get(),
      pixelRatio: this._pixelRatio,
      strokes: visibleStrokes(this._gesture, this.strokes()),
      viewport: this._viewport,
    };
    updateScene(context, { painted: this._painted, scene });
    this._painted = scene;
  }

  private paintLive(): void {
    const context = this._refs.live.getContext('2d');
    if (!context) {
      return;
    }
    const scene = { background: undefined, pixelRatio: this._pixelRatio, strokes: [], viewport: this._viewport };
    const gesture = this._gesture;
    if (!gesture) {
      paintScene(context, scene);
      return;
    }
    this._livePainters[gesture.kind](context, scene);
  }

  private paintGestureStroke(context: CanvasRenderingContext2D, scene: InkScene): void {
    const gesture = this._gesture;
    if (!(gesture?.kind === 'draw' || gesture?.kind === 'rule' || gesture?.kind === 'arc')) {
      return;
    }
    paintLiveStroke(context, { ...scene, live: gesture.stroke });
  }

  private paintGestureLoop(context: CanvasRenderingContext2D, { pixelRatio, viewport }: InkScene): void {
    if (this._gesture?.kind !== 'loop') {
      return;
    }
    paintLoop(context, { pixelRatio, points: this._gesture.points, viewport });
  }

  /** The selection where a move or a resize takes it, drawn as it is, seen through a viewport that moves it. */
  private paintMovedSelection(context: CanvasRenderingContext2D, scene: InkScene): void {
    const gesture = this._gesture;
    if (!(gesture && isSelectionGesture(gesture))) {
      return;
    }
    paintScene(context, {
      ...scene,
      strokes: gesture.selection,
      viewport: transformViewport(scene.viewport, gesture.transform),
    });
  }

  /**
   * The selection's frame, handle and bar, in CSS pixels over the view: they keep their size at any zoom. The frame
   * and the handle follow a move or a resize under way; the bar hides meanwhile.
   */
  private drawSelection(): void {
    const { bar, frame, handle } = this._refs;
    const selection = this._selection;
    const gesture = this._gesture;
    const moving = gesture && isSelectionGesture(gesture) ? gesture : undefined;
    frame.hidden = selection.length === 0;
    handle.hidden = selection.length === 0;
    bar.hidden = selection.length === 0 || moving !== undefined;
    if (selection.length === 0) {
      return;
    }
    const onScreen = selectionOnScreen({ selection, transform: moving?.transform, viewport: this._viewport });
    placeAt(frame, { height: onScreen.bottom - onScreen.top, width: onScreen.right - onScreen.left, ...onScreen });
    placeAt(handle, { left: onScreen.right, top: onScreen.bottom });
    if (moving) {
      return;
    }
    this.stackBar();
    placeAt(
      bar,
      barPlace({
        bar: { height: bar.offsetHeight, width: bar.offsetWidth },
        frame: onScreen,
        room: boxOf(this._refs.room),
        sides: boxOf(this._refs.sides),
      }),
    );
  }

  /**
   * The bar's buttons side by side, or one under the other in a pane too narrow for that: between a page's buttons
   * wherever the frame is, so the bar keeps its shape as the view moves. In one narrower still, each icon goes over
   * its name; and where that is too tall to go over or under the page's buttons, the icons stay alone.
   */
  private stackBar(): void {
    const { bar, room, sides } = this._refs;
    bar.classList.remove('stacked', 'narrow', 'compact');
    bar.classList.toggle('stacked', bar.offsetWidth > Math.min(room.offsetWidth, sides.offsetWidth));
    bar.classList.toggle('narrow', bar.offsetWidth > room.offsetWidth);
    const [whole, between] = [boxOf(room), boxOf(sides)];
    const tallest = Math.max(between.top - whole.top, whole.bottom - between.bottom);
    bar.classList.toggle('compact', bar.offsetWidth > sides.offsetWidth && bar.offsetHeight > tallest);
  }

  // A native button: jl-button has no swatch.
  private createColor(color: InkColor): HTMLButtonElement {
    const button: HTMLButtonElement = (
      <button class="color" type="button" onclick={() => this.recolorSelected(color)} />
    );
    button.style.setProperty('--color', INK_COLORS[color]);
    this._colors.set(color, button);
    return button;
  }

  private writeTexts(): void {
    const { bar, colors, copy, handle, remove } = this._refs;
    colors.setAttribute('aria-label', i18n.t('ink.colors.label'));
    this._colors.forEach((button, color) => {
      const name = i18n.t(`ink.colors.${color}`);
      button.setAttribute('aria-label', name);
      button.title = name;
    });
    bar.setAttribute('aria-label', i18n.t('ink.tools.select'));
    nameButton(copy, i18n.t('ink.selection.copy'));
    nameButton(remove, i18n.t('ink.selection.remove'));
    const resize = i18n.t('ink.selection.resize');
    handle.setAttribute('aria-label', resize);
    handle.title = resize;
    // Its names longer or shorter, the bar is centred again.
    this.drawSelection();
  }
}

/** An element's box, in CSS pixels from the surface's top left corner. */
const boxOf = ({ offsetHeight, offsetLeft, offsetTop, offsetWidth }: HTMLElement): InkBounds => ({
  bottom: offsetTop + offsetHeight,
  left: offsetLeft,
  right: offsetLeft + offsetWidth,
  top: offsetTop,
});

/** Places an element of the selection over the board, in CSS pixels from its top left corner. */
const placeAt = (
  element: HTMLElement,
  {
    height,
    left,
    top,
    width,
  }: { readonly left: number; readonly top: number; readonly width?: number; readonly height?: number },
): void => {
  element.style.left = `${left}px`;
  element.style.top = `${top}px`;
  if (width === undefined || height === undefined) {
    return;
  }
  element.style.width = `${width}px`;
  element.style.height = `${height}px`;
};

WbInkSurface.register();
