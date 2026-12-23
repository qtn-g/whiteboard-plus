import type { InkColor, InkHighlight } from '../types/ink.types';

/** The theme's white and near-black, as theme.css writes them. */
const LIGHT_TEXT = '#ffffff';
const DARK_TEXT = '#0a0a0a';

/** What is written on a button filled with the pen's colour: at least 4.5:1, which white on orange is not. */
export const DOCK_PEN_TEXT: Readonly<Record<InkColor, string>> = {
  black: LIGHT_TEXT,
  blue: LIGHT_TEXT,
  green: LIGHT_TEXT,
  orange: DARK_TEXT,
  purple: LIGHT_TEXT,
  red: LIGHT_TEXT,
};

/** What is written on a button filled with the highlighter's colour. */
export const DOCK_HIGHLIGHT_TEXT: Readonly<Record<InkHighlight, string>> = {
  blue: DARK_TEXT,
  green: DARK_TEXT,
  pink: DARK_TEXT,
  yellow: DARK_TEXT,
};
