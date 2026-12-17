import { Jadis } from '@jadis/core';
import { JlSplitView } from '@syware/jlib';

import { i18n } from '../i18n/i18n';
import { LAYOUT_RATIO } from '../services/layout/layout.constants';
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
  SPLIT_DRAGGING_ATTRIBUTE,
  SPLIT_KEY_DIRECTION,
  SPLIT_KEY_STEP,
  SPLIT_POSITION_ATTRIBUTE,
} from './shell.constants';
import styles from './shell.css?inline';
import { ratioLabel, stepRatio } from './split-ratio';

import type { LayoutState, PaneId } from '../types/layout.types';

/**
 * The frame of Whiteboard+: the panes, side by side in a split view, and the dock floating over their bottom. It
 * follows the layout service and keeps one `wb-pane` per pane: a swap only changes their slots, so the apps keep
 * their state, and the screen stays shared as long as a pane shows it. The divider is dragged from 15 % to 85 %,
 * saying the split as it goes; a double tap puts it back in the middle.
 */
export class WbShell extends Jadis {
  static readonly selector = 'wb-shell';

  private readonly _layout = this.useChange<LayoutState>(layout.current(), (state) => this.drawLayout(state), {
    immediate: true,
  });

  private readonly _panes = new Map<PaneId, WbPane>();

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
    this.on(split, 'pointerdown', () => this.drawDragRatio());
    this.on(split, 'pointermove', () => this.drawDragRatio());
    this.on(split, 'pointerup', () => this.drawDragRatio());
    this.on(split, 'pointercancel', () => this.drawDragRatio());
    // Captured before the split view's own keys, which move the divider by 2 % with no input to change it: the
    // arrows move it by 5 %.
    split.addEventListener('keydown', (event) => this.stepDivider(event), { capture: true, signal: this.killSignal });
  }

  /** Says once that the share stopped with its window, and offers it again: from the toast's tap, as browsers ask. */
  private offerShareAgain(): void {
    notifier.offer({
      actionLabel: i18n.t('apps.screen.shareAgain'),
      heading: i18n.t('apps.screen.stoppedNotice.heading'),
      onAction: () => void this._refs.dock.share(),
      text: i18n.t('apps.screen.stoppedNotice.text'),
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

  /** While the divider is dragged, the split it would give, beside it: "42 / 58". */
  private drawDragRatio(): void {
    const { ratio, shell, split } = this._refs;
    const isDragging = split.hasAttribute(SPLIT_DRAGGING_ATTRIBUTE);
    ratio.hidden = !isDragging;
    if (!isDragging) {
      return;
    }
    const position = split.position.get();
    shell.style.setProperty('--drag-position', `${position}%`);
    ratio.textContent = ratioLabel(position / PERCENT);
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

WbShell.register();
