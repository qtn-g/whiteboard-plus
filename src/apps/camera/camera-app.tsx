import { Jadis } from '@jadis/core';
import { JlButton, JlEmpty } from '@syware/jlib';

import { i18n } from '../../i18n/i18n';
import { platformWords } from '../../i18n/platform-words';
import { WbInkLayer } from '../../ink/ink-layer';
import { currentPlatform } from '../../platform/platform';
import { inkGuard } from '../../services/ink-guard/ink-guard.service';
import { notifier } from '../../services/notifier/notifier.service';
import { settings } from '../../services/settings/settings.service';
import { CAMERA_ERROR_TEXTS, CAMERA_ICON, CAMERA_REST_TEXTS, CAMERA_SWITCH_ICON } from './camera.constants';
import { cameraName, chosenCameraConstraints, keptCameraConstraints, nextCamera } from './camera.rules';
import styles from './camera-app.css?inline';
import { cameraOf, followCameras, listCameras, openCamera, stopCamera } from './camera-stream';

import type { AppContext, PaneAction } from '../../types/app.types';
import type { CameraError, CameraInfo, CameraTexts } from '../../types/camera.types';
import type { CameraRest, CameraView } from '../../types/camera-app.types';
import type { InkFrameSource, InkHolder } from '../../types/ink.types';
import type { Result } from '../../types/result.types';

/** The minimum of cameras plugged in for "Autre caméra" to have one to go to. */
const CAMERAS_TO_SWITCH = 2;

const OFF: CameraRest = { kind: 'off' };

/** What the pane says of a rest: why the camera did not start, or that it is off or stopped. */
const textsOf = (rest: CameraRest): CameraTexts =>
  rest.kind === 'failed' ? CAMERA_ERROR_TEXTS[rest.error] : CAMERA_REST_TEXTS[rest.kind];

/** The rest a view shows, greyed while the camera starts; none while the picture shows. */
const restOf = (view: CameraView): CameraRest | undefined => {
  if (view.kind === 'live') {
    return undefined;
  }
  return view.kind === 'starting' ? view.from : view;
};

/**
 * The document camera: a sheet under the camera, shown whole in the pane, the right way round, with the ink over it.
 * The camera turns on only from a tap, and off with its pane. "Autre caméra", in the pane's header, goes to the next
 * camera plugged in, and is kept for the next lesson. Each pane has its own camera and its own ink.
 */
export class WbCameraApp extends Jadis implements InkFrameSource, InkHolder {
  static readonly selector = 'wb-camera-app';

  appContext: AppContext | undefined = undefined;

  private readonly _view = this.useChange<CameraView>({ kind: 'off' }, () => this.drawView(), { immediate: true });

  private readonly _stream = this.useChange<MediaStream | undefined>(undefined, (stream) => this.drawStream(stream), {
    immediate: true,
  });

  private readonly _cameras = this.useChange<readonly CameraInfo[]>([], () => this.drawHeading());

  /** The camera shown last: the header names it still under a frozen picture once it stopped. */
  private _shown: CameraInfo | undefined = undefined;

  /** Aborts when the camera shown changes: its `ended` is not heard any more. */
  private _tracks = new AbortController();

  /** A switch under way: a second tap waits for it. */
  private _switching: Promise<void> | undefined = undefined;

  private readonly _refs = this.useRefs((ref) => ({
    camera: ref<HTMLDivElement>('.camera'),
    empty: ref(JlEmpty),
    layer: ref(WbInkLayer),
    start: ref<JlButton>('.start'),
    stepAllow: ref('.step-allow'),
    stepOpen: ref('.step-open'),
    stepRestart: ref('.step-restart'),
    steps: ref<HTMLDivElement>('.steps'),
    stepsIntro: ref('.steps-intro'),
    video: ref<HTMLVideoElement>('.video'),
  }));

  constructor() {
    super();
    this.useTranslation(i18n, () => this.drawView());
  }

