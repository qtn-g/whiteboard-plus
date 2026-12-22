import { Jadis } from '@jadis/core';
import { JlButton, JlIcon } from '@syware/jlib';

import { i18n } from '../i18n/i18n';
import { followGestures } from '../services/touch-gesture/touch-gesture.service';
import { nameButton } from '../shell/button-name';
import { BLANK_PAPER, DEFAULT_INK_SETTINGS, INK_COLORS, INK_ICON } from './ink.constants';
import { composeViewports, fitContain, fitWidth, IDENTITY_VIEWPORT, moveView, toInk, zoomStep } from './ink-geometry';
import {
  extendGesture,
  finishGesture,
  isErasing,
  isSelectionGesture,
  selectedAfter,
  showsChange,
  startGesture,
  startRuledGesture,
  startSelectionGesture,
  visibleStrokes,
} from './ink-gesture';
import { clear, commit, createHistory, redo, scaleHistory, undo } from './ink-history';
import { paintLiveStroke, paintLoop, paintPaper, paintScene } from './ink-render';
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
import { moveSetSquare, placeSetSquare, setSquareEdgeNear, setSquarePartAt, startSetSquareGesture } from './set-square';
import { paintSetSquare } from './set-square-render';

import type {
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
  ZoomDirection,
} from '../types/ink.types';
import type { SelectionEdit, SelectionPart } from '../types/ink-selection.types';
import type { SetSquare, SetSquareGesture } from '../types/set-square.types';
import type { ViewChange } from '../types/touch-gesture.types';

