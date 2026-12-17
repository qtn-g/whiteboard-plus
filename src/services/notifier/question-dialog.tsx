import { Jadis } from '@jadis/core';
import { JlButton, JlDialog } from '@syware/jlib';

import { NOTIFIER_QUESTION_VARIANT } from './notifier.constants';
import styles from './question-dialog.css?inline';

import type { Question } from '../../types/notifier.types';

/**
 * A yes or no, on jlib's dialog at its middle width. jlib's own confirm keeps its small width and a heading in fixed
 * pixels, which the board's larger sizes outgrow: its two buttons stack, and its text reads larger than its heading.
 * This one goes once jlib's confirm follows the size tokens.
 */
export class WbQuestionDialog extends Jadis {
  static readonly selector = 'wb-question-dialog';

  private _answer: ((confirmed: boolean) => void) | undefined = undefined;

  private readonly _refs = this.useRefs((ref) => ({
    cancel: ref<JlButton>('.cancel'),
    confirm: ref<JlButton>('.confirm'),
    dialog: ref(JlDialog),
  }));

  templateHtml(): Node {
    return (
      <JlDialog onClose={() => this.answer(false)}>
        <JlButton slot="actions" class="cancel" onPress={() => this._refs.dialog.close()} />
        <JlButton slot="actions" class="confirm" onPress={() => this.confirm()} />
      </JlDialog>
    );
  }

  templateCss(): string {
    return styles;
  }

  /** Opens the question; resolves `true` once confirmed, `false` once closed any other way. */
  ask(question: Question): Promise<boolean> {
    const { cancel, confirm, dialog } = this._refs;
    dialog.heading.set(question.heading);
    dialog.description.set(question.text);
    cancel.label.set(question.cancelLabel);
    confirm.label.set(question.confirmLabel);
    confirm.variant.set(NOTIFIER_QUESTION_VARIANT[question.tone]);
    this.answer(false);
    const answered = new Promise<boolean>((resolve) => {
      this._answer = resolve;
    });
    dialog.show();
    return answered;
  }

  private confirm(): void {
    this.answer(true);
    this._refs.dialog.close();
  }

  /** Gives the answer once: closing after a confirm changes nothing. */
  private answer(confirmed: boolean): void {
    const answer = this._answer;
    this._answer = undefined;
    answer?.(confirmed);
  }
}

WbQuestionDialog.register();
