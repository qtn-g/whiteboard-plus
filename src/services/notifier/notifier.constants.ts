import type { ButtonVariant } from '@syware/jlib';
import type { QuestionTone } from '../../types/notifier.types';

/** A toast's duration that keeps it until it is closed. */
export const NOTIFIER_UNTIL_CLOSED = 0;

/** A question's confirm button, by its tone: red where the answer loses something. */
export const NOTIFIER_QUESTION_VARIANT = {
  accent: 'primary',
  danger: 'danger',
} as const satisfies Record<QuestionTone, ButtonVariant>;
