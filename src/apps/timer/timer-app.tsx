import { Jadis } from '@jadis/core';
import { JlButton, JlIcon, JlSwitch } from '@syware/jlib';

import { i18n } from '../../i18n/i18n';
import { settings } from '../../services/settings/settings.service';
import {
  MS_PER_MINUTE,
  TIMER_BUTTON_ICON_SIZE,
  TIMER_CONTROL_ICON,
  TIMER_MINUTE_STEP,
  TIMER_MINUTES,
  TIMER_MODES,
  TIMER_PRESET_MINUTES,
  TIMER_RING,
  TIMER_TICK_MS,
} from './timer.constants';
import {
  addMinute,
  canAddMinute,
  countdownPhase,
  elapsedMs,
  endToChime,
  formatClock,
  formatCountdown,
  formatElapsed,
  isChimeOnTime,
  minutesOf,
  msToEnd,
  pauseCountdown,
  pauseStopwatch,
  remainingMs,
  resetStopwatch,
  restartCountdown,
  restoreTimer,
  resumeCountdown,
  ringFraction,
  startCountdown,
  startStopwatch,
  stepMinutes,
} from './timer.rules';
import styles from './timer-app.css?inline';
import { timerChime } from './timer-chime';

import type { AppContext } from '../../types/app.types';
import type { TextKey } from '../../types/i18n.types';
import type { PaneId } from '../../types/layout.types';
import type {
  CountdownPhase,
  CountdownState,
  StopwatchState,
  TimerChange,
  TimerChime,
  TimerMode,
  TimerState,
} from '../../types/timer.types';
import type { PrimaryAction } from '../../types/timer-app.types';

const COUNTDOWN_PRIMARY: Readonly<Record<CountdownPhase, PrimaryAction>> = {
  // Ended, it stays on "Temps écoulé" until a preset, "Recommencer" or "+1 min".
  ended: { disabled: true, icon: TIMER_CONTROL_ICON.pause, labelKey: 'apps.timer.pause' },
  idle: { disabled: false, icon: TIMER_CONTROL_ICON.start, labelKey: 'apps.timer.start' },
  paused: { disabled: false, icon: TIMER_CONTROL_ICON.start, labelKey: 'apps.timer.resume' },
  running: { disabled: false, icon: TIMER_CONTROL_ICON.pause, labelKey: 'apps.timer.pause' },
};

const STOPWATCH_PRIMARY: Readonly<Record<StopwatchState['status'], PrimaryAction>> = {
  idle: { disabled: false, icon: TIMER_CONTROL_ICON.start, labelKey: 'apps.timer.start' },
  paused: { disabled: false, icon: TIMER_CONTROL_ICON.start, labelKey: 'apps.timer.resume' },
  running: { disabled: false, icon: TIMER_CONTROL_ICON.pause, labelKey: 'apps.timer.pause' },
};

/** What the big black button does at each point of a countdown. Ended, it does nothing: it is disabled. */
const COUNTDOWN_ACTION: Readonly<Record<CountdownPhase, (change: TimerChange<CountdownState>) => CountdownState>> = {
  ended: ({ state }) => state,
  idle: ({ now, state }) => startCountdown({ durationMs: state.durationMs, now }),
  paused: resumeCountdown,
  running: pauseCountdown,
};

const MODE_LABEL_KEY: Readonly<Record<TimerMode, TextKey>> = {
  clock: 'apps.timer.modes.clock',
  countdown: 'apps.timer.modes.countdown',
  stopwatch: 'apps.timer.modes.stopwatch',
};

/** The sound is on until the teacher turns it off. */
const isSoundOn = (): boolean => settings.get('timerSound') ?? true;

const RING_CENTRE = TIMER_RING.size / 2;

const RING_LENGTH = 2 * Math.PI * TIMER_RING.radius;

