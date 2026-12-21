import { Jadis } from '@jadis/core';
import { JlButton, JlDialog } from '@syware/jlib';

import { i18n } from '../../i18n/i18n';
import { platformWords } from '../../i18n/platform-words';
import { currentPlatform } from '../../platform/platform';
import { SHARE_DIALOG_TEXTS } from './share-dialog.constants';
import styles from './share-dialog.css?inline';

import type { Result } from '../../types/result.types';
import type { ShareDialogView, ShareRequest } from '../../types/share-dialog.types';

/**
 * Shares the screen from a tap: with the mirror-loop tip before the first capture, and the way out when a capture
 * does not start. It stays open while the browser's picker shows, and closes once the screen is shared.
 */
export class WbShareDialog extends Jadis {
  static readonly selector = 'wb-share-dialog';

  private readonly _view = this.useChange<ShareDialogView>('tip', () => this.writeTexts());

  private _request: ShareRequest | undefined = undefined;

  private readonly _refs = this.useRefs((ref) => ({
    confirm: ref<JlButton>('.confirm'),
    dialog: ref(JlDialog),
    dismiss: ref<JlButton>('.dismiss'),
    stepAllow: ref('.step-allow'),
    stepOpen: ref('.step-open'),
    stepRestart: ref('.step-restart'),
    steps: ref('.steps'),
    stepsIntro: ref('.steps-intro'),
  }));

  constructor() {
    super();
    this.useTranslation(i18n, () => this.writeTexts());
  }

  templateHtml(): Node {
    return (
      <JlDialog onClose={() => this.forgetRequest()}>
        <div class="steps">
          <p class="steps-intro" />
          <ol class="step-list">
            <li class="step-open" />
            <li class="step-allow" />
            <li class="step-restart" />
          </ol>
        </div>
        <JlButton slot="actions" class="dismiss" onPress={() => this._refs.dialog.close()} />
        <JlButton slot="actions" class="confirm" variant="primary" onPress={() => this.attempt()} />
      </JlDialog>
    );
  }

  templateCss(): string {
    return styles;
  }

  /** Shares the screen, then calls `onShared`. Call it from a tap: the capture must start within it. */
  capture(request: ShareRequest): void {
    if (request.service.current()) {
      request.onShared();
      return;
    }
    this._request = request;
    if (!request.service.hasShared()) {
      this.show('tip');
      return;
    }
    this.attempt();
  }

  private attempt(): void {
    const request = this._request;
    if (!request) {
      return;
    }
    void request.service.start().then((result) => this.settle(request, result));
  }

  private settle(request: ShareRequest, result: Result<unknown, Exclude<ShareDialogView, 'tip'>>): void {
    if (!result.ok) {
      this._request = request;
      this.show(result.error);
      return;
    }
    this._request = undefined;
    this._refs.dialog.close();
    request.onShared();
  }

  private show(view: ShareDialogView): void {
    this._view.set(view);
    this._refs.dialog.show();
  }

  private forgetRequest(): void {
    this._request = undefined;
  }

  private writeTexts(): void {
    const texts = SHARE_DIALOG_TEXTS[this._view.get()];
    const { confirm, dialog, dismiss, steps } = this._refs;
    dialog.heading.set(i18n.t(texts.heading));
    dialog.description.set(i18n.t(texts.text, platformWords()));
    dismiss.label.set(i18n.t(texts.dismiss));
    confirm.hidden = !texts.confirm;
    confirm.label.set(texts.confirm ? i18n.t(texts.confirm) : '');
    // Only macOS asks for its own permission to record the screen: elsewhere the browser's picker is all there is.
    steps.hidden = !(texts.hasSteps && currentPlatform() === 'mac');
    this._refs.stepsIntro.textContent = i18n.t('shareDialog.blocked.stepsIntro');
    this._refs.stepOpen.textContent = i18n.t('shareDialog.blocked.stepOpen');
    this._refs.stepAllow.textContent = i18n.t('shareDialog.blocked.stepAllow');
    this._refs.stepRestart.textContent = i18n.t('shareDialog.blocked.stepRestart');
  }
}

WbShareDialog.register();
