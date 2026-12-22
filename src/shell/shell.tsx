import { Jadis } from '@jadis/core';
import { JlSplitView } from '@syware/jlib';

import { i18n } from '../i18n/i18n';
import { platformWords } from '../i18n/platform-words';
import { inkGuard } from '../services/ink-guard/ink-guard.service';
import { LAYOUT_RATIO } from '../services/layout/layout.constants';
import { closePane } from '../services/layout/layout.rules';
import { layout } from '../services/layout/layout.service';
import { notifier } from '../services/notifier/notifier.service';
import { screenShare } from '../services/screen-share/screen-share.service';
import { PERCENT } from '../shared.constants';
import { WbDock } from './dock';
import { WbPane } from './pane';
import { stopShareWithItsWindow } from './share-window';
import {
  PANE_HIDDEN_SLOT,
  PANE_SLOTS,
  SHELL_COVER_PROPERTY,
  SPLIT_DIVIDER_PART,
  SPLIT_DRAGGING_ATTRIBUTE,
  SPLIT_KEY_DIRECTION,
  SPLIT_KEY_STEP,
  SPLIT_POSITION_ATTRIBUTE,
  SPLIT_PULL_ATTRIBUTE,
  SPLIT_SIDE_DIRECTION,
} from './shell.constants';
import styles from './shell.css?inline';
import { dragLabelAt, pointerAlong, pullAt } from './split-pull';
import { ratioLabel, stepRatio } from './split-ratio';

import type { LayoutChange } from '../types/ink-guard.types';
import type { LayoutState, PaneId } from '../types/layout.types';
import type { SplitPull, SplitSide } from '../types/split-pull.types';

/**
 * The frame of Whiteboard+: the panes, side by side in a split view, and the dock floating over their bottom. It
 * follows the layout service and keeps one `wb-pane` per pane: a swap only changes their slots, so the apps keep
 * their state, and the screen stays shared as long as a pane shows it. The divider is dragged from 15 % to 85 %,
 * saying the split as it goes; a double tap puts it back in the middle. Pulled on towards an edge, it resists, then
 * snaps to it: let go there, the pane on that side closes.
 */
export class WbShell extends Jadis {
  static readonly selector = 'wb-shell';

  private readonly _layout = this.useChange<LayoutState>(layout.current(), (state) => this.drawLayout(state), {
    immediate: true,
  });

  /** The divider pulled past its limit by the finger dragging it, if it is. */
  private readonly _pull = this.useChange<SplitPull | undefined>(undefined, (pull) => this.drawPull(pull));

  private readonly _panes = new Map<PaneId, WbPane>();

  /**
   * The finger dragging the divider, from its pointerdown on it to its pointerup: another finger, drawing in a pane
   * meanwhile, neither pulls the divider nor closes a pane by lifting.
   */
  private _dragPointerId: number | undefined = undefined;

  private readonly _refs = this.useRefs((ref) => ({
    dock: ref(WbDock),
    ratio: ref<HTMLSpanElement>('.ratio'),
    shell: ref<HTMLDivElement>('.shell'),
    split: ref(JlSplitView),
  }));

  constructor() {
    super();
    this.useTranslation(i18n, () => this._refs.split.label.set(i18n.t('split.divider')));
  }

  templateHtml(): Node {
    const split: JlSplitView = (
      <JlSplitView
        class="panes"
        min={LAYOUT_RATIO.min * PERCENT}
        onChange={(position) => layout.setRatio(position / PERCENT)}
      />
    );
    // Where a double tap on the divider puts it back: the middle. Set once, before the layout places the divider.
    split.setAttribute(SPLIT_POSITION_ATTRIBUTE, String(LAYOUT_RATIO.default * PERCENT));
    return (
      <div class="shell">
        {split}
        <span class="ratio" aria-hidden="true" hidden />
        <WbDock class="dock" />
      </div>
    );
  }

  templateCss(): string {
    return styles;
  }