// The ring is constant markup, parsed once and cloned: JSX makes HTML elements only. Its arc is as long as the
// CSS's `--arc-length`, out of the whole circle's.
const RING = document.createElement('template');
RING.innerHTML = `<svg class="ring-drawing" viewBox="0 0 ${TIMER_RING.size} ${TIMER_RING.size}" aria-hidden="true">
  <circle class="track" cx="${RING_CENTRE}" cy="${RING_CENTRE}" r="${TIMER_RING.radius}" stroke-width="${TIMER_RING.stroke}" />
  <circle class="arc" cx="${RING_CENTRE}" cy="${RING_CENTRE}" r="${TIMER_RING.radius}" stroke-width="${TIMER_RING.stroke}" stroke-dasharray="0 ${RING_LENGTH}" />
</svg>`;

/** Writes a text only when it changed: the digits are drawn four times a second, the clock's change once a minute. */
const writeText = (element: Element, text: string): void => {
  if (element.textContent === text) {
    return;
  }
  element.textContent = text;
};

/**
 * A timer for the class, as big as its pane: a countdown whose ring empties, a stopwatch and the time of day, chosen on
 * a rail at the top. Every control is one tap, big enough for a finger at the board. The time is read from the end
 * or start time kept with the pane's settings, never counted, so a slowed background tab, a pane swapped or split,
 * and a reload all show the right time. At the end of a countdown, a soft chime plays once, unless the sound is off or
 * the end is long past.
 * Its pane's header says the mode, and the countdown's duration.
 */
export class WbTimerApp extends Jadis {
  static readonly selector = 'wb-timer-app';

  appContext: AppContext | undefined = undefined;

  /** The chime at a countdown's end: the app's one, which tests replace. */
  chime: TimerChime = timerChime;

  private readonly _state = this.useChange<TimerState>(restoreTimer(undefined), () => {
    this.drawAll();
    this.scheduleEnd();
  });

  /** Whether the −/+ stepper shows, in place of the countdown's buttons. */
  private readonly _isPickingMinutes = this.useChange(false, () => this.drawAll());

  /** The pane whose timer this shows, once read from the settings. */
  private _paneId: PaneId | undefined = undefined;

  /** The end time last chimed, or found already past: each end chimes once, and never on opening. */
  private _chimedEndsAt: number | undefined = undefined;

  /** The timeout set for the running countdown's end. */
  private _endTimeout: ReturnType<typeof setTimeout> | undefined = undefined;

  /** The phase the buttons were drawn for: the tick redraws them when the countdown ends. */
  private _drawnPhase: CountdownPhase | undefined = undefined;

  private readonly _modes = new Map<TimerMode, HTMLButtonElement>();

  private readonly _presets = new Map<number, HTMLButtonElement>();

  private readonly _refs = this.useRefs((ref) => ({
    addMinute: ref<JlButton>('.add-minute'),
    clockDigits: ref('.clock .digits'),
    clockPanel: ref<HTMLElement>('.mode-panel.clock'),
    countdownActions: ref<HTMLDivElement>('.countdown .controls'),
    countdownCaption: ref('.countdown .caption'),
    countdownDigits: ref('.countdown .digits'),
    countdownPanel: ref<HTMLElement>('.mode-panel.countdown'),
    countdownPrimary: ref<JlButton>('.countdown .primary'),
    countdownPrimaryIcon: ref<JlIcon>('.countdown .primary jl-icon'),
    customMinutes: ref<HTMLOutputElement>('.custom-minutes'),
    decrease: ref<JlButton>('.decrease'),
    increase: ref<JlButton>('.increase'),
    modes: ref<HTMLFieldSetElement>('.modes'),
    other: ref<HTMLButtonElement>('.other'),
    presets: ref<HTMLFieldSetElement>('.presets'),
    readout: ref<HTMLDivElement>('.readout'),
    reset: ref<JlButton>('.reset'),
    restart: ref<JlButton>('.restart'),
    ring: ref<HTMLDivElement>('.ring'),
    sound: ref(JlSwitch),
    startCustom: ref<JlButton>('.start-custom'),
    stepper: ref<HTMLDivElement>('.stepper'),
    stopwatchDigits: ref('.stopwatch .digits'),
    stopwatchPanel: ref<HTMLElement>('.mode-panel.stopwatch'),
    stopwatchPrimary: ref<JlButton>('.stopwatch .primary'),
    stopwatchPrimaryIcon: ref<JlIcon>('.stopwatch .primary jl-icon'),
  }));

