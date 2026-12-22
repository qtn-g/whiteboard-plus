import { Jadis } from '@jadis/core';
import { JlButton, JlIcon } from '@syware/jlib';

import { WbSettingsMenu } from '../apps/launcher/settings-menu';
import { findAppOrLauncher } from '../apps/registry';
import { i18n } from '../i18n/i18n';
import { asksInkLoss, holdsInk, isInkTarget } from '../ink/ink-frame';
import { BACKUP_NOTHING_SHOWN } from '../services/backup/backup.constants';
import { boards } from '../services/boards/boards.service';
import { covers } from '../services/cover/cover.service';
import { inkGuard } from '../services/ink-guard/ink-guard.service';
import { inkTargets } from '../services/ink-target/ink-target.service';
import { closePane, openApp } from '../services/layout/layout.rules';
import { layout } from '../services/layout/layout.service';
import { screenShare } from '../services/screen-share/screen-share.service';
import { worksheets } from '../services/worksheets/worksheets.service';
import { LAUNCHER_APP_ID } from '../shared.constants';
import { nameButton, nameIconButton } from './button-name';
import styles from './pane.css?inline';
import { WbPaneCover } from './pane-cover';
import { isCoverHost } from './pane-cover.rules';
import { PANE_ICON_SIZE, SHELL_COVER_PROPERTY, SHELL_ICON } from './shell.constants';

import type { PaneHeading } from '../types/app.types';
import type { ShownWork } from '../types/backup.types';
import type { LayoutChange } from '../types/ink-guard.types';
import type { InkTarget } from '../types/ink-target.types';
import type { Pane } from '../types/layout.types';
import type { Question } from '../types/notifier.types';
import type { InkAttachment } from '../types/pane.types';

/** What a pane's header says before its app says anything. */
const NO_HEADING: PaneHeading = { action: undefined, drawsOwnBar: false, status: '', subject: '' };

/**
 * One pane: the app it shows, and over its top a header: "Accueil", the way back to the apps, beside the app's name and
 * what it shows; the app's own action; and once split, "close". On the apps, which name themselves, the header holds
 * the settings' cog. An app that draws its own bar, as the shared screen's window does, has no header. The pane focused last that has ink gives it to the dock. The dock's "Rideau" lays a cover over
 * its content, under its header, until it is tapped again or the pane shows another app.
 */
export class WbPane extends Jadis {
  static readonly selector = 'wb-pane';

  readonly pane = this.useChange<Pane | undefined>(undefined, (pane) => this.drawPane(pane));

  /** The pane the dock's actions apply to, whether there are one or two. */
  readonly focused = this.useChange(false, (focused) => this.drawFocused(focused), { immediate: true });

  /** Whether it shares the board with another pane: it may then be closed, and is outlined while focused. */
  readonly split = this.useChange(false, (split) => this.drawSplit(split), { immediate: true });

  private readonly _heading = this.useChange<PaneHeading>(NO_HEADING, (heading) => this.drawHeading(heading), {
    immediate: true,
  });

  private _appElement: HTMLElement | undefined = undefined;

  /** The ink the app offers, while it has some to offer. */
  private _offeredInk: InkTarget | undefined = undefined;

  /** Aborts when the pane shows another app: what the last one says of itself is not heard any more. */
  private _mount: AbortController | undefined = undefined;

  /** The ink the dock drives from this pane, while it is focused. */
  private _attachment: InkAttachment | undefined = undefined;

