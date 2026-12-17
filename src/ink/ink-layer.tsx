import { Jadis } from '@jadis/core';

import { i18n } from '../i18n/i18n';
import { downloadCanvas, fileStamp } from './ink-download';
import { rescaleFactor } from './ink-geometry';
import styles from './ink-layer.css?inline';
import { linkToolbox } from './ink-link';
import { copyFrame, renderInkImage } from './ink-render';
import { WbInkSurface } from './ink-surface';
import { WbInkToolbox } from './ink-toolbox';

import type { InkBackground, InkFrameMode, InkFrameSource, InkHolder, InkSize } from '../types/ink.types';

/**
 * Ink over an app, its tools along its bottom. Over the shared screen, the ink is in the screen's own pixels, so it
 * stays on what it marks at any pane size; "Freeze" keeps the current frame under it while the screen moves on, and
 * "Save" exports the frame and the ink as one PNG.
 */
export class WbInkLayer extends Jadis implements InkHolder {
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
    surface.events.register('change', () => this.drawFrame());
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

  /** Whether leaving would lose something: ink, or a frozen frame. */
  hasInk(): boolean {
    return this._refs.surface.strokes().length > 0 || this._frozen.get() !== undefined;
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
    const mode = this.frameMode(live);
    const { surface, toolbox } = this._refs;
    this.followContentSize(frozen?.size ?? live?.size);
    surface.content.set(this._contentSize);
    surface.background.set(frozen);
    // Frozen, the live screen must not show around the frame when it changes shape.
    surface.classList.toggle('frozen', mode === 'frozen');
    toolbox.frame.set(mode);
    // Nothing shared and nothing drawn: nothing to draw on, and the app's own "share" button stays within reach.
    this.toggleClass('idle', mode === 'unavailable' && surface.strokes().length === 0);
  }

  /** The same picture in other pixels, such as a window moved to a Retina screen: the ink follows it. */
  private followContentSize(next: InkSize | undefined): void {
    const previous = this._contentSize;
    if (!next) {
      return;
    }
    this._contentSize = next;
    const factor = previous ? rescaleFactor(previous, next) : undefined;
    if (!factor) {
      return;
    }
    this._refs.surface.rescale(factor);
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
    downloadCanvas(renderInkImage(background, this._refs.surface.strokes()), fileName);
  }
}

WbInkLayer.register();