  constructor() {
    super();
    this.useTranslation(i18n, () => this.drawAll());
  }

  templateHtml(): Node {
    const modes = TIMER_MODES.map((mode) => this.createMode(mode));
    const presets = TIMER_PRESET_MINUTES.map((minutes) => this.createPreset(minutes));
    return (
      <div class="timer" onpointerup={() => this.chime.unlock()}>
        <div class="top">
          <fieldset class="rail modes">{modes}</fieldset>
          <JlSwitch class="sound" onChange={(isOn) => this.changeSound(isOn)} />
        </div>
        <section class="mode-panel countdown">
          <div class="stage">
            <div class="ring">
              {RING.content.cloneNode(true)}
              <div class="readout">
                <span class="digits" />
                <span class="caption" />
              </div>
            </div>
          </div>
          <div class="actions controls">
            <JlButton class="primary" variant="primary" size="lg" onPress={() => this.runCountdownPrimary()}>
              <JlIcon size={TIMER_BUTTON_ICON_SIZE} />
              <span class="name" />
            </JlButton>
            <JlButton class="add-minute" size="lg" onPress={() => this.changeCountdown(addMinute)}>
              <span class="name" />
            </JlButton>
            <JlButton class="restart" size="lg" onPress={() => this.changeCountdown(restartCountdown)}>
              <JlIcon name={TIMER_CONTROL_ICON.restart} size={TIMER_BUTTON_ICON_SIZE} />
              <span class="name" />
            </JlButton>
          </div>
          <div class="actions stepper">
            <JlButton class="decrease" size="lg" onPress={() => this.stepCustomMinutes(-TIMER_MINUTE_STEP)}>
              <JlIcon name={TIMER_CONTROL_ICON.decrease} size={TIMER_BUTTON_ICON_SIZE} />
              <span class="name sr-only" />
            </JlButton>
            <output class="custom-minutes" />
            <JlButton class="increase" size="lg" onPress={() => this.stepCustomMinutes(TIMER_MINUTE_STEP)}>
              <JlIcon name={TIMER_CONTROL_ICON.increase} size={TIMER_BUTTON_ICON_SIZE} />
              <span class="name sr-only" />
            </JlButton>
            <JlButton class="primary start-custom" variant="primary" size="lg" onPress={() => this.startCustom()}>
              <JlIcon name={TIMER_CONTROL_ICON.start} size={TIMER_BUTTON_ICON_SIZE} />
              <span class="name" />
            </JlButton>
          </div>
          <fieldset class="rail presets">
            {presets}
            <button
              class="toggle other"
              type="button"
              onclick={() => this._isPickingMinutes.set((isPicking) => !isPicking)}
            />
          </fieldset>
        </section>
        <section class="mode-panel stopwatch">
          <div class="stage">
            <span class="digits" />
          </div>
          <div class="actions">
            <JlButton class="primary" variant="primary" size="lg" onPress={() => this.runStopwatchPrimary()}>
              <JlIcon size={TIMER_BUTTON_ICON_SIZE} />
              <span class="name" />
            </JlButton>
            <JlButton class="reset" size="lg" onPress={() => this.changeStopwatch(resetStopwatch)}>
              <JlIcon name={TIMER_CONTROL_ICON.restart} size={TIMER_BUTTON_ICON_SIZE} />
              <span class="name" />
            </JlButton>
          </div>
        </section>
        <section class="mode-panel clock">
          <div class="stage">
            <span class="digits" />
          </div>
        </section>
      </div>
    );
  }

  templateCss(): string {
    return styles;
  }

  onConnect(): void {
    this.restore();
    this.scheduleEnd();
    const tick = setInterval(() => this.tick(), TIMER_TICK_MS);
    this.killSignal.addEventListener('abort', () => {
      clearInterval(tick);
      clearTimeout(this._endTimeout);
      this.forget();
    });
    // Back from another tab: the time is right at once, not at the next tick.
    this.on(document, 'visibilitychange', () => this.tick());
  }

