import { Jadis } from '@jadis/core';
import { JlSplitView } from '@syware/jlib';

import { LAYOUT_RATIO } from '../services/layout/layout.constants';
import { layout } from '../services/layout/layout.service';
import { PERCENT } from '../shared.constants';
import { WbPane } from './pane';
import { PANE_HIDDEN_SLOT, PANE_SLOTS, SPLIT_POSITION_ATTRIBUTE } from './shell.constants';
import styles from './shell.css?inline';
import { WbToolbar } from './toolbar';

import type { LayoutState, PaneId } from '../types/layout.types';

/**
 * The frame of Whiteboard+: the panes, side by side in a split view, over the toolbar. It follows the layout
 * service and keeps one `wb-pane` per pane: a swap only changes their slots, so the apps keep their state.
 */
export class WbShell extends Jadis {
  static readonly selector = 'wb-shell';

  private readonly _layout = this.useChange<LayoutState>(layout.current(), (state) => this.drawLayout(state), {
    immediate: true,
  });

  private readonly _panes = new Map<PaneId, WbPane>();

  private readonly _refs = this.useRefs((ref) => ({
    split: ref(JlSplitView),
  }));

  templateHtml(): Node {
    return (
      <div class="shell">
        <JlSplitView
          class="panes"
          min={LAYOUT_RATIO.min * PERCENT}
          onChange={(position) => layout.setRatio(position / PERCENT)}
        />
        <WbToolbar />
      </div>
    );
  }

  templateCss(): string {
    return styles;
  }

  onConnect(): void {
    this._layout.set(layout.current());
    this.onBus(layout.bus, 'change', (state) => this._layout.set(state));
  }

  private drawLayout(state: LayoutState): void {
    this.removeClosedPanes(state);
    const isSplit = state.mode === 'split';
    state.panes.forEach((pane, index) => {
      const element = this._panes.get(pane.id) ?? this.createPane(pane.id);
      element.slot = PANE_SLOTS[index] ?? PANE_HIDDEN_SLOT;
      element.pane.set(pane);
      element.focused.set(isSplit && pane.id === state.focusedPaneId);
      element.closable.set(isSplit);
    });
    this.drawSplit(state);
  }

  private drawSplit(state: LayoutState): void {
    const split = this._refs.split;
    const position = state.ratio * PERCENT;
    split.classList.toggle('single', state.mode === 'single');
    split.position.set(position);
    // A double tap on the divider puts it back where the attribute says: the ratio the layout has, not 50/50.
    split.setAttribute(SPLIT_POSITION_ATTRIBUTE, String(position));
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
