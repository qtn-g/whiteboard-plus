import type { TIMER_MODES } from '../apps/timer/timer.constants';

/** What the timer's pane shows: a countdown, a stopwatch or the time of day. */
export type TimerMode = (typeof TIMER_MODES)[number];

/**
 * A countdown as it is kept: an end time, never a count of ticks, so it stays right in a slowed background tab and
 * after a reload. It has ended once its end time is past: that is read, not kept.
 */
export type CountdownState =
  | { readonly status: 'idle'; readonly durationMs: number }
  | { readonly status: 'running'; readonly durationMs: number; readonly endsAt: number }
  | { readonly status: 'paused'; readonly durationMs: number; readonly remainingMs: number };

/** Where a countdown is at a moment: `ended` is a running one whose end time is past. */
export type CountdownPhase = 'idle' | 'running' | 'paused' | 'ended';

/** A stopwatch as it is kept: the time it started from, or what it had counted when paused. */
export type StopwatchState =
  | { readonly status: 'idle' }
  | { readonly status: 'running'; readonly startedAt: number }
  | { readonly status: 'paused'; readonly elapsedMs: number };

/** One pane's timer: the mode shown, and each mode's own state, which goes on while another mode shows. */
export interface TimerState {
  readonly mode: TimerMode;
  readonly countdown: CountdownState;
  readonly stopwatch: StopwatchState;
  /** The minutes of the −/+ stepper, kept for the next time it opens. */
  readonly customMinutes: number;
}

/** A change to a timer's state at a moment: the rules take the time as a value, so tests choose it. */
export interface TimerChange<T> {
  readonly state: T;
  readonly now: number;
}

/** The soft chime at a countdown's end, made with Web Audio: no sound file, so it works offline. */
export interface TimerChime {
  /** Creates or resumes the audio, on a tap: browsers keep audio silent until a gesture starts it. */
  unlock(): void;
  /** Plays the chime once. Silent when the audio could not start. */
  play(): void;
}

/** One note of the chime: its pitch, when it starts after the first, and how long it fades. */
export interface ChimeNote {
  readonly frequency: number;
  readonly delay: number;
  readonly duration: number;
}