  private readonly _refs = this.useRefs((ref) => ({
    app: ref<HTMLDivElement>('.app'),
    appAction: ref<JlButton>('.app-action'),
    appActionIcon: ref<JlIcon>('.app-action jl-icon'),
    appTitle: ref('.app-title'),
    close: ref<JlButton>('.close'),
    cover: ref(WbPaneCover),
    header: ref<HTMLDivElement>('.header'),
    home: ref<JlButton>('.home'),
    identity: ref<HTMLDivElement>('.identity'),
    settings: ref(WbSettingsMenu),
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
        <WbPaneCover hidden={true} />
        <div class="header">
          <div class="identity">
            <JlButton class="home" onPress={() => void this.goHome()}>
              <JlIcon name={SHELL_ICON.home} size={PANE_ICON_SIZE} />
              <span class="name wide" />
            </JlButton>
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
            {this.createSettingsMenu()}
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

  private createSettingsMenu(): WbSettingsMenu {
    const menu: WbSettingsMenu = <WbSettingsMenu hidden={true} />;
    menu.shownElsewhere = () => this.shownElsewhere();
    return menu;
  }

  /** What the other pane shows now: a restore leaves it alone, as that pane would write its own ink back over it. */
  private shownElsewhere(): ShownWork {
    const pane = this.pane.get();
    return pane
      ? { boards: boards.takenFrom(pane.id), worksheets: worksheets.takenFrom(pane.id) }
      : BACKUP_NOTHING_SHOWN;
  }

  onConnect(): void {
    // Capture: a tap anywhere in the pane focuses it, even one an app stops.
    this.addEventListener('pointerdown', () => this.focusPane(), { capture: true, signal: this.killSignal });
    inkGuard.track(
      { hasInk: () => this.hasInk(), lossQuestion: () => this.lossQuestion(), paneId: () => this.pane.get()?.id },
      this.killSignal,
    );
    this.drawInkTarget();
    this.watchHeader();
    this.onBus(covers.bus, 'change', () => this.drawCover());
    this.drawCover();
  }

  onDisconnect(): void {
    this.detachInk();
    const pane = this.pane.get();
    if (!pane) {
      return;
    }
    covers.uncover(pane.id);
  }

  /** How far down the header goes, on more rows in a narrow pane: what an app floats over its content keeps clear of it. */
  private watchHeader(): void {
    if (typeof ResizeObserver === 'undefined') {
      return;
    }
    const { app, header } = this._refs;
    const observer = new ResizeObserver(() =>
      app.style.setProperty(SHELL_COVER_PROPERTY.headerBottom, `${this.headerBottom()}px`),
    );
    observer.observe(header);
    this.killSignal.addEventListener('abort', () => observer.disconnect());
  }

  /** Whether the pane holds ink: its app's, even out of the dock's reach. */
  private hasInk(): boolean {
    const app = this._appElement;
    return app !== undefined && holdsInk(app) && app.hasInk();
  }

  /** What to ask before the pane's ink is lost, in its app's words where it has its own. */
  private lossQuestion(): Question | undefined {
    const app = this._appElement;
    return app && asksInkLoss(app) ? app.inkLossQuestion() : undefined;
  }

  private drawPane(pane: Pane | undefined): void {
    if (!pane) {
      return;
    }
    this.mountApp(pane);
    // The launcher is the apps already, under their own heading: it has no way back to them, but the settings.
    const isLauncher = pane.appId === LAUNCHER_APP_ID;
    this._refs.identity.hidden = isLauncher;
    this._refs.settings.hidden = !isLauncher;
    this.writeTexts();
  }

  /** Creates the app only when the pane shows another one: the same app keeps its element and its state. */
  private mountApp(pane: Pane): void {
    const host = this._refs.app;
    if (host.dataset.appId === pane.appId) {
      return;
    }
    host.dataset.appId = pane.appId;
    // The cover was laid over the app that goes: the next one shows as it opens.
    covers.uncover(pane.id);
    this._mount?.abort();
    const mount = new AbortController();
    this._mount = mount;
    this._heading.set(NO_HEADING);
    this._offeredInk = undefined;
    this._appElement = findAppOrLauncher(pane.appId).create({
      boards,
      layout,
      offerInk: (target) => {
        if (mount.signal.aborted) {
          return;
        }
        this._offeredInk = target;
        this.drawInkTarget();
      },
      paneId: pane.id,
      screenShare,
      showHeading: (heading) => {
        if (mount.signal.aborted) {
          return;
        }
        this._heading.set(heading);
      },
      worksheets,
    });
    host.replaceChildren(this._appElement);
    this.drawInkTarget();
  }

  private drawFocused(focused: boolean): void {
    this.toggleClass('focused', focused);
    this.drawInkTarget();
  }

  private drawSplit(split: boolean): void {
    this.toggleClass('split', split);
    this._refs.close.hidden = !split;
    this._refs.settings.classList.toggle('compact', split);
    // Split, the header is smaller: the cover starts under it.
    this._refs.cover.top.set(this.coverTop());
  }

  /** The cover over the content, laid whole as it comes, or taken off. */
  private drawCover(): void {
    const pane = this.pane.get();
    const isCovered = pane !== undefined && covers.isCovered(pane.id);
    const { cover } = this._refs;
    const wasHidden = cover.hidden;
    cover.hidden = !isCovered;
    if (!(isCovered && wasHidden)) {
      return;
    }
    cover.top.set(this.coverTop());
    cover.reset();
  }

  /** Where the content starts, in CSS pixels from the pane's top: under the app's own bar, else under the header. */
  private coverTop(): number {
    const app = this._appElement;
    const own = app && isCoverHost(app) ? app.coverTop() : undefined;
    return own ?? this.headerBottom();
  }

  /** Where the header ends, in CSS pixels from the pane's top: at its top with no header. */
  private headerBottom(): number {
    const { header } = this._refs;
    return header.hidden ? 0 : header.offsetTop + header.offsetHeight;
  }

  private drawHeading(heading: PaneHeading): void {
    const { appAction, appActionIcon, header, identity, status, subject } = this._refs;
    header.hidden = heading.drawsOwnBar;
    this.toggleClass('own-bar', heading.drawsOwnBar);
    subject.textContent = heading.subject;
    identity.classList.toggle('has-subject', heading.subject !== '');
    status.textContent = heading.status;
    appAction.hidden = !heading.action;
    appActionIcon.name.set(heading.action?.icon ?? '');
    nameButton(appAction, heading.action?.label ?? '');
    appAction.hint.set(heading.action?.hint ?? '');
  }

  /**
   * The dock drives the ink of the pane focused last that has some: the ink its app offers, such as the shared
   * screen's while it draws, or the app itself when it is ink, as the whiteboard is. Focused, the pane attaches its
   * ink; not focused, it offers it behind the others, for when theirs goes. A pane focused with no ink takes nothing
   * away: a tap on the shared screen leaves the dock on the whiteboard.
   */
  private drawInkTarget(): void {
    const target = this.isConnected ? this.inkTarget() : undefined;
    if (target !== this._attachment?.target) {
      this.detachInk();
      this._attachment = target ? { controller: new AbortController(), target } : undefined;
    }
    const attachment = this._attachment;
    if (!attachment) {
      return;
    }
    const give = this.focused.get() ? inkTargets.attach : inkTargets.offer;
    give(attachment.target, { paneId: this.pane.get()?.id, signal: attachment.controller.signal });
  }

  private inkTarget(): InkTarget | undefined {
    const app = this._appElement;
    return this._offeredInk ?? (app && isInkTarget(app) ? app : undefined);
  }

  private detachInk(): void {
    this._attachment?.controller.abort();
    this._attachment = undefined;
  }

  private writeTexts(): void {
    const pane = this.pane.get();
    this._refs.appTitle.textContent = pane ? i18n.t(findAppOrLauncher(pane.appId).titleKey) : '';
    nameButton(this._refs.home, i18n.t('pane.home'));
    this._refs.home.hint.set(i18n.t('pane.homeHint'));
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
  private async goHome(): Promise<void> {
    const pane = this.pane.get();
    if (!pane) {
      return;
    }
    const request = { appId: LAUNCHER_APP_ID, paneId: pane.id };
    const change: LayoutChange = (state) => openApp(state, request);
    if (inkGuard.losesInk(change) && !(await inkGuard.askBefore(change))) {
      return;
    }
    layout.openApp(request.appId, request.paneId);
  }

  /** Closing a pane keeps the other one; a pane with ink asks first. */
  private async close(): Promise<void> {
    const pane = this.pane.get();
    if (!pane) {
      return;
    }
    const change: LayoutChange = (state) => closePane(state, pane.id);
    if (inkGuard.losesInk(change) && !(await inkGuard.askBefore(change))) {
      return;
    }
    layout.close(pane.id);
  }
}

WbPane.register();
