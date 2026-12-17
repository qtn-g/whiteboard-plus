import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TIMER_CHIME_NOTES } from '../../src/apps/timer/timer.constants';
import { createTimerChime } from '../../src/apps/timer/timer-chime';

/** Web Audio as far as the chime uses it: jsdom has none. It keeps the times its notes start at. */
class FakeAudioContext {
  static made: FakeAudioContext[] = [];

  state: AudioContextState = 'suspended';

  readonly currentTime = 0;

  readonly destination = {};

  readonly startedAt: number[] = [];

  readonly resume = vi.fn((): Promise<void> => Promise.resolve());

  constructor() {
    FakeAudioContext.made.push(this);
  }

  createGain(): object {
    return {
      connect: (node: object): object => node,
      gain: { exponentialRampToValueAtTime: vi.fn(), setValueAtTime: vi.fn() },
    };
  }

  createOscillator(): object {
    return {
      connect: (node: object): object => node,
      frequency: { value: 0 },
      start: (at: number): void => {
        this.startedAt.push(at);
      },
      stop: vi.fn(),
      type: 'sine',
    };
  }
}

const onlyAudio = (): FakeAudioContext => {
  const [audio] = FakeAudioContext.made;
  if (!audio || FakeAudioContext.made.length > 1) {
    throw new Error('Not one audio context.');
  }
  return audio;
};

describe('the timer chime', () => {
  beforeEach(() => {
    FakeAudioContext.made = [];
    vi.stubGlobal('AudioContext', FakeAudioContext);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('stays silent before a tap starts the audio', () => {
    createTimerChime().play();

    expect(FakeAudioContext.made).toEqual([]);
  });

  it('starts one audio on taps, and resumes it while it is suspended', () => {
    const chime = createTimerChime();
    chime.unlock();
    chime.unlock();

    expect(onlyAudio().resume).toHaveBeenCalledTimes(2);
  });

  it('queues no note on a suspended clock, which would sound long after the end', () => {
    const chime = createTimerChime();
    chime.unlock();

    chime.play();

    expect(onlyAudio().startedAt).toEqual([]);
  });

  it('plays its notes once the audio runs', () => {
    const chime = createTimerChime();
    chime.unlock();
    onlyAudio().state = 'running';

    chime.play();

    expect(onlyAudio().startedAt).toEqual(TIMER_CHIME_NOTES.map((note) => note.delay));
  });
});
