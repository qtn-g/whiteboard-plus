import { Jadis } from '@jadis/core';
import { JlButton, JlEmpty } from '@syware/jlib';

import { i18n } from '../../i18n/i18n';
import { SCREEN_ICON } from './screen.constants';
import styles from './screen-app.css?inline';
import { WbShareDialog } from './share-dialog';

import type { AppContext } from '../../types/app.types';
import type { InkFrameSource } from '../../types/ink.types';

/**
 * The shared screen, as big as the pane lets it be. Every screen pane shows the one capture; without one, a big
 * button shares the screen, and says "again" once a share has ended.
 */
export class WbScreenApp extends Jadis implements InkFrameSource {
  static readonly selector = 'wb-screen-app';

  appContext: AppContext | undefined = undefined;

  private readonly _stream = this.useChange<MediaStream | undefined>(undefined, (stream) => this.drawStream(stream), {
    immediate: true,
  });

  private readonly _refs = this.useRefs((ref) => ({
    dialog: ref(WbShareDialog),
    empty: ref(JlEmpty),
    share: ref<JlButton>('.share'),
    video: ref<HTMLVideoElement>('.video'),
  }));

  constructor() {
    super();
    this.useTranslation(i18n, () => this.writeTexts());
  }

  templateHtml(): Node {
    return (
      <div class="screen">
        {/* Muted and inline, the video plays by itself on every browser. */}
        <video autoplay class="video" muted playsInline />
        <JlEmpty class="empty" icon={SCREEN_ICON}>
          <JlButton class="share" icon={SCREEN_ICON} onPress={() => this.share()} size="lg" variant="primary" />
        </JlEmpty>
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
    this._stream.set(service.current());
    this.onBus(service.bus, 'started', (stream) => this._stream.set(stream));
    this.onBus(service.bus, 'ended', () => this._stream.set(undefined));
  }

  /** The video an ink layer freezes and saves: the screen as it shows now. */
  inkFrame(): HTMLVideoElement {
    return this._refs.video;
  }

  private drawStream(stream: MediaStream | undefined): void {
    const { empty, video } = this._refs;
    video.srcObject = stream ?? null;
    video.hidden = !stream;
    empty.hidden = Boolean(stream);
    // While the screen is shared, a red dot in the pane's header says it is live.
    this.appContext?.showHeading({ action: undefined, isLive: Boolean(stream), status: '', subject: '' });
    this.writeTexts();
  }

  private share(): void {
    const service = this.appContext?.screenShare;
    if (!service) {
      return;
    }
    this._refs.dialog.capture({ onShared: () => undefined, service });
  }

  private writeTexts(): void {
    const hasEnded = this.appContext?.screenShare.hasShared() ?? false;
    const { empty, share } = this._refs;
    empty.heading.set(i18n.t(hasEnded ? 'apps.screen.ended' : 'apps.screen.idle'));
    empty.description.set(i18n.t(hasEnded ? 'apps.screen.endedText' : 'apps.screen.idleText'));
    share.label.set(i18n.t(hasEnded ? 'apps.screen.shareAgain' : 'apps.screen.share'));
  }
}

WbScreenApp.register();
