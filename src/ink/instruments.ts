import { compassPartAt, moveCompass, openingText, placeCompass, startCompassGesture } from './compass';
import { moveRuler, placeRuler, rulerEdgesBeside, rulerPartAt, startRulerGesture } from './ruler';
import {
  moveSetSquare,
  nearestEdge,
  normalizeAngle,
  placeSetSquare,
  setSquareCorners,
  setSquareEdges,
  setSquarePartAt,
  startSetSquareGesture,
} from './set-square';

import type { InkPoint } from '../types/ink.types';
import type {
  Instrument,
  InstrumentHold,
  InstrumentReading,
  InstrumentRules,
  InstrumentTouch,
} from '../types/instruments.types';
import type { GuideEdge } from '../types/set-square.types';
import type { InstrumentName } from './instruments.constants';

// Pure rules for the instruments lying together on the board: a list, the last one on top, one of each at most.

const angleText = (angle: number): string => `${Math.round(Math.abs(normalizeAngle(angle)))}°`;

const RULES: { readonly [Name in InstrumentName]: InstrumentRules<Name> } = {
  compass: {
    // Its arm rules nothing: it draws with its own pencil.
    edges: () => [],
    move: moveCompass,
    place: placeCompass,
    read: ({ kind }, { locale, place: { opening, origin } }) =>
      kind === 'open' ? { at: origin, text: openingText(opening, locale) } : undefined,
    take: (compass, touch) => {
      const part = compassPartAt({ ...touch, compass });
      return part && startCompassGesture({ ...touch, compass, part });
    },
  },
  ruler: {
    edges: (ruler, point) => rulerEdgesBeside({ point, ruler }),
    move: moveRuler,
    place: placeRuler,
    read: ({ kind }, { place: { angle, origin } }) =>
      kind === 'turn' ? { at: origin, text: angleText(angle) } : undefined,
    take: (ruler, touch) => {
      const part = rulerPartAt({ ...touch, ruler });
      return part && startRulerGesture({ part, point: touch.point, ruler });
    },
  },
  setSquare: {
    edges: (square) => setSquareEdges(square),
    move: moveSetSquare,
    place: placeSetSquare,
    read: ({ kind }, { place: square }) =>
      kind === 'turn' ? { at: setSquareCorners(square)[2], text: angleText(square.angle) } : undefined,
    take: (square, touch) => {
      const part = setSquarePartAt({ ...touch, square });
      return part && startSetSquareGesture({ part, point: touch.point, square });
    },
  },
};

/** The instrument lying on the board under a name: none when it is off it. */
export const instrumentNamed = <Name extends InstrumentName>(
  instruments: readonly Instrument[],
  name: Name,
): Instrument<Name> | undefined =>
  instruments.find((instrument): instrument is Extract<Instrument, Instrument<Name>> => instrument.name === name);

const placeInstrument = <Name extends InstrumentName>(name: Name, center: InkPoint): Instrument<Name> => ({
  name,
  place: RULES[name].place(center),
});

/** Lays an instrument on top of the others, in the middle of what shows of the board; or takes it off. */
export const toggleInstrument = (
  instruments: readonly Instrument[],
  { center, name }: { readonly name: InstrumentName; readonly center: InkPoint },
): readonly Instrument[] =>
  instrumentNamed(instruments, name)
    ? instruments.filter((instrument) => instrument.name !== name)
    : [...instruments, placeInstrument(name, center)];

const takeInstrument = <Name extends InstrumentName>(
  { name, place }: Instrument<Name>,
  touch: InstrumentTouch,
): InstrumentHold<Name> | undefined => {
  const gesture = RULES[name].take(place, touch);
  return gesture && { gesture, name };
};

/** What a finger down here takes: the instrument on top among those under it; none when it is on none of them. */
export const holdInstrument = (
  instruments: readonly Instrument[],
  touch: InstrumentTouch,
): InstrumentHold | undefined =>
  instruments
    .toReversed()
    .map((instrument) => takeInstrument(instrument, touch))
    .find((hold) => hold !== undefined);

/** The instruments with one of them brought on top, as a finger takes it. */
export const raiseInstrument = (instruments: readonly Instrument[], name: InstrumentName): readonly Instrument[] =>
  instruments.toSorted((a, b) => Number(a.name === name) - Number(b.name === name));

const placeHeld = <Name extends InstrumentName>(
  { gesture, name }: InstrumentHold<Name>,
  point: InkPoint,
): Instrument<Name> | undefined => {
  const place = RULES[name].move(gesture, point);
  return place && { name, place };
};

/** The instruments with one of them lying otherwise, each as high as it was. */
export const replaceInstrument = (instruments: readonly Instrument[], moved: Instrument): readonly Instrument[] =>
  instruments.map((instrument) => (instrument.name === moved.name ? moved : instrument));

/** The instruments as the finger holding one of them moves: the same ones when it changes nothing. */
export const moveInstrument = (
  instruments: readonly Instrument[],
  { hold, point }: { readonly hold: InstrumentHold; readonly point: InkPoint },
): readonly Instrument[] => {
  const moved = placeHeld(hold, point);
  return moved ? replaceInstrument(instruments, moved) : instruments;
};

const edgesOf = <Name extends InstrumentName>(
  { name, place }: Instrument<Name>,
  point: InkPoint,
): readonly GuideEdge[] => RULES[name].edges(place, point);

/** The edge a stroke started here is ruled along: the nearest of every instrument's, within reach; none otherwise. */
export const instrumentEdgeNear = (instruments: readonly Instrument[], touch: InstrumentTouch): GuideEdge | undefined =>
  nearestEdge(
    instruments.flatMap((instrument) => edgesOf(instrument, touch.point)),
    touch,
  );

/** What the instrument held reads, for its black pill: its angle while it turns, its opening while it opens. */
export const readInstrument = <Name extends InstrumentName>(
  instruments: readonly Instrument[],
  { hold: { gesture, name }, locale }: { readonly hold: InstrumentHold<Name>; readonly locale: string },
): InstrumentReading | undefined => {
  const held = instrumentNamed(instruments, name);
  return held && RULES[name].read(gesture, { locale, place: held.place });
};
