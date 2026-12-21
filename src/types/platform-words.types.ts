/**
 * The words that change with the system, in the language shown, for the texts' placeholders: "ce Mac" or "ce PC",
 * "Cmd-R" or "Ctrl-R", the Finder or the File Explorer.
 */
export interface PlatformWords {
  /** The browsers to open the app in when this one cannot share the screen. */
  readonly browsers: string;
  /** This computer, as the texts write it after "sur" or "de" ("ce Mac"), and in German after "auf" or "von". */
  readonly device: string;
  /** Where a file is dragged from, as written after "glissez un PDF" ("du Finder"). */
  readonly fileManager: string;
  /** The keys that reload the page. */
  readonly reload: string;
  /** The presentation apps whose window a teacher shares. */
  readonly slides: string;
}
