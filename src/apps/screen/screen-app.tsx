import { Jadis } from '@jadis/core';
import { JlButton, JlEmpty, JlIcon } from '@syware/jlib';

import { i18n } from '../../i18n/i18n';
import { platformWords } from '../../i18n/platform-words';
import { WbInkLayer } from '../../ink/ink-layer';
import { inkGuard } from '../../services/ink-guard/ink-guard.service';
import { closePane } from '../../services/layout/layout.rules';
import { SCREEN_BAR_ICON, SCREEN_BAR_ICON_SIZE, SCREEN_ICON, SCREEN_SURFACE_TEXT } from './screen.constants';
import styles from './screen-app.css?inline';
import { sourceOf } from './screen-source';
import { WbShareDialog } from './share-dialog';

import type { AppContext } from '../../types/app.types';
import type { CoverHost } from '../../types/cover.types';
import type { InkFrameSource, InkHolder, InkLossAsker } from '../../types/ink.types';
import type { LayoutChange } from '../../types/ink-guard.types';
import type { Question } from '../../types/notifier.types';
import type { ScreenView } from '../../types/screen-app.types';

/**
 * The shared screen, in a window of its own inside its pane: a black frame clear of the dock, and a bar that says
 * what is shared and holds the share's actions, "draw", "another window" and "stop". It replaces the pane's header.
 * Every screen pane shows the one capture. Without one, a big button shares the screen, and says "again" once a
 * share has ended; stopped by the browser or macOS, the window goes grey and says so, with the way back.
 */
export class WbScreenApp extends Jadis implements CoverHost, InkFrameSource, InkHolder, InkLossAsker {
  static readonly selector = 'wb-screen-app';

  appContext: AppContext | undefined = undefined;

  private readonly _stream = this.useChange<MediaStream | undefined>(undefined, (stream) => this.drawStream(stream), {
    immediate: true,
  });

  private readonly _view = this.useChange<ScreenView>('idle', (view) => this.drawView(view), { immediate: true });

  /** Whether the ink layer shows over the screen. It keeps its ink while hidden. */
  private readonly _isDrawing = this.useChange(false, (isDrawing) => this.drawDrawing(isDrawing), { immediate: true });

  private readonly _refs = this.useRefs((ref) => ({
    bar: ref<HTMLDivElement>('.bar'),
    changeSource: ref<JlButton>('.change-source'),
    changeSourceName: ref('.change-source .name'),
    close: ref<JlButton>('.close'),
    closeName: ref('.close .name'),
    dialog: ref(WbShareDialog),
    draw: ref<JlButton>('.draw'),
    drawName: ref('.draw .name'),
    empty: ref(JlEmpty),
    layer: ref(WbInkLayer),
    screen: ref<HTMLDivElement>('.screen'),
    share: ref<JlButton>('.share'),
    source: ref('.source'),
    state: ref('.state'),
    stop: ref<JlButton>('.stop'),
    stopName: ref('.stop .name'),
    video: ref<HTMLVideoElement>('.video'),
  }));

  constructor() {
    super();
    this.useTranslation(i18n, () => this.writeTexts());
  }

  /**
   * Where the cover starts over a share: under the window's own bar, which keeps its actions in reach. Without a share,
   * the pane's header shows, and says.
   */
  coverTop(): number | undefined {
    if (this._view.get() === 'idle') {
      return undefined;
    }
    return this._refs.bar.getBoundingClientRect().bottom - this.getBoundingClientRect().top;
  }

