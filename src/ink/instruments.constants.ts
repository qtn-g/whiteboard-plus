/** The instruments the whiteboard lays over its ink, in the order the dock's "Géométrie" offers them. */
export const INSTRUMENT_NAMES = ['ruler', 'setSquare'] as const;

export type InstrumentName = (typeof INSTRUMENT_NAMES)[number];
