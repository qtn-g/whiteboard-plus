import { Jadis } from '@jadis/core';
import { JlButton, JlIcon } from '@syware/jlib';

import { findAppOrLauncher } from '../apps/registry';
import { i18n } from '../i18n/i18n';
import { hasInkFrame, holdsInk, isInkTarget } from '../ink/ink-frame';
import { WbInkLayer } from '../ink/ink-layer';
import { boards } from '../services/boards/boards.service';
import { inkGuard } from '../services/ink-guard/ink-guard.service';
import { inkTargets } from '../services/ink-target/ink-target.service';
import { findOtherPane, openApp, unsplit } from '../services/layout/layout.rules';
import { layout } from '../services/layout/layout.service';
import { screenShare } from '../services/screen-share/screen-share.service';
import { LAUNCHER_APP_ID } from '../shared.constants';
import { nameButton, nameIconButton } from './button-name';
import styles from './pane.css?inline';
import { PANE_ICON_SIZE, SHELL_ICON } from './shell.constants';

import type { PaneHeading } from '../types/app.types';
import type { InkTarget } from '../types/ink-target.types';
import type { Pane } from '../types/layout.types';
import type { InkAttachment } from '../types/pane.types';

/** What a pane's header says before its app says anything. */
const NO_HEADING: PaneHeading = { action: undefined, isLive: false, status: '', subject: '' };

/**
 * One pane: the app it shows, ink over it on demand, and over its top a header: the app's name and what it shows,
 * the app's own action, "draw", and once split, "change app" and "close". The focused pane gives its ink to the dock.
 */
export class WbPane extends Jadis {
  static readonly selector = 'wb-pane';

  readonly pane = this.useChange<Pane | undefined>(undefined, (pane) => this.drawPane(pane));

  /** The pane the dock's actions apply to, whether there are one or two. */
  readonly focused = this.useChange(false, (focused) => this.drawFocused(focused), { immediate: true });

  /** Whether it shares the board with another pane: it may then be closed, and is outlined while focused. */
  readonly split = this.useChange(false, (split) => this.drawSplit(split), { immediate: true });

  /** Whether the ink layer shows over the app. It keeps its ink while hidden, until the pane shows another app. */
  private readonly _isDrawing = this.useChange(false, (isDrawing) => this.drawDrawing(isDrawing), { immediate: true });

  private readonly _heading = this.useChange<PaneHeading>(NO_HEADING, (heading) => this.drawHeading(heading), {
    immediate: true,
  });

  private _appElement: HTMLElement | undefined = undefined;

  private _layer: WbInkLayer | undefined = undefined;

  /** Aborts when the pane shows another app: what the last one says of itself is not heard any more. */
  private _mount: AbortController | undefined = undefined;

  /** The ink the dock drives from this pane, while it is focused. */
  private _attachment: InkAttachment | undefined = undefined;

  private readonly _refs = this.useRefs((ref) => ({
    app: ref<HTMLDivElement>('.app'),
    appAction: ref<JlButton>('.app-action'),
    appActionIcon: ref<JlIcon>('.app-action jl-icon'),
    appTitle: ref('.app-title'),
    changeApp: ref<JlButton>('.change-app'),
    close: ref<JlButton>('.close'),
    draw: ref<JlButton>('.draw'),
    icon: ref<JlIcon>('.identity jl-icon'),
    identity: ref<HTMLDivElement>('.identity'),
    live: ref<HTMLSpanElement>('.live-dot'),
    status: ref('.status'),
    subject: ref('.subject'),
  }));

  constructor() {
    super();
    this.useTranslation(i18n, () => this.writeTexts());
  }

