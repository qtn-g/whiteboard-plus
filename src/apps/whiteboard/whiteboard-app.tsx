import { Jadis } from '@jadis/core';

import { linkToolbox } from '../../ink/ink-link';
import { WbInkSurface } from '../../ink/ink-surface';
import { WbInkToolbox } from '../../ink/ink-toolbox';
import styles from './whiteboard-app.css?inline';

/** A blank board as big as its pane, its tools under it. Its ink is in CSS pixels: a narrower pane hides, not shrinks. */
export class WbWhiteboardApp extends Jadis {
  static readonly selector = 'wb-whiteboard-app';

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
