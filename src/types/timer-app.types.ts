import type { TextKey } from './i18n.types';

/** What the big black button shows at a point of a countdown or a stopwatch, and whether it can be pressed. */
export interface PrimaryAction {
  readonly icon: string;
  readonly labelKey: TextKey;
  readonly disabled: boolean;
}
