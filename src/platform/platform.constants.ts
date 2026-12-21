/**
 * The systems whose wording the app knows: the Mac's own names (Finder, Cmd, System Settings), Windows', and the
 * plain words of any other (Linux, ChromeOS…).
 */
export const PLATFORMS = ['mac', 'windows', 'other'] as const;

export type Platform = (typeof PLATFORMS)[number];

/**
 * What a browser's user agent writes for each known system, in the order they are looked for. Browsers still give
 * this part in full: "Macintosh; Intel Mac OS X 10_15_7", "Windows NT 10.0; Win64; x64".
 */
export const PLATFORM_MARKERS: readonly (readonly [Exclude<Platform, 'other'>, string])[] = [
  ['mac', 'Macintosh'],
  ['windows', 'Windows'],
];
