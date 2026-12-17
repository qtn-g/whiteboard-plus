import { Jadis } from '@jadis/core';

import { linkToolbox } from '../../ink/ink-link';
import { WbInkSurface } from '../../ink/ink-surface';
import { WbInkToolbox } from '../../ink/ink-toolbox';
import styles from './whiteboard-app.css?inline';

import type { InkHolder } from '../../types/ink.types';

/** A blank board as big as its pane, its tools under it. Its ink is in CSS pixels: a narrower pane hides, not shrinks. */
export class WbWhiteboardApp extends Jadis implements InkHolder {
  static readonly selector = 'wb-whiteboard-app';

  private readonly _refs = this.useRefs((ref) => ({
    surface: ref(WbInkSurface),
  }));

  /** Whether leaving would lose a drawing: until boards are saved, it lives only here. */
  hasInk(): boolean {
    return this._refs.surface.strokes().length > 0;
  }

  templateHtml(): Node {
    const surface: WbInkSurface = <WbInkSurface class="surface" />;
    const toolbox: WbInkToolbox = <WbInkToolbox />;
    linkToolbox(surface, toolbox);
    return (
      <div class="whiteboard">
        {surface}
        {toolbox}
      </div>
    );
  }

  templateCss(): string {
    return styles;
  }
}

WbWhiteboardApp.register();
