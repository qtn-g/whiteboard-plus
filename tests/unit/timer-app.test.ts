import { Jadis } from '@jadis/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MS_PER_MINUTE, MS_PER_SECOND, TIMER_TICK_MS } from '../../src/apps/timer/timer.constants';
import { WbTimerApp } from '../../src/apps/timer/timer-app';
import { i18n } from '../../src/i18n/i18n';
import { boards } from '../../src/services/boards/boards.service';
import { layout } from '../../src/services/layout/layout.service';
import { screenShare } from '../../src/services/screen-share/screen-share.service';
import { settings } from '../../src/services/settings/settings.service';
import { worksheets } from '../../src/services/worksheets/worksheets.service';

import type { JlButton, JlSwitch } from '@syware/jlib';
import type { PaneHeading } from '../../src/types/app.types';
import type { TimerChime, TimerState } from '../../src/types/timer.types';

const PANE_ID = 'pane-1';

const START = new Date(2026, 11, 17, 9, 5, 0).getTime();

const minutes = (count: number): number => count * MS_PER_MINUTE;

interface Rendered {
  readonly app: WbTimerApp;
  readonly headings: PaneHeading[];
  readonly chime: { readonly play: ReturnType<typeof vi.fn>; readonly unlock: ReturnType<typeof vi.fn> };
}

const render = async (): Promise<Rendered> => {
  const headings: PaneHeading[] = [];
  const chime = { play: vi.fn(), unlock: vi.fn() };
  const app = new WbTimerApp();
  app.chime = chime satisfies TimerChime;
  app.appContext = {
    boards,
    layout,
    offerInk: () => undefined,
    paneId: PANE_ID,
    screenShare,
    showHeading: (heading) => headings.push(heading),
    worksheets,
  };
  document.body.append(app);
  // Jadis connects in a timeout, which the clock below fakes.
  await vi.advanceTimersByTimeAsync(0);
  await Jadis.settled();
  return { app, chime, headings };
};

const part = <T extends Element = HTMLElement>(app: WbTimerApp, selector: string): T => {
  const element = app.shadowRoot?.querySelector<T>(selector);
  if (!element) {
    throw new Error(`No ${selector} in the timer.`);
  }
  return element;
};

const text = (app: WbTimerApp, selector: string): string => part(app, selector).textContent ?? '';

/** A big button's name, as it shows and as it is read. */
const nameOf = (button: JlButton): string => button.querySelector('.name')?.textContent ?? '';

const press = (app: WbTimerApp, selector: string): void => {
  part<JlButton>(app, selector).events.emit('press');
};

const tap = (app: WbTimerApp, name: string): void => {
  const button = [...(app.shadowRoot?.querySelectorAll<HTMLButtonElement>('button.toggle') ?? [])].find(
    (each) => each.textContent === name || each.getAttribute('aria-label') === name,
  );
  if (!button) {
    throw new Error(`No "${name}" toggle in the timer.`);
  }
  button.click();
};

/** Time passes, the ticks with it. */
const pass = (ms: number): void => {
  vi.advanceTimersByTime(ms);
};

/** Time passes with no tick, as in a background tab the browser slows, then the tab shows again. */
const passInBackground = (ms: number): void => {
  vi.setSystemTime(Date.now() + ms);
  document.dispatchEvent(new Event('visibilitychange'));
};

const lastHeading = (headings: readonly PaneHeading[]): string | undefined => headings.at(-1)?.subject;

const kept = (): TimerState | undefined => settings.get('timerOfPane')?.[PANE_ID];

const digits = (app: WbTimerApp): string => text(app, '.countdown .digits');

const caption = (app: WbTimerApp): string => text(app, '.countdown .caption');

