/** Where the pointer is on the screen, in CSS pixels, and when, in milliseconds. */
export interface PressPoint {
  readonly x: number;
  readonly y: number;
  readonly time: number;
}

/** What the pointer went to since the press: the choice under it, if any, when a strip is open. */
export interface PressMove<Choice> {
  readonly at: PressPoint;
  readonly choice: Choice | undefined;
}

/** A press on a tool or its tab: a tap until it is held or swiped up, then a slide to one of the strip's choices. */
export interface DockPress<Choice> {
  readonly from: PressPoint;
  /** The button's height, which says how far a slide sideways goes before it takes a choice. */
  readonly height: number;
  /** What opened the strip, and where the pointer was then; none while the press may still be a tap. */
  readonly opened: { readonly by: 'hold' | 'swipe'; readonly at: PressPoint } | undefined;
  readonly last: PressPoint;
  /** Whether the pointer slid sideways, once the strip was open, far enough to mean a choice. */
  readonly hasSlid: boolean;
  /** The choice under the pointer, and since when. */
  readonly resting: { readonly choice: Choice; readonly since: number } | undefined;
}

/** What a press on a tool does as it goes, and where it finds the choices. */
export interface ToolPressOptions<Choice> {
  /** The tool, its tab in it. */
  readonly button: HTMLElement;
  readonly choiceAt: (at: PressPoint) => Choice | undefined;
  /** The choice a release would take now, if any. */
  readonly onMark: (choice: Choice | undefined) => void;
  /** Held or swiped up: the tool's strip opens. */
  readonly onOpen: () => void;
  readonly onTake: (choice: Choice) => void;
  readonly signal: AbortSignal;
}

export interface ToolPresses {
  /** Whether a click only ends the press that opened the strip: it is not a tap too. Asked once for each click. */
  readonly endsPress: (click: MouseEvent) => boolean;
}