  templateHtml(): Node {
    return (
      <div class="screen">
        <div class="window">
          <div class="bar">
            <span class="live-dot" aria-hidden="true" />
            <span class="titles">
              <span class="source" />
              <span class="state" />
            </span>
            <JlButton class="draw" size="sm" onPress={() => this._isDrawing.set(!this._isDrawing.get())}>
              <JlIcon name={SCREEN_BAR_ICON.draw} size={SCREEN_BAR_ICON_SIZE} />
              <span class="name" />
            </JlButton>
            <JlButton class="change-source" size="sm" onPress={() => void this.changeSource()}>
              <JlIcon name={SCREEN_BAR_ICON.changeSource} size={SCREEN_BAR_ICON_SIZE} />
              <span class="name" />
            </JlButton>
            <JlButton class="stop" size="sm" variant="primary" onPress={() => void this.closeWindow()}>
              <JlIcon name={SCREEN_BAR_ICON.stop} size={SCREEN_BAR_ICON_SIZE} />
              <span class="name" />
            </JlButton>
            <JlButton class="close" size="sm" onPress={() => void this.closeWindow()}>
              <span class="name" />
            </JlButton>
          </div>
          <div class="body">
            {/* Muted and inline, the video plays by itself on every browser. */}
            <video autoplay class="video" muted playsInline />
            <WbInkLayer class="layer" frameSource={this} />
            <JlEmpty class="empty" icon={SCREEN_ICON}>
              <JlButton class="share" icon={SCREEN_ICON} onPress={() => this.share()} size="lg" variant="primary" />
            </JlEmpty>
          </div>
        </div>
        <WbShareDialog />
      </div>
    );
  }

  templateCss(): string {
    return styles;
  }

  onConnect(): void {
    const service = this.appContext?.screenShare;
    if (!service) {
      return;
    }
    this.showStream(service.current());
    this.onBus(service.bus, 'started', (stream) => this.showStream(stream));
    this.onBus(service.bus, 'changed', (stream) => this._stream.set(stream));
    this.onBus(service.bus, 'ended', () => this.showStream(undefined));
  }

  /** The video an ink layer freezes and saves: the screen as it shows now. */
  inkFrame(): HTMLVideoElement {
    return this._refs.video;
  }

  /** Whether closing the window would lose a drawing, shown or not. */
  hasInk(): boolean {
    return this._refs.layer.hasInk();
  }

  /** While it shares, its drawing goes with the share: closing the window asks whether to stop both. */
  inkLossQuestion(): Question | undefined {
    const view = this._view.get();
    if (view !== 'live' && view !== 'picking') {
      return undefined;
    }
    return {
      cancelLabel: i18n.t('apps.screen.stopQuestion.cancel'),
      confirmLabel: i18n.t('apps.screen.stopQuestion.confirm'),
      heading: i18n.t('apps.screen.stopQuestion.heading'),
      text: i18n.t('apps.screen.stopQuestion.text'),
      tone: 'danger',
    };
  }

  /** A share in the window, or none: the window says it ended once it showed one. */
  private showStream(stream: MediaStream | undefined): void {
    this._stream.set(stream);
    const view = this._view.get();
    this._view.set(stream ? 'live' : viewWithoutShare(view));
  }

  private drawStream(stream: MediaStream | undefined): void {
    const { video } = this._refs;
    video.srcObject = stream ?? null;
    video.hidden = !stream;
    this.writeTexts();
  }

  private drawView(view: ScreenView): void {
    const isShowing = view === 'live' || view === 'picking';
    const { changeSource, close, draw, empty, screen, stop } = this._refs;
    screen.dataset.view = view;
    empty.hidden = isShowing;
    draw.hidden = !isShowing;
    changeSource.hidden = !isShowing;
    stop.hidden = !isShowing;
    close.hidden = view !== 'ended';
    // While the picker is open, nothing but "stop" applies to the share it may replace.
    draw.disabled.set(view === 'picking');
    changeSource.disabled.set(view === 'picking');
    this._isDrawing.set(isShowing && this._isDrawing.get());
    this.appContext?.showHeading({ action: undefined, drawsOwnBar: view !== 'idle', status: '', subject: '' });
    this.writeTexts();
  }

  private drawDrawing(isDrawing: boolean): void {
    const { draw, layer } = this._refs;
    layer.hidden = !isDrawing;
    draw.classList.toggle('pressed', isDrawing);
    this.appContext?.offerInk(isDrawing ? layer : undefined);
    this.writeTexts();
  }

