/** A button of the dock: its class, the icon it shows, and what it does. Its name is written with the others. */
export interface DockButtonOptions {
  readonly className: string;
  readonly icon: string;
  readonly onPress: () => void;
}

/** Where the focus is along the dock's buttons that take it, and how many there are. */
export interface DockFocus {
  readonly index: number;
  readonly count: number;
}

/** A key pressed on one of the dock's buttons. */
export interface DockFocusMove extends DockFocus {
  readonly key: string;
}
