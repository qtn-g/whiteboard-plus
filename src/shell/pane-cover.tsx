import { Jadis } from '@jadis/core';
import { JlIcon } from '@syware/jlib';

import { i18n } from '../i18n/i18n';
import { PANE_COVER_ICON, PANE_COVER_ICON_SIZE } from './pane-cover.constants';
import styles from './pane-cover.css?inline';
import { revealAt } from './pane-cover.rules';

/** A finger on the cover: which one, where it came down, and how much the cover showed then. */
interface CoverDragStart {
  readonly pointerId: number;
  readonly from: number;
  readonly start: number;
}

/**
 * An opaque sheet over a pane's content, under its header, as a teacher lays a sheet of paper on the projector: one
 * finger drags its edge down to show the content line by line. While it covers, nothing under it takes ink or taps;
 * what it has shown takes them again. Nothing of it is kept.
 */
export class WbPaneCover extends Jadis {
  static readonly selector = 'wb-pane-cover';

  /** Where the content it hides starts, in CSS pixels from the pane's top: under the header, or the app's own bar. */
  readonly top = this.useChange(0, (top) => this.style.setProperty('--cover-top', `${top}px`), { immediate: true });

  /** How much of the content shows above it, in CSS pixels. */
  private readonly _reveal = this.useChange(0, (reveal) => this.style.setProperty('--reveal', `${reveal}px`), {
    immediate: true,
  });

  private _drag: CoverDragStart | undefined = undefined;

  private readonly _refs = this.useRefs((ref) => ({
    hint: ref<HTMLSpanElement>('.hint'),
    sheet: ref<HTMLElement>('.sheet'),
  }));

  constructor() {
    super();
    this.useTranslation(i18n, () => this.writeTexts());
  }

  templateHtml(): Node {
    return (
      <section class="sheet">
        <div class="edge">
          <span class="grip" aria-hidden="true" />
          <span class="label">
            <JlIcon name={PANE_COVER_ICON.reveal} size={PANE_COVER_ICON_SIZE} />
            <span class="hint" />
          </span>
        </div>
      </section>
    );
  }

  templateCss(): string {
    return styles;
  }

  onConnect(): void {
    const { sheet } = this._refs;
    this.on(sheet, 'pointerdown', (event) => this.grab(event));
    this.on(sheet, 'pointermove', (event) => this.drag(event));
    this.on(sheet, 'pointerup', (event) => this.release(event));
    this.on(sheet, 'pointercancel', (event) => this.release(event));
    this.on(sheet, 'lostpointercapture', (event) => this.release(event));
    // Nothing under the sheet scrolls or zooms either.
    sheet.addEventListener('wheel', (event) => event.preventDefault(), { passive: false, signal: this.killSignal });
  }

  /** The cover whole again, as it is laid. */
  reset(): void {
    this._drag = undefined;
    this._reveal.set(0);
  }

  /** How much of the content shows above it, in CSS pixels. */
  revealed(): number {
    return this._reveal.get();
  }

  private grab(event: PointerEvent): void {
    // A tap on the sheet goes to nothing under it, and selects nothing.
    event.preventDefault();
    if (this._drag) {
      return;
    }
    this._refs.sheet.setPointerCapture?.(event.pointerId);
    this._drag = { from: event.clientY, pointerId: event.pointerId, start: this._reveal.get() };
  }

  private drag(event: PointerEvent): void {
    const drag = this._drag;
    if (drag?.pointerId !== event.pointerId) {
      return;
    }
    this._reveal.set(
      revealAt({ drag: event.clientY - drag.from, room: this.clientHeight - this.top.get(), start: drag.start }),
    );
  }

  private release(event: PointerEvent): void {
    if (this._drag?.pointerId !== event.pointerId) {
      return;
    }
    this._drag = undefined;
  }

  private writeTexts(): void {
    this._refs.sheet.setAttribute('aria-label', i18n.t('pane.cover'));
    this._refs.hint.textContent = i18n.t('pane.coverHint');
  }
}

WbPaneCover.register();
