/** A button of the dock: its class, the icon it shows, and what it does. Its name is written with the others. */
export interface DockButtonOptions {
  readonly className: string;
  readonly icon: string;
  readonly onPress: () => void;
}
