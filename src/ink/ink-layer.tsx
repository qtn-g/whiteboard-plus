import { Jadis } from '@jadis/core';

import { i18n } from '../i18n/i18n';
import { downloadBlob, fileStamp } from './ink-download';
import styles from './ink-layer.css?inline';
import { linkToolbox } from './ink-link';
import { copyFrame, renderInkImage } from './ink-render';
import { WbInkSurface } from './ink-surface';
import { WbInkToolbox } from './ink-toolbox';

import type { InkBackground, InkFrameMode, InkFrameSource, InkSize } from '../types/ink.types';

/**
 * Ink over an app, its tools along its bottom. Over the shared screen, the ink is in the screen's own pixels, so it
 * stays on what it marks at any pane size; "Freeze" keeps the current frame under it while the screen moves on, and
 * "Save" exports the frame and the ink as one PNG.
 */
export class WbInkLayer extends Jadis {
  static readonly selector = 'wb-ink-layer';

  /** The app's picture to freeze and save, if it has one: set before the layer is connected. */
  frameSource: InkFrameSource | undefined = undefined;

  private readonly _frozen = this.useChange<InkBackground | undefined>(undefined, () => this.drawFrame());

  /** The picture's last size: when the share ends, the ink keeps its place instead of jumping. */
  private _contentSize: InkSize | undefined = undefined;

  private readonly _refs = this.useRefs((ref) => ({
    surface: ref(WbInkSurface),
    toolbox: ref(WbInkToolbox),
  }));

  templateHtml(): Node {
    const surface: WbInkSurface = <WbInkSurface class="surface" />;
    const toolbox: WbInkToolbox = (
      <WbInkToolbox
        class="toolbox"
        onFreeze={() => this.freeze()}
        onSave={() => this.save()}
        onUnfreeze={() => this._frozen.set(undefined)}
      />
    );
    linkToolbox(surface, toolbox);
    return (
      <>
        {surface}
        {toolbox}
      </>
    );
  }

  templateCss(): string {
    return styles;
  }

  onConnect(): void {
    const video = this.frameSource?.inkFrame();
    if (video) {
      this.on(video, 'loadedmetadata', () => this.drawFrame());
      this.on(video, 'resize', () => this.drawFrame());
      this.on(video, 'emptied', () => this.drawFrame());
    }
    this.drawFrame();
  }

  /** The picture as it shows now, if there is one. */
  private liveFrame(): InkBackground | undefined {
    const video = this.frameSource?.inkFrame();
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      return undefined;
    }
    return { image: video, size: { height: video.videoHeight, width: video.videoWidth } };
  }

  private frameMode(live: InkBackground | undefined): InkFrameMode {
    if (!this.frameSource) {
      return 'none';
    }
    if (this._frozen.get()) {
      return 'frozen';
    }
    return live ? 'live' : 'unavailable';
  }

  private drawFrame(): void {
    const frozen = this._frozen.get();
    const live = this.liveFrame();
    this._contentSize = frozen?.size ?? live?.size ?? this._contentSize;
    const { surface, toolbox } = this._refs;
    surface.content.set(this._contentSize);
    surface.background.set(frozen);
    toolbox.frame.set(this.frameMode(live));
  }

  private freeze(): void {
    const video = this.frameSource?.inkFrame();
    const frame = video ? copyFrame(video) : undefined;
    if (!frame) {
      return;
    }
    this._frozen.set(frame);
  }

  private save(): void {
    const background = this._frozen.get() ?? this.liveFrame();
    if (!background) {
      return;
    }
    const fileName = `${i18n.t('ink.fileName', { stamp: fileStamp(new Date()) })}.png`;
    renderInkImage(background, this._refs.surface.strokes()).toBlob((blob) => {
      if (!blob) {
        return;
      }
      downloadBlob(blob, fileName);
    }, 'image/png');
  }
}

WbInkLayer.register();
