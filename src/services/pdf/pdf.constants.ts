/** The library's own name for a PDF that asks for a password. */
export const PDF_PASSWORD_ERROR = 'PasswordException';

/** The library's own name for a render cancelled before its end. */
export const PDF_CANCELLED_ERROR = 'RenderingCancelledException';

export const PDF_PICTURE_TYPE = 'image/jpeg';

/** A picture's JPEG quality, from 0 to 1: small in the database, still readable on a tile. */
export const PDF_PICTURE_QUALITY = 0.8;

/**
 * Where the build serves the files pdf.js fetches by name as it reads a page, under the app's base: never hashed, as
 * the library asks for them by their own names.
 */
export const PDF_ASSETS_PATH = 'pdfjs/';

/**
 * pdf.js's folders of such files in `pdfjs-dist`, served under the same names: the image decoders a scan needs (CCITT
 * and JBIG2, as school copiers write them, and JPEG 2000), the colour profiles, and the standard fonts a PDF may name
 * without carrying them.
 */
export const PDF_ASSET_FOLDER = { icc: 'iccs', standardFonts: 'standard_fonts', wasm: 'wasm' } as const;

/** How far a page's turn goes at a time, in degrees: a PDF turns its pages by quarter turns only. */
export const PDF_QUARTER_TURN = 90;

/** The largest value of a colour's channel in `#rrggbb`. */
export const PDF_RGB_MAX = 255;

/** The colour of a stroke whose own colour cannot be read: black. */
export const PDF_INK_DEFAULT_COLOR = [0, 0, 0] as const;