describe('wb-timer-app', () => {
  beforeEach(() => {
    // Jadis waits on real tasks: only the clock, the ticks and the timeouts are faked.
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] });
    vi.setSystemTime(START);
    settings.set('timerOfPane', {});
    settings.set('timerSound', true);
  });

  afterEach(async () => {
    document.body.replaceChildren();
    vi.useRealTimers();
    await i18n.setLocale('fr');
  });

  it('opens on a countdown not started, its rail of modes and its durations', async () => {
    const { app, headings } = await render();

    expect([...(app.shadowRoot?.querySelectorAll('.modes .toggle') ?? [])].map((mode) => mode.textContent)).toEqual([
      'Minuteur',
      'Chronomètre',
      'Horloge',
    ]);
    expect(
      [...(app.shadowRoot?.querySelectorAll('.presets .toggle') ?? [])].map((preset) => preset.textContent),
    ).toEqual(['1 min', '3', '5', '10', '15', '20', 'Autre']);
    expect([digits(app), caption(app)]).toEqual(['5:00', 'sur 5 minutes']);
    expect(nameOf(part(app, '.countdown .primary'))).toBe('Démarrer');
    expect(part<JlButton>(app, '.restart').disabled.get()).toBe(true);
    expect(lastHeading(headings)).toBe('Minuteur · 5 min');
  });

  it('starts a duration at once from its preset, and keeps it with the pane', async () => {
    const { app, chime, headings } = await render();

    tap(app, '10 minutes');

    expect([digits(app), caption(app)]).toEqual(['10:00', 'sur 10 minutes']);
    expect(part(app, '[aria-label="10 minutes"]').getAttribute('aria-pressed')).toBe('true');
    expect(nameOf(part(app, '.countdown .primary'))).toBe('Pause');
    expect(lastHeading(headings)).toBe('Minuteur · 10 min');
    expect(chime.unlock).toHaveBeenCalled();
    expect(kept()?.countdown).toEqual({ durationMs: minutes(10), endsAt: START + minutes(10), status: 'running' });

    pass(minutes(1) + 28 * MS_PER_SECOND);
    expect(digits(app)).toBe('8:32');
  });

  it('shows the right time after two minutes in a background tab with no tick', async () => {
    const { app } = await render();
    tap(app, '10 minutes');

    passInBackground(minutes(2));

    expect(digits(app)).toBe('8:00');
    expect(part(app, '.ring').style.getPropertyValue('--arc-length')).not.toBe('');
  });

  it('pauses, resumes, adds a minute and starts again', async () => {
    const { app, headings } = await render();
    tap(app, '10 minutes');
    pass(minutes(2));

    press(app, '.countdown .primary');
    pass(minutes(5));
    expect([digits(app), nameOf(part(app, '.countdown .primary'))]).toEqual(['8:00', 'Reprendre']);

    press(app, '.countdown .primary');
    pass(minutes(1));
    expect([digits(app), nameOf(part(app, '.countdown .primary'))]).toEqual(['7:00', 'Pause']);

    press(app, '.add-minute');
    expect([digits(app), caption(app), lastHeading(headings)]).toEqual(['8:00', 'sur 11 minutes', 'Minuteur · 11 min']);
    expect(part(app, '[aria-label="10 minutes"]').getAttribute('aria-pressed')).toBe('false');

    press(app, '.restart');
    expect([digits(app), caption(app)]).toEqual(['11:00', 'sur 11 minutes']);
  });

  it('says the time is up at the end, chimes once, and waits for a new start', async () => {
    const { app, chime } = await render();
    tap(app, '1 minute');

    pass(minutes(1) - TIMER_TICK_MS);
    expect(chime.play).not.toHaveBeenCalled();
    pass(TIMER_TICK_MS);

    expect([digits(app), caption(app)]).toEqual(['0:00', 'Temps écoulé']);
    expect(part(app, '.ring').classList.contains('empty')).toBe(true);
    expect(part<JlButton>(app, '.countdown .primary').disabled.get()).toBe(true);
    expect(chime.play).toHaveBeenCalledTimes(1);

    pass(minutes(3));
    expect(chime.play).toHaveBeenCalledTimes(1);
    expect(caption(app)).toBe('Temps écoulé');

    // "+1 min" after the end: a fresh minute.
    press(app, '.add-minute');
    expect([digits(app), caption(app)]).toEqual(['1:00', 'sur 1 minute']);
  });

  it('chimes on time at the end when the ticks come late, as in a hidden tab', async () => {
    const { app, chime } = await render();
    // Off the ticks' beat: no tick falls on the end itself.
    pass(TIMER_TICK_MS / 2);
    tap(app, '1 minute');

    pass(minutes(1) - 1);
    expect(chime.play).not.toHaveBeenCalled();
    pass(1);

    expect(chime.play).toHaveBeenCalledTimes(1);
    expect(caption(app)).toBe('Temps écoulé');
  });

  it('shows an end long past with no chime, as after a page frozen or a Mac asleep', async () => {
    const { app, chime } = await render();
    tap(app, '1 minute');

    passInBackground(minutes(3));
    pass(minutes(1));

    expect(caption(app)).toBe('Temps écoulé');
    expect(chime.play).not.toHaveBeenCalled();
  });

  it('starts the audio on any tap in the timer, and when the sound turns on', async () => {
    const { app, chime } = await render();

    part(app, '.clock').dispatchEvent(new Event('pointerup', { bubbles: true, composed: true }));
    expect(chime.unlock).toHaveBeenCalledTimes(1);

    const sound = part<JlSwitch>(app, '.sound');
    sound.events.emit('change', false);
    expect(chime.unlock).toHaveBeenCalledTimes(1);
    sound.events.emit('change', true);
    expect(chime.unlock).toHaveBeenCalledTimes(2);
  });

  it('stays silent with the sound off, and remembers it', async () => {
    const { app, chime } = await render();
    const sound = part<JlSwitch>(app, '.sound');
    expect([sound.checked.get(), sound.label.get()]).toEqual([true, 'Son']);

    sound.events.emit('change', false);
    tap(app, '1 minute');
    pass(minutes(2));

    expect(settings.get('timerSound')).toBe(false);
    expect(caption(app)).toBe('Temps écoulé');
    expect(chime.play).not.toHaveBeenCalled();
  });

  it('keeps a countdown running, and chiming, while another mode shows', async () => {
    const { app, chime, headings } = await render();
    tap(app, '3 minutes');
    tap(app, 'Horloge');

    expect([part(app, '.countdown').hidden, part(app, '.clock').hidden]).toEqual([true, false]);
    expect(text(app, '.clock .digits')).toBe('09:05');
    expect(lastHeading(headings)).toBe('Horloge');

    pass(minutes(3));
    expect(chime.play).toHaveBeenCalledTimes(1);
    expect(text(app, '.clock .digits')).toBe('09:08');

    tap(app, 'Minuteur');
    expect(caption(app)).toBe('Temps écoulé');
  });

  it('sets any number of minutes with − and +, from 1 to 99, then starts it', async () => {
    const { app } = await render();

    tap(app, 'Autre');
    expect([part(app, '.stepper').hidden, part(app, '.countdown .controls').hidden]).toEqual([false, true]);
    expect(text(app, '.custom-minutes')).toBe('5 min');

    press(app, '.increase');
    press(app, '.increase');
    expect(text(app, '.custom-minutes')).toBe('7 min');
    press(app, '.start-custom');

    expect([digits(app), caption(app)]).toEqual(['7:00', 'sur 7 minutes']);
    expect(part(app, '.stepper').hidden).toBe(true);
    expect(kept()?.customMinutes).toBe(7);

    tap(app, 'Autre');
    Array.from({ length: 10 }).forEach(() => {
      press(app, '.decrease');
    });
    expect(text(app, '.custom-minutes')).toBe('1 min');
    expect(part<JlButton>(app, '.decrease').disabled.get()).toBe(true);
  });

  it('runs a stopwatch: start, pause, reset, and hours after an hour', async () => {
    const { app, headings } = await render();
    tap(app, 'Chronomètre');
    expect([text(app, '.stopwatch .digits'), lastHeading(headings)]).toEqual(['0:00', 'Chronomètre']);

    press(app, '.stopwatch .primary');
    pass(65 * MS_PER_SECOND);
    expect(text(app, '.stopwatch .digits')).toBe('1:05');

    press(app, '.stopwatch .primary');
    pass(minutes(5));
    expect([text(app, '.stopwatch .digits'), nameOf(part(app, '.stopwatch .primary'))]).toEqual(['1:05', 'Reprendre']);

    press(app, '.stopwatch .primary');
    passInBackground(minutes(60));
    expect(text(app, '.stopwatch .digits')).toBe('1:01:05');

    press(app, '.reset');
    expect(text(app, '.stopwatch .digits')).toBe('0:00');
  });

  it('shows a running countdown again after a reload', async () => {
    settings.set('timerOfPane', {
      [PANE_ID]: {
        countdown: { durationMs: minutes(10), endsAt: START + minutes(4), status: 'running' },
        customMinutes: 5,
        mode: 'countdown',
        stopwatch: { status: 'idle' },
      },
    });

    const { app, chime } = await render();

    expect([digits(app), caption(app)]).toEqual(['4:00', 'sur 10 minutes']);
    // No tap since the reload: the audio is tried at once.
    expect(chime.unlock).toHaveBeenCalled();
    pass(minutes(4));
    expect(chime.play).toHaveBeenCalledTimes(1);
  });

  it('shows a countdown that ended while the app was closed as ended, with no chime', async () => {
    settings.set('timerOfPane', {
      [PANE_ID]: {
        countdown: { durationMs: minutes(10), endsAt: START - minutes(1), status: 'running' },
        customMinutes: 5,
        mode: 'countdown',
        stopwatch: { status: 'idle' },
      },
    });

    const { app, chime } = await render();
    pass(minutes(1));

    expect([digits(app), caption(app)]).toEqual(['0:00', 'Temps écoulé']);
    expect(chime.play).not.toHaveBeenCalled();
  });

  it('keeps its timer when its pane moves, as in a swap or a split', async () => {
    const { app } = await render();
    tap(app, '10 minutes');
    const otherSlot = document.body.appendChild(document.createElement('div'));

    otherSlot.append(app);
    await Jadis.settled();
    pass(minutes(2));

    expect(digits(app)).toBe('8:00');
    expect(kept()?.countdown.status).toBe('running');
  });

  it('forgets its timer when its pane closes', async () => {
    const { app } = await render();
    tap(app, '5 minutes');
    expect(kept()).toBeDefined();

    app.remove();
    await Jadis.settled();

    expect(kept()).toBeUndefined();
  });

  it('speaks German, without a reload', async () => {
    const { app, headings } = await render();
    tap(app, '10 minutes');
    press(app, '.countdown .primary');

    await i18n.setLocale('de');

    expect([...(app.shadowRoot?.querySelectorAll('.modes .toggle') ?? [])].map((mode) => mode.textContent)).toEqual([
      'Timer',
      'Stoppuhr',
      'Uhr',
    ]);
    expect([caption(app), nameOf(part(app, '.countdown .primary')), lastHeading(headings)]).toEqual([
      'von 10 Minuten',
      'Fortsetzen',
      'Timer · 10 Min.',
    ]);
    expect([nameOf(part(app, '.restart')), nameOf(part(app, '.add-minute'))]).toEqual(['Neu starten', '+1 Min.']);
    expect(text(app, '.presets .other')).toBe('Andere');
    expect(part<JlSwitch>(app, '.sound').label.get()).toBe('Ton');

    press(app, '.countdown .primary');
    pass(minutes(11));
    expect(caption(app)).toBe('Zeit abgelaufen');

    tap(app, 'Stoppuhr');
    expect([lastHeading(headings), nameOf(part(app, '.stopwatch .primary')), nameOf(part(app, '.reset'))]).toEqual([
      'Stoppuhr',
      'Starten',
      'Zurücksetzen',
    ]);
  });
});
