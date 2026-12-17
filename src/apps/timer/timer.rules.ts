import {
  DEFAULT_TIMER_STATE,
  MINUTES_PER_HOUR,
  MS_PER_MINUTE,
  MS_PER_SECOND,
  SECONDS_PER_MINUTE,
  TIMER_ADDED_MS,
  TIMER_CHIME_LATE_MS,
  TIMER_MINUTES,
} from './timer.constants';

import type { CountdownPhase, CountdownState, StopwatchState, TimerChange, TimerState } from '../../types/timer.types';

// Pure rules: each takes a state and the time, and gives the next state or what to show. Time is always read from
// the end or start time kept, never counted in ticks.

const TWO_DIGITS = 2;

const pad = (value: number): string => String(value).padStart(TWO_DIGITS, '0');

/** A whole number of minutes a countdown can last. */
export const clampMinutes = (minutes: number): number =>
  Math.min(TIMER_MINUTES.max, Math.max(TIMER_MINUTES.min, Math.round(minutes)));

/** The −/+ stepper: one minute more or less, from 1 to 99. */
export const stepMinutes = ({ minutes, step }: { readonly minutes: number; readonly step: number }): number =>
  clampMinutes(minutes + step);

export const minutesOf = (durationMs: number): number => Math.round(durationMs / MS_PER_MINUTE);

/** The time left, in milliseconds: the whole duration before it starts, none once it has ended. */
export const remainingMs = ({ state, now }: TimerChange<CountdownState>): number => {
  const remaining: Readonly<Record<CountdownState['status'], () => number>> = {
    idle: () => state.durationMs,
    paused: () => (state.status === 'paused' ? state.remainingMs : 0),
    running: () => (state.status === 'running' ? Math.max(0, state.endsAt - now) : 0),
  };
  return remaining[state.status]();
};

export const countdownPhase = ({ state, now }: TimerChange<CountdownState>): CountdownPhase =>
  state.status === 'running' && state.endsAt <= now ? 'ended' : state.status;

/** How much of the ring is left, from 1 at the start to 0 at the end. */
export const ringFraction = (change: TimerChange<CountdownState>): number =>
  change.state.durationMs > 0 ? remainingMs(change) / change.state.durationMs : 0;

export const startCountdown = ({
  durationMs,
  now,
}: {
  readonly durationMs: number;
  readonly now: number;
}): CountdownState => ({ durationMs, endsAt: now + durationMs, status: 'running' });

/** The duration started again from its beginning. */
export const restartCountdown = ({ state, now }: TimerChange<CountdownState>): CountdownState =>
  startCountdown({ durationMs: state.durationMs, now });

/**
 * Paused: what is left is kept, and no end time runs. Only a countdown under way pauses. What is left never exceeds the
 * duration, even when the wall clock was set back while it ran.
 */
export const pauseCountdown = (change: TimerChange<CountdownState>): CountdownState =>
  countdownPhase(change) === 'running'
    ? {
        durationMs: change.state.durationMs,
        remainingMs: Math.min(change.state.durationMs, remainingMs(change)),
        status: 'paused',
      }
    : change.state;

/** Resumed: a new end time, as far away as what was left. */
export const resumeCountdown = ({ state, now }: TimerChange<CountdownState>): CountdownState =>
  state.status === 'paused'
    ? { durationMs: state.durationMs, endsAt: now + state.remainingMs, status: 'running' }
    : state;

/** How long until a countdown under way ends, in milliseconds. None when it is not under way. */
export const msToEnd = ({ state, now }: TimerChange<CountdownState>): number | undefined =>
  state.status === 'running' && state.endsAt > now ? state.endsAt - now : undefined;

/** Whether "+1 min" still fits under the longest duration: an ended countdown always takes it, as a new one. */
export const canAddMinute = (change: TimerChange<CountdownState>): boolean =>
  countdownPhase(change) === 'ended' || change.state.durationMs + TIMER_ADDED_MS <= TIMER_MINUTES.max * MS_PER_MINUTE;