  /**
   * The pane's timer as it was kept; an end already past does not chime. Read once per pane: back in the page, the
   * timer keeps its own state, and keeps it with the pane again.
   */
  private restore(): void {
    const paneId = this.appContext?.paneId;
    if (paneId === undefined) {
      return;
    }
    if (paneId === this._paneId) {
      this.keep(this._state.get());
      return;
    }
    this._paneId = paneId;
    const state = restoreTimer(settings.get('timerOfPane')?.[paneId]);
    const now = Date.now();
    this._chimedEndsAt = endToChime({ change: { now, state: state.countdown }, chimedEndsAt: undefined });
    this._state.set(state);
    this.prepareChime({ now, state: state.countdown });
  }

  /**
   * A countdown still under way after a reload chimes at its end, with no tap since: the audio is tried at once,
   * which Chrome allows an installed app. Refused, it starts on the next tap in the timer.
   */
  private prepareChime(change: TimerChange<CountdownState>): void {
    if (msToEnd(change) === undefined || !isSoundOn()) {
      return;
    }
    this.chime.unlock();
  }

  /**
   * A one-shot timeout at the countdown's end, beside the tick: after five minutes hidden, Chrome runs a page's
   * repeated timers once a minute, a single timeout on time. The tick also catches an end the timeout missed.
   */
  private scheduleEnd(): void {
    clearTimeout(this._endTimeout);
    const delay = msToEnd({ now: Date.now(), state: this._state.get().countdown });
    this._endTimeout = delay === undefined ? undefined : setTimeout(() => this.reachEnd(), delay);
  }

  /** The timeout at the end: the end drawn and chimed, or, fired a little early, set again. */
  private reachEnd(): void {
    this.tick();
    this.scheduleEnd();
  }

  /** The pane's timer goes with its app: closing the pane, or opening another app in it, asks nothing. */
  private forget(): void {
    const paneId = this._paneId;
    if (paneId === undefined) {
      return;
    }
    const { [paneId]: _forgotten, ...others } = settings.get('timerOfPane') ?? {};
    settings.set('timerOfPane', others);
  }

  /** A new state, drawn and kept with the pane. */
  private update(state: TimerState): void {
    this._state.set(state);
    this.keep(state);
  }

  private keep(state: TimerState): void {
    const paneId = this._paneId;
    if (paneId === undefined) {
      return;
    }
    settings.set('timerOfPane', { ...settings.get('timerOfPane'), [paneId]: state });
  }

  private changeMode(mode: TimerMode): void {
    this._isPickingMinutes.set(false);
    this.update({ ...this._state.get(), mode });
  }

  /** The sound turned on: a tap, so the audio can start now, ready for the end. */
  private changeSound(isOn: boolean): void {
    settings.set('timerSound', isOn);
    if (!isOn) {
      return;
    }
    this.chime.unlock();
  }

  /**
   * A countdown changed by a tap. The tap creates or resumes the audio: browsers keep it silent until a gesture
   * starts it, and the chime plays later, with no tap.
   */
  private changeCountdown(change: (change: TimerChange<CountdownState>) => CountdownState): void {
    this.chime.unlock();
    const state = this._state.get();
    this.update({ ...state, countdown: change({ now: Date.now(), state: state.countdown }) });
  }

  private changeStopwatch(change: (change: TimerChange<StopwatchState>) => StopwatchState): void {
    const state = this._state.get();
    this.update({ ...state, stopwatch: change({ now: Date.now(), state: state.stopwatch }) });
  }

  private startMinutes(minutes: number): void {
    this._isPickingMinutes.set(false);
    this.changeCountdown(({ now }) => startCountdown({ durationMs: minutes * MS_PER_MINUTE, now }));
  }

  private startCustom(): void {
    this.startMinutes(this._state.get().customMinutes);
  }

  private stepCustomMinutes(step: number): void {
    const state = this._state.get();
    this.update({ ...state, customMinutes: stepMinutes({ minutes: state.customMinutes, step }) });
  }

  private runCountdownPrimary(): void {
    const countdown = this._state.get().countdown;
    this.changeCountdown(COUNTDOWN_ACTION[countdownPhase({ now: Date.now(), state: countdown })]);
  }