  onConnect(): void {
    this._layout.set(layout.current());
    this.onBus(layout.bus, 'change', (state) => this._layout.set(state));
    stopShareWithItsWindow({ layout, onStopped: () => this.offerShareAgain(), screenShare, signal: this.killSignal });
    const split = this._refs.split;
    // The split view's own drag runs first, at its divider: these read where it has put it. jl-split-view says
    // nothing while the divider moves, only once it stops: to go once it does (to be raised on jlib's issues).
    this.on(split, 'pointerdown', (event) => this.startDrag(event));
    this.on(split, 'pointermove', (event) => this.followDrag(event));
    this.on(split, 'pointerup', (event) => this.endDrag(event));
    this.on(split, 'pointercancel', (event) => this.cancelDrag(event));
    // The capture taken from the divider with no pointerup, as when the window loses the focus: the drag is over.
    this.on(split, 'lostpointercapture', (event) => this.cancelDrag(event));
    // Captured before the split view's own keys, which move the divider by 2 % with no input to change it: the
    // arrows move it by 5 %.
    split.addEventListener('keydown', (event) => this.stepDivider(event), { capture: true, signal: this.killSignal });
    this.watchDock();
  }

  /** How tall the dock is, on two rows in a narrow window: what an app floats over its content keeps clear of it. */
  private watchDock(): void {
    if (typeof ResizeObserver === 'undefined') {
      return;
    }
    const { dock, shell } = this._refs;
    const observer = new ResizeObserver(() =>
      shell.style.setProperty(SHELL_COVER_PROPERTY.dockHeight, `${dock.offsetHeight}px`),
    );
    observer.observe(dock);
    this.killSignal.addEventListener('abort', () => observer.disconnect());
  }

  /** Says once that the share stopped with its window, and offers it again: from the toast's tap, as browsers ask. */
  private offerShareAgain(): void {
    notifier.offer({
      actionLabel: i18n.t('apps.screen.shareAgain'),
      heading: i18n.t('apps.screen.stoppedNotice.heading'),
      onAction: () => void this._refs.dock.share(),
      text: i18n.t('apps.screen.stoppedNotice.text', platformWords()),
      tone: 'info',
    });
  }

  private drawLayout(state: LayoutState): void {
    this.removeClosedPanes(state);
    const isSplit = state.mode === 'split';
    state.panes.forEach((pane, index) => {
      const element = this._panes.get(pane.id) ?? this.createPane(pane.id);
      element.slot = PANE_SLOTS[index] ?? PANE_HIDDEN_SLOT;
      element.pane.set(pane);
      element.focused.set(pane.id === state.focusedPaneId);
      element.split.set(isSplit);
    });
    this.drawSplit(state);
  }

  private drawSplit(state: LayoutState): void {
    const split = this._refs.split;
    split.classList.toggle('single', state.mode === 'single');
    split.position.set(state.ratio * PERCENT);
  }

  /** A finger down on the divider, which the split view has taken: the one finger that drags it until it lifts. */
  private startDrag(event: PointerEvent): void {
    const isOnDivider = event.composedPath().some(isDivider);
    if (this._dragPointerId !== undefined || !isOnDivider || !this._refs.split.hasAttribute(SPLIT_DRAGGING_ATTRIBUTE)) {
      return;
    }
    this._dragPointerId = event.pointerId;
    this.drawDragRatio();
  }

  private isDragPointer(event: PointerEvent): boolean {
    return this._dragPointerId !== undefined && event.pointerId === this._dragPointerId;
  }

  /** The divider follows the finger dragging it; past its limit, it is pulled towards the edge. */
  private followDrag(event: PointerEvent): void {
    const split = this._refs.split;
    if (!(this.isDragPointer(event) && split.hasAttribute(SPLIT_DRAGGING_ATTRIBUTE))) {
      return;
    }
    const { left, width } = split.getBoundingClientRect();
    const pointer = pointerAlong({ clientX: event.clientX, left, width });
    this._pull.set((previous) => pullAt({ min: split.min.get(), pointer, previous }));
    this.drawDragRatio();
  }

  /** The divider let go by the finger dragging it: snapped to an edge, the pane on that side closes. */
  private endDrag(event: PointerEvent): void {
    if (!this.isDragPointer(event)) {
      return;
    }
    const pull = this._pull.get();
    this.stopDrag();
    if (!pull?.isSnapped) {
      return;
    }
    void this.closeSide(pull.side);
  }

