import { Jadis } from '@jadis/core';

import { i18n } from '../i18n/i18n';
import { inkTargets } from '../services/ink-target/ink-target.service';
import { downloadCanvas, fileStamp } from './ink-download';
import { rescaleFactor } from './ink-geometry';
import styles from './ink-layer.css?inline';
import { copyFrame, renderInkImage } from './ink-render';
import { WbInkSurface } from './ink-surface';
import { inkStateOf } from './ink-target';

import type {
  InkBackground,
  InkColor,
  InkFrameMode,
  InkFrameSource,
  InkHolder,
  InkSettings,
  InkSize,
} from '../types/ink.types';
import type { InkCommand, InkTarget, InkTargetState } from '../types/ink-target.types';

/**
 * Ink over an app, driven by the dock while its pane has the focus. Over the shared screen, the ink is in the
 * screen's own pixels, so it stays on what it marks at any pane size; "Freeze" keeps the current frame under it while
 * the screen moves on, and "Save" exports the frame and the ink as one PNG.
 */
export class WbInkLayer extends Jadis implements InkHolder, InkTarget {
  static readonly selector = 'wb-ink-layer';

  /** The app's picture to freeze and save, if it has one: set before the layer is connected. */
  frameSource: InkFrameSource | undefined = undefined;

  /** `frameChange` once the frame's mode changed, frozen or let go from the dock among others: its mode now. */
  readonly events = this.useEvents<{ frameChange: InkFrameMode }>();

  private readonly _frozen = this.useChange<InkBackground | undefined>(undefined, () => this.drawFrame());

  /** The frame's mode as `frameChange` gave it last. */
  private _frameMode: InkFrameMode | undefined = undefined;

  /** The picture's last size: when the share ends, the ink keeps its place instead of jumping. */
  private _contentSize: InkSize | undefined = undefined;

  private readonly _commands: Readonly<Record<InkCommand, () => void>> = {
    clear: () => this._refs.surface.clear(),
    // The ink over a picture has no page: no instruments on it.
    compass: () => undefined,
    freeze: () => this.freeze(),
    redo: () => this._refs.surface.redo(),
    ruler: () => undefined,
    save: () => this.save(),
    setSquare: () => undefined,
    undo: () => this._refs.surface.undo(),
    unfreeze: () => this._frozen.set(undefined),
    // The ink stays on its picture: the picture does not zoom.
    zoomIn: () => undefined,
    zoomOut: () => undefined,
    zoomReset: () => undefined,
  };

  private readonly _refs = this.useRefs((ref) => ({
    surface: ref(WbInkSurface),
  }));

  templateHtml(): Node {
    return <WbInkSurface class="surface" onChange={() => this.drawFrame()} />;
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

  inkState(): InkTargetState {
    return inkStateOf({
      frame: this.frameMode(this.liveFrame()),
      history: this._refs.surface.history(),
      zoom: undefined,
    });
  }

  useInkSettings(settings: InkSettings): void {
    this._refs.surface.settings = settings;
  }

  recolorInk(color: InkColor): void {
    this._refs.surface.recolor(color);
  }

  releaseInk(): void {
    this._refs.surface.deselect();
  }

  runInk(command: InkCommand): void {
    this._commands[command]();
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
    const { surface } = this._refs;
    this.followContentSize(frozen?.size ?? live?.size);
    surface.content.set(this._contentSize);
    surface.background.set(frozen);
    // Frozen, the live screen must not show around the frame when it changes shape.
    surface.classList.toggle('frozen', mode === 'frozen');
    // Nothing shared and nothing drawn: nothing to draw on, and the app's own "share" button stays within reach.
    this.toggleClass('idle', mode === 'unavailable' && surface.strokes().length === 0);
    inkTargets.refresh(this);
    this.emitFrameChange(mode);
  }

  /** Once per mode: a stroke redraws the frame, and its app has nothing to redraw for it. */
  private emitFrameChange(mode: InkFrameMode): void {
    if (mode === this._frameMode) {
      return;
    }
    this._frameMode = mode;
    this.events.emit('frameChange', mode);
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