  private runStopwatchPrimary(): void {
    const change = this._state.get().stopwatch.status === 'running' ? pauseStopwatch : startStopwatch;
    this.changeStopwatch(change);
  }

  /** Four times a second: the time, and the chime once the countdown has ended. */
  private tick(): void {
    const now = Date.now();
    this.drawTime(now);
    this.chimeAtEnd(now);
    this._refs.sound.checked.set(isSoundOn());
    if (countdownPhase({ now, state: this._state.get().countdown }) === this._drawnPhase) {
      return;
    }
    this.drawControls(now);
  }

  /**
   * The countdown has just ended: the chime, once, and the digits blink, unless motion is reduced. An end long past, as
   * in a page frozen or a Mac asleep, blinks with no sound.
   */
  private chimeAtEnd(now: number): void {
    const end = endToChime({ change: { now, state: this._state.get().countdown }, chimedEndsAt: this._chimedEndsAt });
    if (end === undefined) {
      return;
    }
    this._chimedEndsAt = end;
    this._refs.readout.classList.add('blink');
    if (!isSoundOn() || !isChimeOnTime({ endsAt: end, now })) {
      return;
    }
    this.chime.play();
  }

  private drawAll(): void {
    const now = Date.now();
    this._refs.readout.classList.remove('blink');
    this.drawMode();
    this.drawControls(now);
    this.drawTime(now);
    this.drawHeading();
    this.writeTexts();
  }

  private drawMode(): void {
    const { mode } = this._state.get();
    this._modes.forEach((button, each) => {
      button.setAttribute('aria-pressed', String(each === mode));
    });
    const panels: Readonly<Record<TimerMode, HTMLElement>> = {
      clock: this._refs.clockPanel,
      countdown: this._refs.countdownPanel,
      stopwatch: this._refs.stopwatchPanel,
    };
    TIMER_MODES.forEach((each) => {
      panels[each].hidden = each !== mode;
    });
  }

  /** The buttons, as the state allows them now. */
  private drawControls(now: number): void {
    const { countdown, customMinutes, stopwatch } = this._state.get();
    const phase = countdownPhase({ now, state: countdown });
    this._drawnPhase = phase;
    const isPicking = this._isPickingMinutes.get();
    const refs = this._refs;
    this.drawPrimary({
      button: refs.countdownPrimary,
      icon: refs.countdownPrimaryIcon,
      primary: COUNTDOWN_PRIMARY[phase],
    });
    this.drawPrimary({
      button: refs.stopwatchPrimary,
      icon: refs.stopwatchPrimaryIcon,
      primary: STOPWATCH_PRIMARY[stopwatch.status],
    });
    refs.addMinute.disabled.set(!canAddMinute({ now, state: countdown }));
    refs.restart.disabled.set(phase === 'idle');
    refs.reset.disabled.set(stopwatch.status === 'idle');
    refs.countdownActions.hidden = isPicking;
    refs.stepper.hidden = !isPicking;
    refs.other.setAttribute('aria-expanded', String(isPicking));
    this._presets.forEach((button, minutes) => {
      button.setAttribute('aria-pressed', String(!isPicking && countdown.durationMs === minutes * MS_PER_MINUTE));
    });
    refs.decrease.disabled.set(customMinutes <= TIMER_MINUTES.min);
    refs.increase.disabled.set(customMinutes >= TIMER_MINUTES.max);
    refs.readout.classList.toggle('ended', phase === 'ended');
    writeText(refs.countdownCaption, this.countdownCaption(phase));
    refs.sound.checked.set(isSoundOn());
  }

  private drawPrimary({
    button,
    icon,
    primary,
  }: {
    readonly button: JlButton;
    readonly icon: JlIcon;
    readonly primary: PrimaryAction;
  }): void {
    icon.name.set(primary.icon);
    this.nameButton(button, i18n.t(primary.labelKey));
    button.disabled.set(primary.disabled);
  }