const ADD_MINUTE: Readonly<Record<CountdownPhase, (change: TimerChange<CountdownState>) => CountdownState>> = {
  // After the end, a fresh minute.
  ended: ({ now }) => startCountdown({ durationMs: TIMER_ADDED_MS, now }),
  idle: ({ state }) => ({ ...state, durationMs: state.durationMs + TIMER_ADDED_MS }),
  paused: ({ state }) =>
    state.status === 'paused'
      ? { ...state, durationMs: state.durationMs + TIMER_ADDED_MS, remainingMs: state.remainingMs + TIMER_ADDED_MS }
      : state,
  running: ({ state }) =>
    state.status === 'running'
      ? { ...state, durationMs: state.durationMs + TIMER_ADDED_MS, endsAt: state.endsAt + TIMER_ADDED_MS }
      : state,
};

/** One minute more: the time left and the whole duration both grow. */
export const addMinute = (change: TimerChange<CountdownState>): CountdownState =>
  canAddMinute(change) ? ADD_MINUTE[countdownPhase(change)](change) : change.state;

/** The countdown's digits: whole seconds rounded up, so a 10-minute start reads 10:00 and 0:00 shows at the end. */
export const formatCountdown = (ms: number): string => {
  const seconds = Math.ceil(Math.max(0, ms) / MS_PER_SECOND);
  return `${Math.floor(seconds / SECONDS_PER_MINUTE)}:${pad(seconds % SECONDS_PER_MINUTE)}`;
};

export const elapsedMs = ({ state, now }: TimerChange<StopwatchState>): number => {
  const elapsed: Readonly<Record<StopwatchState['status'], () => number>> = {
    idle: () => 0,
    paused: () => (state.status === 'paused' ? state.elapsedMs : 0),
    running: () => (state.status === 'running' ? Math.max(0, now - state.startedAt) : 0),
  };
  return elapsed[state.status]();
};

/** Started, or resumed: counted from a start time set back by what was counted already. */
export const startStopwatch = (change: TimerChange<StopwatchState>): StopwatchState =>
  change.state.status === 'running' ? change.state : { startedAt: change.now - elapsedMs(change), status: 'running' };

export const pauseStopwatch = (change: TimerChange<StopwatchState>): StopwatchState =>
  change.state.status === 'running' ? { elapsedMs: elapsedMs(change), status: 'paused' } : change.state;

export const resetStopwatch = (): StopwatchState => ({ status: 'idle' });

/** The stopwatch's digits: m:ss, then h:mm:ss after an hour, whole seconds counted. */
export const formatElapsed = (ms: number): string => {
  const seconds = Math.floor(Math.max(0, ms) / MS_PER_SECOND);
  const minutes = Math.floor(seconds / SECONDS_PER_MINUTE);
  const hours = Math.floor(minutes / MINUTES_PER_HOUR);
  const tail = pad(seconds % SECONDS_PER_MINUTE);
  return hours > 0 ? `${hours}:${pad(minutes % MINUTES_PER_HOUR)}:${tail}` : `${minutes}:${tail}`;
};

/** The time of day, hours and minutes, 24-hour, as Swiss schools write it. */
export const formatClock = (date: Date): string => `${pad(date.getHours())}:${pad(date.getMinutes())}`;

/** A pane's timer as it was kept, or a fresh one: what was kept may be gone, or unreadable. */
export const restoreTimer = (kept: TimerState | undefined): TimerState => kept ?? DEFAULT_TIMER_STATE;

/**
 * The end time to chime for now: a countdown that has ended at an end not chimed yet. None: nothing to chime. Given an
 * end already past when the pane opens, it is marked chimed at once, so a sound never plays by surprise.
 */
export const endToChime = ({
  change,
  chimedEndsAt,
}: {
  readonly change: TimerChange<CountdownState>;
  readonly chimedEndsAt: number | undefined;
}): number | undefined => {
  const { now, state } = change;
  return state.status === 'running' && state.endsAt <= now && state.endsAt !== chimedEndsAt ? state.endsAt : undefined;
};

/** Whether an end is recent enough to chime for: later, a sound would come as a surprise. */
export const isChimeOnTime = ({ endsAt, now }: { readonly endsAt: number; readonly now: number }): boolean =>
  now - endsAt <= TIMER_CHIME_LATE_MS;
