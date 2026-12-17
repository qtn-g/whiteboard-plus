import { Jadis } from '@jadis/core';
import { JlButton, JlIcon, registerIcons } from '@syware/jlib';
import { LayoutGrid, X } from 'lucide';

import { findAppOrLauncher } from '../apps/registry';
import { i18n } from '../i18n/i18n';
import { findOtherPane } from '../services/layout/layout.rules';
import { layout } from '../services/layout/layout.service';
import { screenShare } from '../services/screen-share/screen-share.service';
import { LAUNCHER_APP_ID } from '../shared.constants';
import styles from './pane.css?inline';
import { PANE_TITLE_ICON_SIZE, SHELL_ICON } from './shell.constants';

import type { Pane } from '../types/layout.types';

registerIcons({ [SHELL_ICON.changeApp]: LayoutGrid, [SHELL_ICON.close]: X });

/** One pane: the app it shows, and under it a bar with the app's name, "change app" and "close". */
export class WbPane extends Jadis {
  static readonly selector = 'wb-pane';

  readonly pane = this.useChange<Pane | undefined>(undefined, (pane) => this.drawPane(pane));

  /** Marked as the pane the toolbar's actions apply to: only when there are two. */
  readonly focused = this.useChange(false, (focused) => this.toggleClass('focused', focused), { immediate: true });

  /** Whether "close" shows: only when another pane stays. */
  readonly closable = this.useChange(false, (closable) => this.drawClosable(closable), { immediate: true });

  private readonly _refs = this.useRefs((ref) => ({
    app: ref<HTMLDivElement>('.app'),
    changeApp: ref<JlButton>('.change-app'),
    close: ref<JlButton>('.close'),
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
  }

  private drawPane(pane: Pane | undefined): void {
    if (!pane) {
      return;
    }
    this.mountApp(pane);
    const app = findAppOrLauncher(pane.appId);
    this._refs.icon.name.set(app.icon);
    this._refs.changeApp.hidden = app.id === LAUNCHER_APP_ID;
    this.writeTexts();
  }

  /** Creates the app only when the pane shows another one: the same app keeps its element and its state. */
  private mountApp(pane: Pane): void {
    const host = this._refs.app;
    if (host.dataset.appId === pane.appId) {
      return;
    }
    host.dataset.appId = pane.appId;
    host.replaceChildren(findAppOrLauncher(pane.appId).create({ layout, paneId: pane.id, screenShare }));
  }

  private drawClosable(closable: boolean): void {
    this._refs.close.hidden = !closable;
  }

  private writeTexts(): void {
    const pane = this.pane.get();
    this._refs.title.textContent = pane ? i18n.t(findAppOrLauncher(pane.appId).titleKey) : '';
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

  private changeApp(): void {
    const pane = this.pane.get();
    if (!pane) {
      return;
    }
    layout.openApp(LAUNCHER_APP_ID, pane.id);
  }

  /** Closing a pane keeps the other one. */
  private close(): void {
    const pane = this.pane.get();
    const other = pane ? findOtherPane(layout.current(), pane.id) : undefined;
    if (!other) {
      return;
    }
    layout.unsplit(other.id);
  }
}

WbPane.register();
