import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DEFAULT_TIMER_STATE, MS_PER_MINUTE, MS_PER_SECOND } from '../../src/apps/timer/timer.constants';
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
} from '../../src/apps/timer/timer.rules';
import { isTimerState } from '../../src/services/storage/settings.guards';

import type { CountdownState, TimerState } from '../../src/types/timer.types';

const START = new Date(2026, 11, 17, 9, 5, 0).getTime();

const minutes = (count: number): number => count * MS_PER_MINUTE;

/** Lets the clock run, as the browser's own time does, with no tick counted. */
const wait = (ms: number): number => {
  vi.advanceTimersByTime(ms);
  return Date.now();
};

const tenMinutes = (): CountdownState => startCountdown({ durationMs: minutes(10), now: Date.now() });

describe('timer rules', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(START);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('countdown', () => {
    it('reads the time left from its end time, rounded up to the second', () => {
      const state = tenMinutes();

      expect(formatCountdown(remainingMs({ now: Date.now(), state }))).toBe('10:00');
      expect(formatCountdown(remainingMs({ now: wait(1), state }))).toBe('10:00');
      expect(formatCountdown(remainingMs({ now: wait(minutes(4) + 28 * MS_PER_SECOND - 1), state }))).toBe('5:32');
      expect(countdownPhase({ now: Date.now(), state })).toBe('running');
    });

    it('shows 0:00 only at the end, and has ended from then on', () => {
      const state = tenMinutes();

      expect(formatCountdown(remainingMs({ now: wait(minutes(10) - 1), state }))).toBe('0:01');
      expect(countdownPhase({ now: Date.now(), state })).toBe('running');
      expect(formatCountdown(remainingMs({ now: wait(1), state }))).toBe('0:00');
      expect(countdownPhase({ now: Date.now(), state })).toBe('ended');
      expect(remainingMs({ now: wait(minutes(5)), state })).toBe(0);
      expect(ringFraction({ now: Date.now(), state })).toBe(0);
    });

    it('stays right however late the next tick comes, as in a slowed background tab', () => {
      const state = tenMinutes();

      // Two minutes with no tick at all: the time comes from the end time, not from ticks counted.
      expect(formatCountdown(remainingMs({ now: wait(minutes(2)), state }))).toBe('8:00');
      expect(ringFraction({ now: Date.now(), state })).toBeCloseTo(0.8);
    });

    it('keeps what is left while paused, and resumes from it', () => {
      const started = tenMinutes();
      const paused = pauseCountdown({ now: wait(minutes(2)), state: started });
      expect(paused).toEqual({ durationMs: minutes(10), remainingMs: minutes(8), status: 'paused' });

      expect(remainingMs({ now: wait(minutes(5)), state: paused })).toBe(minutes(8));

      const resumed = resumeCountdown({ now: Date.now(), state: paused });
      expect(resumed).toEqual({ durationMs: minutes(10), endsAt: Date.now() + minutes(8), status: 'running' });
      expect(formatCountdown(remainingMs({ now: wait(minutes(3)), state: resumed }))).toBe('5:00');
    });

    it('never keeps more left than the whole, when the wall clock was set back', () => {
      const state = tenMinutes();
      vi.setSystemTime(Date.now() - minutes(3));

      expect(pauseCountdown({ now: Date.now(), state })).toEqual({
        durationMs: minutes(10),
        remainingMs: minutes(10),
        status: 'paused',
      });
    });

    it('says how long until the end, only while it runs', () => {
      const state = tenMinutes();

      expect(msToEnd({ now: wait(minutes(4)), state })).toBe(minutes(6));
      expect(msToEnd({ now: wait(minutes(6)), state })).toBeUndefined();
      expect(msToEnd({ now: Date.now(), state: pauseCountdown({ now: Date.now(), state: tenMinutes() }) })).toBe(
        undefined,
      );
      expect(msToEnd({ now: Date.now(), state: DEFAULT_TIMER_STATE.countdown })).toBeUndefined();
    });

    it('chimes up to a minute after the end, and no later', () => {
      const endsAt = Date.now();

      expect(isChimeOnTime({ endsAt, now: endsAt + minutes(1) })).toBe(true);
      expect(isChimeOnTime({ endsAt, now: endsAt + minutes(1) + 1 })).toBe(false);
    });

    it('does not pause what has ended, nor resume what runs', () => {
      const state = tenMinutes();
      const now = wait(minutes(11));

      expect(pauseCountdown({ now, state })).toBe(state);
      expect(resumeCountdown({ now, state })).toBe(state);
    });

    it('adds a minute to the time left and to the whole, running, paused or not started', () => {
      const started = tenMinutes();
      const running = addMinute({ now: wait(minutes(2)), state: started });
      expect(running).toMatchObject({ durationMs: minutes(11), status: 'running' });
      expect(remainingMs({ now: Date.now(), state: running })).toBe(minutes(9));

      const paused = addMinute({ now: Date.now(), state: pauseCountdown({ now: Date.now(), state: running }) });
      expect(paused).toEqual({ durationMs: minutes(12), remainingMs: minutes(10), status: 'paused' });

      expect(addMinute({ now: Date.now(), state: DEFAULT_TIMER_STATE.countdown })).toEqual({
        durationMs: minutes(6),
        status: 'idle',
      });
    });

    it('starts a fresh minute when "+1 min" comes after the end', () => {
      const ended = tenMinutes();
      const now = wait(minutes(12));

      expect(addMinute({ now, state: ended })).toEqual({
        durationMs: minutes(1),
        endsAt: now + minutes(1),
        status: 'running',
      });
    });

    it('stops adding at 99 minutes', () => {
      const longest = startCountdown({ durationMs: minutes(99), now: Date.now() });

      expect(canAddMinute({ now: Date.now(), state: longest })).toBe(false);
      expect(addMinute({ now: Date.now(), state: longest })).toBe(longest);
    });

    it('starts the same duration again from its beginning', () => {
      const started = tenMinutes();
      const restarted = restartCountdown({ now: wait(minutes(4)), state: started });

      expect(restarted).toEqual({ durationMs: minutes(10), endsAt: Date.now() + minutes(10), status: 'running' });
    });

    it('chimes once for each end, and never for an end already past when the pane opens', () => {
      const state = tenMinutes();
      const endsAt = Date.now() + minutes(10);

      expect(endToChime({ change: { now: wait(minutes(9)), state }, chimedEndsAt: undefined })).toBeUndefined();
      expect(endToChime({ change: { now: wait(minutes(1)), state }, chimedEndsAt: undefined })).toBe(endsAt);
      expect(endToChime({ change: { now: wait(MS_PER_SECOND), state }, chimedEndsAt: endsAt })).toBeUndefined();
    });
  });

  describe('stopwatch', () => {
    it('counts from its start time, pauses, resumes and resets', () => {
      const running = startStopwatch({ now: Date.now(), state: resetStopwatch() });
      expect(formatElapsed(elapsedMs({ now: wait(65 * MS_PER_SECOND), state: running }))).toBe('1:05');

      const paused = pauseStopwatch({ now: Date.now(), state: running });
      expect(formatElapsed(elapsedMs({ now: wait(minutes(3)), state: paused }))).toBe('1:05');

      const resumed = startStopwatch({ now: Date.now(), state: paused });
      expect(formatElapsed(elapsedMs({ now: wait(10 * MS_PER_SECOND), state: resumed }))).toBe('1:15');
      expect(resetStopwatch()).toEqual({ status: 'idle' });
    });

    it('shows hours once past an hour', () => {
      expect(formatElapsed(59 * MS_PER_SECOND + 999)).toBe('0:59');
      expect(formatElapsed(minutes(60))).toBe('1:00:00');
      expect(formatElapsed(minutes(62) + 5 * MS_PER_SECOND)).toBe('1:02:05');
    });
  });

  it('writes the time of day in 24 hours, hours and minutes', () => {
    expect(formatClock(new Date(START))).toBe('09:05');
    expect(formatClock(new Date(2026, 11, 17, 23, 59, 59))).toBe('23:59');
  });

  it('steps the chosen minutes from 1 to 99', () => {
    expect(stepMinutes({ minutes: 5, step: 1 })).toBe(6);
    expect(stepMinutes({ minutes: 1, step: -1 })).toBe(1);
    expect(stepMinutes({ minutes: 99, step: 1 })).toBe(99);
  });

  it('opens on a countdown not started when nothing was kept', () => {
    expect(restoreTimer(undefined)).toEqual(DEFAULT_TIMER_STATE);
    expect(formatCountdown(remainingMs({ now: Date.now(), state: DEFAULT_TIMER_STATE.countdown }))).toBe('5:00');
  });

  it('shows the right time after a reload, from what the settings kept', () => {
    const kept: TimerState = { ...DEFAULT_TIMER_STATE, countdown: tenMinutes() };
    // What the database gives back after a reload: the same values, read again.
    const read: unknown = JSON.parse(JSON.stringify(kept));
    wait(minutes(3));

    expect(isTimerState(read)).toBe(true);
    const restored = restoreTimer(isTimerState(read) ? read : undefined);
    expect(formatCountdown(remainingMs({ now: Date.now(), state: restored.countdown }))).toBe('7:00');
  });
});