  templateHtml(): Node {
    return (
      <div class="frame">
        <div class="app" />
        <div class="header">
          <div class="identity">
            <span class="tile">
              <JlIcon size={PANE_ICON_SIZE} />
            </span>
            <span class="live-dot" aria-hidden="true" />
            <span class="titles">
              <span class="app-title" />
              <span class="subject" />
            </span>
          </div>
          <div class="actions">
            <span class="status" />
            <JlButton class="app-action" onPress={() => this._heading.get().action?.run()}>
              <JlIcon size={PANE_ICON_SIZE} />
              <span class="name wide" />
            </JlButton>
            <JlButton class="draw" onPress={() => this._isDrawing.set(!this._isDrawing.get())}>
              <JlIcon name={SHELL_ICON.draw} size={PANE_ICON_SIZE} />
              <span class="name wide" />
            </JlButton>
            <JlButton class="change-app" onPress={() => void this.changeApp()}>
              <JlIcon name={SHELL_ICON.changeApp} size={PANE_ICON_SIZE} />
              <span class="name wide" />
            </JlButton>
            <JlButton class="close" onPress={() => void this.close()}>
              <JlIcon name={SHELL_ICON.close} size={PANE_ICON_SIZE} />
              <span class="name sr-only" />
            </JlButton>
          </div>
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
    this.drawInkTarget();
  }

  onDisconnect(): void {
    this.detachInk();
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
    this._refs.draw.hidden = !app.canAnnotate;
    this.drawSplit(this.split.get());
    this.writeTexts();
  }

  /** Creates the app only when the pane shows another one: the same app keeps its element and its state. */
  private mountApp(pane: Pane): void {
    const host = this._refs.app;
    if (host.dataset.appId === pane.appId) {
      return;
    }
    host.dataset.appId = pane.appId;
    this._mount?.abort();
    const mount = new AbortController();
    this._mount = mount;
    this._heading.set(NO_HEADING);
    this._appElement = findAppOrLauncher(pane.appId).create({
      boards,
      layout,
      paneId: pane.id,
      screenShare,
      showHeading: (heading) => {
        if (mount.signal.aborted) {
          return;
        }
        this._heading.set(heading);
      },
    });
    host.replaceChildren(this._appElement);
    // Another app: the ink drawn over the last one goes with it.
    this._layer = undefined;
    this._isDrawing.set(false);
    this.drawInkTarget();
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
    this.drawInkTarget();
  }

  private drawFocused(focused: boolean): void {
    this.toggleClass('focused', focused);
    this.drawInkTarget();
  }

  private drawSplit(split: boolean): void {
    const app = this.pane.get();
    this.toggleClass('split', split);
    this._refs.close.hidden = !split;
    // One pane: the dock's "Applications" changes its app.
    this._refs.changeApp.hidden = !split || app === undefined || app.appId === LAUNCHER_APP_ID;
  }

  private drawHeading(heading: PaneHeading): void {
    const { appAction, appActionIcon, identity, live, status, subject } = this._refs;
    subject.textContent = heading.subject;
    identity.classList.toggle('has-subject', heading.subject !== '');
    status.textContent = heading.status;
    live.hidden = !heading.isLive;
    identity.classList.toggle('live', heading.isLive);
    appAction.hidden = !heading.action;
    appActionIcon.name.set(heading.action?.icon ?? '');
    nameButton(appAction, heading.action?.label ?? '');
  }

  /**
   * The dock drives the ink of the focused pane: the layer while it draws over the app, else the app's own ink, such
   * as the whiteboard's. Nothing while another pane is focused.
   */
  private drawInkTarget(): void {
    const target = this.isConnected && this.focused.get() ? this.inkTarget() : undefined;
    if (target === this._attachment?.target) {
      return;
    }
    this.detachInk();
    if (!target) {
      return;
    }
    const controller = new AbortController();
    this._attachment = { controller, target };
    inkTargets.attach(target, controller.signal);
  }

  private inkTarget(): InkTarget | undefined {
    if (this._layer && this._isDrawing.get()) {
      return this._layer;
    }
    const app = this._appElement;
    return app && isInkTarget(app) ? app : undefined;
  }

  private detachInk(): void {
    this._attachment?.controller.abort();
    this._attachment = undefined;
  }

  private writeTexts(): void {
    const pane = this.pane.get();
    this._refs.appTitle.textContent = pane ? i18n.t(findAppOrLauncher(pane.appId).titleKey) : '';
    nameButton(this._refs.draw, i18n.t(this._isDrawing.get() ? 'pane.stopDrawing' : 'pane.draw'));
    this._refs.draw.hint.set(i18n.t('pane.drawHint'));
    nameButton(this._refs.changeApp, i18n.t('pane.changeApp'));
    this._refs.changeApp.hint.set(i18n.t('pane.changeAppHint'));
    nameIconButton(this._refs.close, i18n.t('pane.close'));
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
