import { TIMER_CHIME_ATTACK, TIMER_CHIME_FLOOR, TIMER_CHIME_NOTES, TIMER_CHIME_PEAK } from './timer.constants';

import type { ChimeNote, TimerChime } from '../../types/timer.types';

/** One note: a sine that rises softly and fades, on its own oscillator, gone once it has faded. */
const playNote = ({ audio, note }: { readonly audio: AudioContext; readonly note: ChimeNote }): void => {
  const start = audio.currentTime + note.delay;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = 'sine';
  oscillator.frequency.value = note.frequency;
  gain.gain.setValueAtTime(TIMER_CHIME_FLOOR, start);
  gain.gain.exponentialRampToValueAtTime(TIMER_CHIME_PEAK, start + TIMER_CHIME_ATTACK);
  gain.gain.exponentialRampToValueAtTime(TIMER_CHIME_FLOOR, start + note.duration);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(start + note.duration);
};

/**
 * The chime, made with Web Audio: no sound file, so it plays offline. Browsers keep an audio context silent until a
 * gesture starts it, so it is created, or resumed, on any tap in the timer; a chime with no audio running stays
 * silent rather than failing.
 */
export const createTimerChime = (): TimerChime => {
  let audio: AudioContext | undefined;

  const unlock = (): void => {
    if (typeof AudioContext !== 'function') {
      return;
    }
    audio ??= new AudioContext();
    if (audio.state !== 'suspended') {
      return;
    }
    // Refused, it stays silent, as with no audio at all: the countdown still shows its end.
    audio.resume().catch(() => undefined);
  };

  // Only audio that runs now: notes queued on a suspended clock would sound whenever it resumes, long after the end.
  const play = (): void => {
    const started = audio;
    if (started?.state !== 'running') {
      return;
    }
    TIMER_CHIME_NOTES.forEach((note) => {
      playNote({ audio: started, note });
    });
  };

  return { play, unlock };
};

/** The one chime of the app: one audio context for every timer, as browsers limit how many a page opens. */
export const timerChime: TimerChime = createTimerChime();