describe('the timer setting guard', () => {
  const RUNNING: TimerState = {
    countdown: { durationMs: minutes(10), endsAt: START + minutes(10), status: 'running' },
    customMinutes: 7,
    mode: 'stopwatch',
    stopwatch: { startedAt: START, status: 'running' },
  };

  it('accepts a timer as the app keeps it', () => {
    expect(isTimerState(DEFAULT_TIMER_STATE)).toBe(true);
    expect(isTimerState(RUNNING)).toBe(true);
    expect(
      isTimerState({
        ...RUNNING,
        countdown: { durationMs: minutes(3), remainingMs: minutes(2), status: 'paused' },
        stopwatch: { elapsedMs: 1234, status: 'paused' },
      }),
    ).toBe(true);
  });

  it.each([
    ['a mode the app does not have', { ...RUNNING, mode: 'alarm' }],
    ['no minutes', { ...RUNNING, countdown: { durationMs: 0, status: 'idle' } }],
    ['more than 99 minutes', { ...RUNNING, countdown: { durationMs: minutes(100), status: 'idle' } }],
    ['part of a minute', { ...RUNNING, countdown: { durationMs: minutes(2.5), status: 'idle' } }],
    ['no end time', { ...RUNNING, countdown: { durationMs: minutes(10), endsAt: Number.NaN, status: 'running' } }],
    [
      'more left than the whole',
      { ...RUNNING, countdown: { durationMs: minutes(1), remainingMs: minutes(2), status: 'paused' } },
    ],
    ['a status it does not have', { ...RUNNING, countdown: { durationMs: minutes(1), status: 'toString' } }],
    ['a stopwatch with no start', { ...RUNNING, stopwatch: { status: 'running' } }],
    ['a stopwatch counting back', { ...RUNNING, stopwatch: { elapsedMs: -1, status: 'paused' } }],
    ['no stopwatch', { ...RUNNING, stopwatch: undefined }],
    ['a stepper on 0', { ...RUNNING, customMinutes: 0 }],
    ['a text', 'running'],
  ])('refuses %s', (_, value) => {
    expect(isTimerState(value)).toBe(false);
  });
});
