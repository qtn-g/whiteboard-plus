import { Jadis } from '@jadis/core';
import { JlButton, JlIcon, registerIcons } from '@syware/jlib';
import { LayoutGrid, Pencil, X } from 'lucide';

import { findAppOrLauncher } from '../apps/registry';
import { i18n } from '../i18n/i18n';
import { hasInkFrame, holdsInk } from '../ink/ink-frame';
import { WbInkLayer } from '../ink/ink-layer';
import { boards } from '../services/boards/boards.service';
import { inkGuard } from '../services/ink-guard/ink-guard.service';
import { findOtherPane, openApp, unsplit } from '../services/layout/layout.rules';
import { layout } from '../services/layout/layout.service';
import { screenShare } from '../services/screen-share/screen-share.service';
import { LAUNCHER_APP_ID } from '../shared.constants';
import styles from './pane.css?inline';
import { PANE_TITLE_ICON_SIZE, SHELL_ICON } from './shell.constants';

import type { Pane } from '../types/layout.types';

registerIcons({ [SHELL_ICON.changeApp]: LayoutGrid, [SHELL_ICON.close]: X, [SHELL_ICON.draw]: Pencil });

/** One pane: the app it shows, ink over it on demand, and under it a bar: the app's name, "draw", "change app", "close". */
export class WbPane extends Jadis {
  static readonly selector = 'wb-pane';

  readonly pane = this.useChange<Pane | undefined>(undefined, (pane) => this.drawPane(pane));

  /** Marked as the pane the toolbar's actions apply to: only when there are two. */
  readonly focused = this.useChange(false, (focused) => this.toggleClass('focused', focused), { immediate: true });

  /** Whether "close" shows: only when another pane stays. */
  readonly closable = this.useChange(false, (closable) => this.drawClosable(closable), { immediate: true });

  /** Whether the ink layer shows over the app. It keeps its ink while hidden, until the pane shows another app. */
  private readonly _isDrawing = this.useChange(false, (isDrawing) => this.drawDrawing(isDrawing), { immediate: true });

  private _appElement: HTMLElement | undefined = undefined;

  private _layer: WbInkLayer | undefined = undefined;

  private readonly _refs = this.useRefs((ref) => ({
    app: ref<HTMLDivElement>('.app'),
    changeApp: ref<JlButton>('.change-app'),
    close: ref<JlButton>('.close'),
    draw: ref<JlButton>('.draw'),
    icon: ref(JlIcon),
    title: ref('.title'),
  }));

  constructor() {
    super();
    this.useTranslation(i18n, () => this.writeTexts());
  }

  templateHtml(): Node {
    return (
      <div class="frame">
        <div class="app" />
        <div class="bar">
          <JlIcon size={PANE_TITLE_ICON_SIZE} />
          <span class="title" />
          <span class="actions">
            <JlButton class="draw" icon={SHELL_ICON.draw} onPress={() => this._isDrawing.set(!this._isDrawing.get())} />
            <JlButton class="change-app" icon={SHELL_ICON.changeApp} onPress={() => this.changeApp()} />
            <JlButton class="close" icon={SHELL_ICON.close} onPress={() => this.close()} />
          </span>
        </div>
      </div>
    );
  }

  templateCss(): string {
    return styles;
  }

  onConnect(): void {
    // Capture: a tap anywhere in the pane focuses it, even one an app stops.
    this.addEventListener('pointerdown', () => this.focusPane(), { capture: true, signal: this.killSignal });
    inkGuard.track({ hasInk: () => this.hasInk(), paneId: () => this.pane.get()?.id }, this.killSignal);
  }

  /** Whether the pane holds ink: its app's own, or the layer drawn over it, even hidden. */
  private hasInk(): boolean {
    const app = this._appElement;
    return (this._layer?.hasInk() ?? false) || (app !== undefined && holdsInk(app) && app.hasInk());
  }

  private drawPane(pane: Pane | undefined): void {
    if (!pane) {
      return;
    }
    this.mountApp(pane);
    const app = findAppOrLauncher(pane.appId);
    this._refs.icon.name.set(app.icon);
    this._refs.changeApp.hidden = app.id === LAUNCHER_APP_ID;
    this._refs.draw.hidden = !app.canAnnotate;
    this.writeTexts();
  }

  /** Creates the app only when the pane shows another one: the same app keeps its element and its state. */
  private mountApp(pane: Pane): void {
    const host = this._refs.app;
    if (host.dataset.appId === pane.appId) {
      return;
    }
    host.dataset.appId = pane.appId;
    this._appElement = findAppOrLauncher(pane.appId).create({ boards, layout, paneId: pane.id, screenShare });
    host.replaceChildren(this._appElement);
    // Another app: the ink drawn over the last one goes with it.
    this._layer = undefined;
    this._isDrawing.set(false);
  }

  /** The ink layer is made the first time it shows, over the app, with its picture if it has one. */
  private drawDrawing(isDrawing: boolean): void {
    if (isDrawing && !this._layer) {
      const layer = new WbInkLayer();
      const app = this._appElement;
      layer.frameSource = app && hasInkFrame(app) ? app : undefined;
      this._refs.app.append(layer);
      this._layer = layer;
    }
    if (this._layer) {
      this._layer.hidden = !isDrawing;
    }
    this._refs.draw.variant.set(isDrawing ? 'primary' : 'secondary');
    this.writeTexts();
  }

  private drawClosable(closable: boolean): void {
    this._refs.close.hidden = !closable;
  }

  private writeTexts(): void {
    const pane = this.pane.get();
    this._refs.title.textContent = pane ? i18n.t(findAppOrLauncher(pane.appId).titleKey) : '';
    this._refs.draw.label.set(i18n.t(this._isDrawing.get() ? 'pane.stopDrawing' : 'pane.draw'));
    this._refs.draw.hint.set(i18n.t('pane.drawHint'));
    this._refs.changeApp.label.set(i18n.t('pane.changeApp'));
    this._refs.changeApp.hint.set(i18n.t('pane.changeAppHint'));
    this._refs.close.label.set(i18n.t('pane.close'));
  }

  private focusPane(): void {
    const pane = this.pane.get();
    if (!pane) {
      return;
    }
    layout.focus(pane.id);
  }

  /** The launcher in place of the app: its ink goes with it, so a pane with ink asks first. */
  private async changeApp(): Promise<void> {
    const pane = this.pane.get();
    if (!pane) {
      return;
    }
    const request = { appId: LAUNCHER_APP_ID, paneId: pane.id };
    if (inkGuard.losesInk((state) => openApp(state, request)) && !(await inkGuard.ask())) {
      return;
    }
    layout.openApp(request.appId, request.paneId);
  }

  /** Closing a pane keeps the other one; a pane with ink asks first. */
  private async close(): Promise<void> {
    const pane = this.pane.get();
    const other = pane ? findOtherPane(layout.current(), pane.id) : undefined;
    if (!other) {
      return;
    }
    if (inkGuard.losesInk((state) => unsplit(state, other.id)) && !(await inkGuard.ask())) {
      return;
    }
    layout.unsplit(other.id);
  }
}

WbPane.register();