  templateHtml(): Node {
    return (
      <div class="camera">
        <div class="stage">
          {/* Muted and inline, the video plays by itself on every browser. */}
          <video autoplay class="video" muted playsInline />
          <WbInkLayer class="layer" frameSource={this} onFrameChange={() => this.drawView()} />
        </div>
        <JlEmpty class="empty" icon={CAMERA_ICON}>
          <div class="steps">
            <p class="steps-intro" />
            <ol class="step-list">
              <li class="step-open" />
              <li class="step-allow" />
              <li class="step-restart" />
            </ol>
          </div>
          <JlButton class="start" icon={CAMERA_ICON} onPress={() => this.start()} size="lg" variant="primary" />
        </JlEmpty>
      </div>
    );
  }

  templateCss(): string {
    return styles;
  }

  onConnect(): void {
    followCameras({ onChange: () => void this.listCameras(), signal: this.killSignal });
  }

  /** Its pane closed, or another app in it: the camera's light goes out at once. */
  onDisconnect(): void {
    this.turnOff();
  }

  /** The video an ink layer freezes and saves: the camera's picture as it shows now. */
  inkFrame(): HTMLVideoElement {
    return this._refs.video;
  }

  /** Whether closing the pane would lose a drawing, or a frozen picture. */
  hasInk(): boolean {
    return this._refs.layer.hasInk();
  }

  /** Asks for the camera, from the tap on the pane's button: the camera kept for the next lesson, if plugged in. */
  private start(): void {
    const from = restOf(this._view.get());
    if (!from || this._view.get().kind === 'starting') {
      return;
    }
    this._view.set({ from, kind: 'starting' });
    void openCamera(keptCameraConstraints(settings.get('camera'))).then((result) => this.settleStart(result));
  }

  private settleStart(result: Result<MediaStream, CameraError>): void {
    if (!this.isConnected) {
      this.stopUnused(result);
      return;
    }
    if (!result.ok) {
      this._view.set({ error: result.error, kind: 'failed' });
      return;
    }
    this.showStream(result.value);
    void this.listCameras();
  }

  /** "Autre caméra": one at a time, the picture shown staying until the next one's is there. */
  private switchCamera(): void {
    this._switching ??= this.switchToNext().finally(() => {
      this._switching = undefined;
    });
  }

  /**
   * The next camera in place of this one, whose light goes out only once the next one shows. Ink drawn over this
   * camera's picture would mark the wrong sheet: it asks first, and goes once the next camera shows.
   */
  private async switchToNext(): Promise<void> {
    const currentId = this._shown?.deviceId;
    const cameras = this._cameras.get();
    const next = cameras.find((camera) => camera.deviceId === nextCamera({ cameras, currentId }));
    if (next === undefined || next.deviceId === currentId) {
      return;
    }
    const erasesInk = this.hasInk();
    if (erasesInk && !(await inkGuard.ask())) {
      return;
    }
    const result = await openCamera(chosenCameraConstraints(next.deviceId));
    if (!this.isConnected) {
      this.stopUnused(result);
      return;
    }
    if (!result.ok) {
      this.warnSwitchFailed(next);
      return;
    }
    this.showStream(result.value);
    settings.set('camera', next.deviceId);
    if (!erasesInk) {
      return;
    }
    this._refs.layer.runInk('clear');
    this._refs.layer.runInk('unfreeze');
  }

  private warnSwitchFailed(camera: CameraInfo): void {
    notifier.notify({
      heading: i18n.t('apps.camera.switchFailed'),
      text: i18n.t('apps.camera.switchFailedText', { name: this.cameraNameOf(camera) }),
      tone: 'warn',
    });
  }

  /** A camera in the pane, in place of the one before, whose light goes out now. */
  private showStream(stream: MediaStream): void {
    const previous = this._stream.get();
    this._tracks.abort();
    this._tracks = new AbortController();
    stream.getTracks().forEach((track) => {
      track.addEventListener('ended', () => this.endStream(stream), { once: true, signal: this._tracks.signal });
    });
    this._shown = cameraOf(stream);
    this._stream.set(stream);
    this._view.set({ kind: 'live' });
    if (previous && previous !== stream) {
      stopCamera(previous);
    }
  }