  private share(): void {
    const service = this.appContext?.screenShare;
    if (!service) {
      return;
    }
    this._refs.dialog.capture({ onShared: () => undefined, service });
  }

  /**
   * Another window in place of this one, from the browser's picker: the current one shows, dimmed, until another is
   * chosen, and a cancelled picker changes nothing. Ink drawn over this window would mark the wrong one: it asks first.
   */
  private async changeSource(): Promise<void> {
    const service = this.appContext?.screenShare;
    if (!service) {
      return;
    }
    const erasesInk = this.hasInk();
    if (erasesInk && !(await inkGuard.ask())) {
      return;
    }
    this._view.set('picking');
    const result = await service.switch();
    this._view.set(this._view.get() === 'picking' ? 'live' : this._view.get());
    if (!(result.ok && erasesInk)) {
      return;
    }
    this._refs.layer.runInk('clear');
    this._refs.layer.runInk('unfreeze');
  }

  /**
   * "Stop", or "close" once stopped: the window goes, the other pane taking the board, or the launcher alone. The
   * share goes with its last window; a pane with ink asks first.
   */
  private async closeWindow(): Promise<void> {
    const context = this.appContext;
    if (!context) {
      return;
    }
    const close: LayoutChange = (state) => closePane(state, context.paneId);
    if (inkGuard.losesInk(close) && !(await inkGuard.askBefore(close))) {
      return;
    }
    context.layout.close(context.paneId);
    // Shown in another pane too, the share still stops: "stop" says so.
    context.screenShare.stop();
  }

  private writeTexts(): void {
    const view = this._view.get();
    const { changeSource, draw, empty, share, source, state, stop } = this._refs;
    source.textContent = this.barTitle(view);
    state.textContent = view === 'live' ? i18n.t('apps.screen.bar.live') : '';
    this._refs.drawName.textContent = i18n.t(
      this._isDrawing.get() ? 'apps.screen.bar.stopDrawing' : 'apps.screen.bar.draw',
    );
    draw.hint.set(i18n.t('apps.screen.bar.drawHint'));
    this._refs.changeSourceName.textContent = i18n.t('apps.screen.bar.changeSource');
    changeSource.hint.set(i18n.t('apps.screen.bar.changeSourceHint'));
    this._refs.stopName.textContent = i18n.t('apps.screen.bar.stop');
    stop.hint.set(i18n.t('apps.screen.bar.stopHint'));
    this._refs.closeName.textContent = i18n.t('apps.screen.bar.close');
    const hasEnded = view === 'ended' || (this.appContext?.screenShare.hasShared() ?? false);
    empty.heading.set(i18n.t(hasEnded ? 'apps.screen.ended' : 'apps.screen.idle'));
    empty.description.set(i18n.t(hasEnded ? 'apps.screen.endedText' : 'apps.screen.idleText', platformWords()));
    share.label.set(i18n.t(hasEnded ? 'apps.screen.shareAgain' : 'apps.screen.share'));
  }

  /** What the bar says first: what is shared, that another source is being chosen, or that the share stopped. */
  private barTitle(view: ScreenView): string {
    const titles: Readonly<Record<ScreenView, () => string>> = {
      ended: () => i18n.t('apps.screen.bar.stopped'),
      idle: () => '',
      live: () => this.sourceName(),
      picking: () => i18n.t('apps.screen.bar.picking'),
    };
    return titles[view]();
  }

  private sourceName(): string {
    const source = sourceOf(this._stream.get()?.getTracks()[0]);
    return source.kind === 'named' ? source.name : i18n.t(SCREEN_SURFACE_TEXT[source.surface]);
  }
}

/** Once the share is gone: a window that showed it says it ended, and nothing changes for one that showed none. */
const viewWithoutShare = (view: ScreenView): ScreenView => (view === 'idle' ? 'idle' : 'ended');

WbScreenApp.register();
