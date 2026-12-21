/** A stand-in camera: its id and label as the browser gives them, the size of its picture, its ground and its word. */
export interface StandInCamera {
  readonly deviceId: string;
  readonly label: string;
  readonly width: number;
  readonly height: number;
  readonly ground: string;
  readonly word: string;
}