  /** The digits and the ring, read from the times kept. */
  private drawTime(now: number): void {
    const { countdown, stopwatch } = this._state.get();
    const refs = this._refs;
    const fraction = ringFraction({ now, state: countdown });
    writeText(refs.countdownDigits, formatCountdown(remainingMs({ now, state: countdown })));
    refs.ring.style.setProperty('--arc-length', String(fraction * RING_LENGTH));
    refs.ring.style.setProperty('--ring-length', String(RING_LENGTH));
    refs.ring.classList.toggle('empty', fraction <= 0);
    writeText(refs.stopwatchDigits, formatElapsed(elapsedMs({ now, state: stopwatch })));
    writeText(refs.clockDigits, formatClock(new Date(now)));
  }

  /** Under the digits: the whole duration, or that the time is up. */
  private countdownCaption(phase: CountdownPhase): string {
    return phase === 'ended'
      ? i18n.t('apps.timer.ended')
      : i18n.t('apps.timer.of', { count: minutesOf(this._state.get().countdown.durationMs) });
  }

  /** The pane's header: the mode, and the countdown's duration. */
  private drawHeading(): void {
    const { countdown, mode } = this._state.get();
    const name = i18n.t(MODE_LABEL_KEY[mode]);
    this.appContext?.showHeading({
      action: undefined,
      drawsOwnBar: false,
      status: '',
      subject:
        mode === 'countdown'
          ? i18n.t('apps.timer.heading', { minutes: minutesOf(countdown.durationMs), mode: name })
          : name,
    });
  }

  private writeTexts(): void {
    const refs = this._refs;
    refs.modes.setAttribute('aria-label', i18n.t('apps.timer.modes.label'));
    refs.presets.setAttribute('aria-label', i18n.t('apps.timer.presets.label'));
    this._modes.forEach((button, mode) => {
      writeText(button, i18n.t(MODE_LABEL_KEY[mode]));
    });
    this._presets.forEach((button, minutes) => {
      const isFirst = minutes === TIMER_PRESET_MINUTES[0];
      writeText(button, isFirst ? i18n.t('apps.timer.presets.first', { minutes }) : String(minutes));
      button.setAttribute('aria-label', i18n.t('apps.timer.presets.minutes', { count: minutes }));
    });
    writeText(refs.other, i18n.t('apps.timer.presets.other'));
    refs.other.title = i18n.t('apps.timer.presets.otherHint');
    this.nameButton(refs.addMinute, i18n.t('apps.timer.addMinute'));
    this.nameButton(refs.restart, i18n.t('apps.timer.restart'));
    this.nameButton(refs.reset, i18n.t('apps.timer.reset'));
    this.nameButton(refs.startCustom, i18n.t('apps.timer.custom.start'));
    this.nameButton(refs.decrease, i18n.t('apps.timer.custom.decrease'));
    this.nameButton(refs.increase, i18n.t('apps.timer.custom.increase'));
    refs.customMinutes.setAttribute('aria-label', i18n.t('apps.timer.custom.label'));
    writeText(refs.customMinutes, i18n.t('apps.timer.custom.minutes', { minutes: this._state.get().customMinutes }));
    refs.sound.label.set(i18n.t('apps.timer.sound'));
  }

  /** A big button's name: shown, or read alone where a narrow pane shows its icon only, and its tooltip. */
  private nameButton(button: JlButton, name: string): void {
    writeText(button.querySelector('.name') ?? button, name);
    button.hint.set(name);
  }

  // The modes and the durations are native toggles, as the dock's tools are: jl-button has no pressed state, and
  // jl-segmented's thumb is white, where the chosen one is black, as in the dock.
  private createMode(mode: TimerMode): HTMLButtonElement {
    const button: HTMLButtonElement = (
      <button class="toggle mode" type="button" onclick={() => this.changeMode(mode)} />
    );
    this._modes.set(mode, button);
    return button;
  }

  /** A duration starts at once: one tap, nothing to confirm. */
  private createPreset(minutes: number): HTMLButtonElement {
    const button: HTMLButtonElement = (
      <button class="toggle preset" type="button" onclick={() => this.startMinutes(minutes)} />
    );
    this._presets.set(minutes, button);
    return button;
  }
}

WbTimerApp.register();