  /** Unplugged, or taken by macOS or another application: a frozen picture stays, with its ink. */
  private endStream(stream: MediaStream): void {
    if (this._stream.get() !== stream) {
      return;
    }
    stopCamera(stream);
    this._tracks.abort();
    this._stream.set(undefined);
    this._view.set({ kind: 'ended' });
  }

  private turnOff(): void {
    const stream = this._stream.get();
    this._tracks.abort();
    if (stream) {
      stopCamera(stream);
    }
    this._stream.set(undefined);
    this._view.set({ kind: 'off' });
  }

  /** A camera that started once its pane was gone, or meanwhile: its light goes out at once. */
  private stopUnused(result: Result<MediaStream, CameraError>): void {
    if (!result.ok) {
      return;
    }
    stopCamera(result.value);
  }

  private async listCameras(): Promise<void> {
    const cameras = await listCameras();
    if (!this.isConnected) {
      return;
    }
    this._cameras.set(cameras);
  }

  private drawStream(stream: MediaStream | undefined): void {
    const { video } = this._refs;
    video.srcObject = stream ?? null;
    video.hidden = !stream;
  }

  /**
   * The picture with its ink, or the pane's button and why: a frozen picture stays with its ink once the camera
   * stopped, until it is let go.
   */
  private drawView(): void {
    const isShowing = this.isShowingPicture();
    const { camera, empty, layer } = this._refs;
    camera.classList.toggle('showing', isShowing);
    empty.hidden = isShowing;
    layer.hidden = !isShowing;
    this.appContext?.offerInk(isShowing ? layer : undefined);
    // Showing the picture, the button is hidden: it waits there, off, for the next time.
    this.drawRest(restOf(this._view.get()) ?? OFF);
    this.drawHeading();
  }

  private isShowingPicture(): boolean {
    const { kind } = this._view.get();
    return kind === 'live' || (kind === 'ended' && this._refs.layer.inkState().frame === 'frozen');
  }

  private drawRest(rest: CameraRest): void {
    const texts = textsOf(rest);
    const isStarting = this._view.get().kind === 'starting';
    const { empty, start, steps } = this._refs;
    empty.heading.set(i18n.t(isStarting ? 'apps.camera.starting' : texts.heading));
    empty.description.set(i18n.t(texts.text, platformWords()));
    start.hidden = !texts.button;
    start.label.set(texts.button ? i18n.t(texts.button) : '');
    start.disabled.set(isStarting);
    // Only macOS asks for its own permission to use the camera: elsewhere the browser's question is all there is.
    steps.hidden = !(texts.hasSteps && !isStarting && currentPlatform() === 'mac');
    this._refs.stepsIntro.textContent = i18n.t('apps.camera.blocked.stepsIntro');
    this._refs.stepOpen.textContent = i18n.t('apps.camera.blocked.stepOpen');
    this._refs.stepAllow.textContent = i18n.t('shareDialog.blocked.stepAllow');
    this._refs.stepRestart.textContent = i18n.t('shareDialog.blocked.stepRestart');
  }

  /** The pane's header: the camera's name, that it stopped under a frozen picture, and "Autre caméra". */
  private drawHeading(): void {
    const isShowing = this.isShowingPicture();
    const { kind } = this._view.get();
    this.appContext?.showHeading({
      action: kind === 'live' && this._cameras.get().length >= CAMERAS_TO_SWITCH ? this.switchAction() : undefined,
      drawsOwnBar: false,
      status: isShowing && kind === 'ended' ? i18n.t('apps.camera.endedStatus') : '',
      subject: isShowing && this._shown ? this.cameraNameOf(this._shown) : '',
    });
  }

  private switchAction(): PaneAction {
    return {
      hint: i18n.t('apps.camera.switchHint', platformWords()),
      icon: CAMERA_SWITCH_ICON,
      label: i18n.t('apps.camera.switch'),
      run: () => this.switchCamera(),
    };
  }

  /** A camera's name, by its label, else by its place in the browser's list. */
  private cameraNameOf(camera: CameraInfo): string {
    const index = this._cameras.get().findIndex((each) => each.deviceId === camera.deviceId);
    return cameraName({ label: camera.label, number: Math.max(index, 0) + 1 });
  }
}

WbCameraApp.register();
