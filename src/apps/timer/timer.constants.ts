import type { ChimeNote, TimerState } from '../../types/timer.types';

export const TIMER_APP_ID = 'timer';

export const TIMER_ICON = 'timer';

/** The modes, in the order of the rail at the top of the pane. */
export const TIMER_MODES = ['countdown', 'stopwatch', 'clock'] as const;

/** The durations a tap starts, in minutes, as the teacher uses them most. */
export const TIMER_PRESET_MINUTES: readonly number[] = [1, 3, 5, 10, 15, 20];

/**
 * The whole minutes a countdown can last: two digits at most, so the digits keep their width in a narrow pane. The
 * stepper opens on five.
 */
export const TIMER_MINUTES = {
  default: 5,
  max: 99,
  min: 1,
} as const;

/** What one tap on the stepper's − or + changes, in minutes. */
export const TIMER_MINUTE_STEP = 1;

export const MS_PER_SECOND = 1000;

export const SECONDS_PER_MINUTE = 60;

export const MINUTES_PER_HOUR = 60;

export const MS_PER_MINUTE = SECONDS_PER_MINUTE * MS_PER_SECOND;

/** What "+1 min" adds. */
export const TIMER_ADDED_MS = MS_PER_MINUTE;

/** How often the digits and the ring are drawn: often enough for the ring to empty smoothly, and to chime on time. */
export const TIMER_TICK_MS = 250;

/**
 * How late the chime may still play after the end. A hidden page's timers can run up to a minute late; later than
 * that, the page was frozen or the Mac asleep, and the chime would come as a surprise once the class sees the end.
 */
export const TIMER_CHIME_LATE_MS = MS_PER_MINUTE;

/** What a pane's timer shows the first time, and when what was kept cannot be read. */
export const DEFAULT_TIMER_STATE: TimerState = {
  countdown: { durationMs: TIMER_MINUTES.default * MS_PER_MINUTE, status: 'idle' },
  customMinutes: TIMER_MINUTES.default,
  mode: 'countdown',
  stopwatch: { status: 'idle' },
};

/** The icon names the timer's controls write. */
export const TIMER_CONTROL_ICON = {
  decrease: 'minus',
  increase: 'plus',
  pause: 'pause',
  restart: 'rotate-ccw',
  start: 'play',
} as const;

/** An icon beside a label on the timer's big buttons, as on the design. */
export const TIMER_BUTTON_ICON_SIZE = 26;

/** The ring's drawing: its box, its radius and the width of its line, which the CSS scales with the pane. */
export const TIMER_RING = {
  radius: 170,
  size: 380,
  stroke: 18,
} as const;

/** Two soft notes, a sixth apart, each fading on its own: a bell, not an alarm. */
export const TIMER_CHIME_NOTES: readonly ChimeNote[] = [
  { delay: 0, duration: 1.6, frequency: 880 },
  { delay: 0.35, duration: 2.2, frequency: 659.25 },
];

/** The chime's loudness at its peak, out of 1: heard in the room, never startling. */
export const TIMER_CHIME_PEAK = 0.25;

/** How fast a note reaches its peak, in seconds: a soft start, with no click. */
export const TIMER_CHIME_ATTACK = 0.02;

/** Where a note fades to: Web Audio's exponential ramps cannot reach zero. */
export const TIMER_CHIME_FLOOR = 0.0001;
