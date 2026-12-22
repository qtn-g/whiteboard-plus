import { BOARD_CENTIMETRE } from '../shared.constants';

/**
 * The ruler's measures, in the ink's own units (CSS pixels at 100 %): a bar 22 cm long and 2.5 cm high, graduated along
 * its top edge from 0, `zeroInset` from its left end, to 20 cm; a tick every 2 mm, a longer one with its figure every
 * cm, the figures larger than the set square's. Its centimetres are the board's: one of them is a square of
 * "Carreaux 1 cm".
 */
export const RULER_SIZE = {
  centimetreReach: 20,
  figureFont: 20,
  figureInset: 46,
  height: 2.5 * BOARD_CENTIMETRE,
  length: 22 * BOARD_CENTIMETRE,
  longTick: 22,
  pivotRadius: 5,
  tick: 11,
  ticksPerCentimetre: 5,
  zeroInset: 0.5 * BOARD_CENTIMETRE,
} as const;
