import { Jadis } from '@jadis/core';
import { JlEmpty } from '@syware/jlib';

import { i18n } from '../i18n/i18n';

import type { PlaceholderContent } from '../types/placeholder-app.types';

/** Stands for an app still to come: its icon and a sentence that says so. */
export class PlaceholderApp extends Jadis {
  static readonly selector = 'wb-placeholder-app';

  readonly content = this.useChange<PlaceholderContent | undefined>(undefined, () => this.writeTexts());

  private readonly _refs = this.useRefs((ref) => ({
    empty: ref(JlEmpty),
  }));

  constructor() {
    super();
    this.useTranslation(i18n, () => this.writeTexts());
  }

  templateHtml(): Node {
    return <JlEmpty />;
  }

  templateCss(): string {
    return ':host { display: grid; height: 100%; place-items: center; } :host([hidden]), [hidden] { display: none; }';
  }

  private writeTexts(): void {
    const content = this.content.get();
    if (!content) {
      return;
    }
    const empty = this._refs.empty;
    empty.icon.set(content.icon);
    empty.heading.set(i18n.t(content.headingKey));
    empty.description.set(i18n.t(content.textKey));
  }
}

PlaceholderApp.register();