  /** The finger dragging the divider taken away, with no pointerup: nothing closes. */
  private cancelDrag(event: PointerEvent): void {
    if (!this.isDragPointer(event)) {
      return;
    }
    this.stopDrag();
  }

  /** The divider back where the split view keeps it, between its limits, with no pull and no finger. */
  private stopDrag(): void {
    this._dragPointerId = undefined;
    this._pull.set(undefined);
    this.drawDragRatio();
  }

  /**
   * The pane on a side closes, the other takes the board. A pane with ink asks first. The divider was let go at its
   * limit: the next split starts in the middle again, not at 85 / 15.
   */
  private async closeSide(side: SplitSide): Promise<void> {
    const paneId = layout.current().panes[PANE_SLOTS.indexOf(side)]?.id;
    if (paneId === undefined) {
      return;
    }
    const change: LayoutChange = (state) => closePane(state, paneId);
    if (inkGuard.losesInk(change) && !(await inkGuard.askBefore(change))) {
      return;
    }
    layout.close(paneId);
    layout.setRatio(LAYOUT_RATIO.default);
  }

  /**
   * While the divider is dragged, the split it would give, beside it: "42 / 58". Snapped to an edge, over the pane
   * that closes once it is let go, it says so.
   */
  private drawDragRatio(): void {
    const { ratio, shell, split } = this._refs;
    const isDragging = split.hasAttribute(SPLIT_DRAGGING_ATTRIBUTE);
    ratio.hidden = !isDragging;
    if (!isDragging) {
      return;
    }
    const pull = this._pull.get();
    const position = dragLabelAt({ min: split.min.get(), position: split.position.get(), pull });
    shell.style.setProperty('--drag-position', `${position}%`);
    ratio.classList.toggle('closing', Boolean(pull?.isSnapped));
    ratio.textContent = pull?.isSnapped ? i18n.t('split.releaseToClose') : ratioLabel(split.position.get() / PERCENT);
  }

  /** The divider shown past its limit, towards the edge, and the pane it would close greyed once it snaps. */
  private drawPull(pull: SplitPull | undefined): void {
    const split = this._refs.split;
    split.toggleAttribute(SPLIT_PULL_ATTRIBUTE.snapped, Boolean(pull?.isSnapped));
    if (!pull) {
      split.removeAttribute(SPLIT_PULL_ATTRIBUTE.side);
      split.style.removeProperty('--wb-pull');
      return;
    }
    split.setAttribute(SPLIT_PULL_ATTRIBUTE.side, pull.side);
    const pixels = (pull.offset / PERCENT) * split.getBoundingClientRect().width * SPLIT_SIDE_DIRECTION[pull.side];
    split.style.setProperty('--wb-pull', `${pixels}px`);
  }

  /** The arrows move the divider by a step, from the focused divider only: an app's own keys are left alone. */
  private stepDivider(event: KeyboardEvent): void {
    const direction = SPLIT_KEY_DIRECTION[event.key];
    if (direction === undefined || event.target !== this._refs.split) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    layout.setRatio(stepRatio({ ratio: layout.current().ratio, step: direction * SPLIT_KEY_STEP }));
  }

  private createPane(paneId: PaneId): WbPane {
    const element = new WbPane();
    this._panes.set(paneId, element);
    this._refs.split.append(element);
    return element;
  }

  /** A pane gone from the layout goes from the page, and its app with it. */
  private removeClosedPanes(state: LayoutState): void {
    const ids = new Set(state.panes.map((pane) => pane.id));
    this._panes.forEach((element, id) => {
      if (ids.has(id)) {
        return;
      }
      element.remove();
      this._panes.delete(id);
    });
  }
}

/** The split view's divider, among the nodes an event went through: its part, as the shell's styles name it. */
const isDivider = (node: EventTarget): boolean =>
  node instanceof Element && node.getAttribute('part') === SPLIT_DIVIDER_PART;

WbShell.register();