/**
 * The canvas ink is drawn on, with a finger or the board's pointer. Four canvases: the page's pattern under the ink,
 * drawn again only when the view moves; the finished strokes, drawn again only when they change; the set square over
 * them, when it shows; and the stroke under way on top, drawn again at each point. A finger that lands on the set
 * square slides or turns it and draws nothing; a pen or highlighter stroke started beside one of its edges is ruled
 * along it. A zoomable surface, as the whiteboard's is, also moves its view with two fingers, a wheel or a trackpad: the
 * strokes keep their own units, and one drawn zoomed in is finer, as the pen's width is a width on the screen.
 *
 * With "Sélection", a finger draws a loop round some ink, or taps a stroke, to select it: a dashed frame goes round
 * it, a handle at its corner, and a bar above it to copy or remove it. A finger in the frame moves it, on the handle
 * resizes it; a colour chosen in the dock recolours it. None of them is ink: the selection goes with another tool, a
 * step undone or redone, other ink, and is never kept.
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

  /** The set square lying over the ink, in the ink's own units, while it shows: never part of the strokes. */
  readonly setSquare = this.useChange<SetSquare | undefined>(undefined, () => this.paintGuide());

  /** An image under the ink, such as the frozen frame of the shared screen. */
  readonly background = this.useChange<InkBackground | undefined>(undefined, () => this.paintFinished());

  private readonly _history = this.useChange<InkHistory>(createHistory(), (history) => {
    this.paintFinished();
    this.events.emit('change', history);
  });

  private _gesture: InkGesture | undefined = undefined;

  /** The strokes selected with "Sélection", among the ink's, in its order. */
  private _selection: readonly Stroke[] = [];

  /** A finger sliding or turning the set square. */
  private _guideGesture: SetSquareGesture | undefined = undefined;

  private _origin: InkPoint = [0, 0];

  /** Where the ink's units land without the teacher's view: the content fitted into the canvas. */
  private _base: InkViewport = IDENTITY_VIEWPORT;

  /** The teacher's zoom and slide over the base. */
  private _view: InkViewport = IDENTITY_VIEWPORT;

  /** Where the ink's units land on the canvas: the base, seen through the view. */
  private _viewport: InkViewport = IDENTITY_VIEWPORT;

  private _pixelRatio = 1;

  /** What the live canvas shows of each gesture under way: its stroke, its loop, or the selection it moves. */
  private readonly _livePainters: Readonly<
    Record<InkGesture['kind'], (context: CanvasRenderingContext2D, scene: InkScene) => void>
  > = {
    draw: (context, scene) => this.paintGestureStroke(context, scene),
    erase: (context, scene) => paintScene(context, scene),
    loop: (context, scene) => this.paintGestureLoop(context, scene),
    move: (context, scene) => this.paintMovedSelection(context, scene),
    resize: (context, scene) => this.paintMovedSelection(context, scene),
    rub: (context, scene) => paintScene(context, scene),
    rule: (context, scene) => this.paintGestureStroke(context, scene),
  };

  private readonly _refs = this.useRefs((ref) => ({
    bar: ref<HTMLDivElement>('.selection-bar'),
    board: ref<HTMLDivElement>('.board'),
    copy: ref<JlButton>('.copy'),
    finished: ref<HTMLCanvasElement>('.finished'),
    frame: ref<HTMLDivElement>('.selection-frame'),
    guide: ref<HTMLCanvasElement>('.guide'),
    handle: ref<HTMLDivElement>('.selection-handle'),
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

  /** The tool, colour, width and eraser's way the next gesture takes. Another tool than "Sélection" lets go of it. */
  get settings(): InkSettings {
    return this._settings;
  }

  set settings(settings: InkSettings) {
    this._settings = settings;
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
          <canvas class="guide" />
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

  /** Shows other ink, such as another board's, with nothing to undo yet, from its top left corner at 100 %. */
  load(strokes: readonly Stroke[]): void {
    this.deselect();
    this.endGesture();
    this._history.set(createHistory(strokes));
    this.applyView(IDENTITY_VIEWPORT);
  }

  /**
   * A colour chosen in the dock: every selected stroke takes it, as one step to undo, a highlighter's still
   * see-through. Strokes that all have it already, or nothing selected, change nothing.
   */
  recolor(color: InkColor): void {
    this.applySelectionEdit((current) => recolorSelection(current, INK_COLORS[color]));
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

  /** Lays the set square on the ink, at 0°, in the middle of what shows of it; or takes it off. */
  toggleSetSquare(): void {
    if (this.setSquare.get()) {
      this._guideGesture = undefined;
      this.setSquare.set(undefined);
      return;
    }
    this.setSquare.set(placeSetSquare(toInk(this._viewport, [this.clientWidth / 2, this.clientHeight / 2])));
  }

  /** Back to the ink's own size, from its top left corner. */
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
    if (!this.zoomable || this._gesture || this._guideGesture) {
      return;
    }
    this.applyView(moveView(this._view, change));
  }

  private applyView(view: InkViewport): void {
    this._view = view;
    this.showViewport();
    this.paintPaper();
    this.paintFinished();
    this.paintGuide();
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
    this.showViewport();
    this._pixelRatio = window.devicePixelRatio || 1;
    [this._refs.paper, this._refs.finished, this._refs.guide, this._refs.live].forEach((canvas) => {
      canvas.width = Math.round(box.width * this._pixelRatio);
      canvas.height = Math.round(box.height * this._pixelRatio);
    });
    this.paintPaper();
    this.paintFinished();
    this.paintGuide();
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
   * resizes or moves it; on the set square, elsewhere, the finger moves the set square instead; beside one of its
   * edges, the stroke is ruled along it. A loop started elsewhere lets go of the selection at once.
   */
  private down(event: PointerEvent): void {
    if (this._gesture || this._guideGesture) {
      return;
    }
    const rect = this._refs.board.getBoundingClientRect();
    this._origin = [rect.left, rect.top];
    const point = this.toInk(event);
    const scale = this._viewport.scale;
    const selected = this.selectionPartAt(point);
    if (selected) {
      this.startSelectionGesture({ part: selected, point });
      return;
    }
    const square = this.setSquare.get();
    const touch = square ? { point, scale, square } : undefined;
    const part = touch ? setSquarePartAt(touch) : undefined;
    if (square && part) {
      this._guideGesture = startSetSquareGesture({ part, point, square });
      this.paintGuide();
      return;
    }
    this.deselect();
    const start = { point, scale, settings: this.settings, strokes: this.strokes() };
    const edge = touch ? setSquareEdgeNear(touch) : undefined;
    this._gesture = edge ? startRuledGesture(start, edge) : startGesture(start);
    this.paintGesture();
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

  /** Where a selection may go: within the page or the picture, or past the whiteboard's top and left edges never. */
  private limits(): InkBounds {
    return selectionLimits(this.content.get());
  }

  private move(event: PointerEvent): void {
    const guide = this._guideGesture;
    if (guide) {
      this.setSquare.set(moveSetSquare(guide, this.toInk(event)));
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
    if (this._guideGesture) {
      this.endGuideGesture();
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

  /** An edit of the selection from its bar or the dock, as one step to undo: none when it changes nothing. */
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
   * The system took the pointer back, or a second finger came to move the view: the stroke leaves nothing, a loop
   * selects nothing, a move or a resize puts the selection back where it was, and the set square stays where it was
   * moved to.
   */
  private cancel(): void {
    if (this._guideGesture) {
      this.endGuideGesture();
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
  }

  private endGuideGesture(): void {
    this._guideGesture = undefined;
    this.paintGuide();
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

  private paintGuide(): void {
    const context = this._refs.guide.getContext('2d');
    if (!context) {
      return;
    }
    const square = this.setSquare.get();
    paintSetSquare(
      context,
      square && {
        isTurning: this._guideGesture?.kind === 'turn',
        pixelRatio: this._pixelRatio,
        square,
        viewport: this._viewport,
      },
    );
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
    if (!gesture) {
      paintScene(context, scene);
      return;
    }
    this._livePainters[gesture.kind](context, scene);
  }

  private paintGestureStroke(context: CanvasRenderingContext2D, scene: InkScene): void {
    const gesture = this._gesture;
    if (!(gesture?.kind === 'draw' || gesture?.kind === 'rule')) {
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
   * its name.
   */
  private stackBar(): void {
    const { bar, room, sides } = this._refs;
    bar.classList.remove('stacked', 'narrow');
    bar.classList.toggle('stacked', bar.offsetWidth > Math.min(room.offsetWidth, sides.offsetWidth));
    bar.classList.toggle('narrow', bar.offsetWidth > room.offsetWidth);
  }

  private writeTexts(): void {
    const { bar, copy, handle, remove } = this._refs;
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
