import { Jadis } from '@jadis/core';
import { JlBadge, JlButton, JlIcon } from '@syware/jlib';

import { i18n } from '../../i18n/i18n';
import { platformWords } from '../../i18n/platform-words';
import { notifier } from '../../services/notifier/notifier.service';
import { PDF_ACCEPT, PDF_CONTROL_ICON, PDF_REMOVE_ICON_SIZE } from './pdf.constants';
import { worksheetTitle } from './pdf.rules';
import styles from './worksheet-library.css?inline';

import type { Worksheet, WorksheetId } from '../../types/storage.types';
import type { WorksheetListing } from '../../types/worksheets.types';

/** A date and time in the language shown, as the worksheets say when they changed. */
const formatWorksheetDate = (time: number): string =>
  new Intl.DateTimeFormat(i18n.locale, { dateStyle: 'medium', timeStyle: 'short' }).format(time);

/**
 * What an empty pane of the worksheets shows: one big button that opens the Finder's picker, PDFs only, and under it the
 * worksheets opened before, the newest first, each by its first page's picture and its name. A tap reopens one; the
 * bin removes one, after asking. One shown in the other pane cannot be opened twice, nor removed.
 */
export class WbWorksheetLibrary extends Jadis {
  static readonly selector = 'wb-worksheet-library';

  readonly events = this.useEvents<{ pick: File; open: WorksheetId; remove: WorksheetId }>();

  private _listing: WorksheetListing = { taken: new Set(), worksheets: [] };

  private readonly _refs = this.useRefs((ref) => ({
    heading: ref<HTMLHeadingElement>('.kept-heading'),
    hint: ref<HTMLParagraphElement>('.hint'),
    input: ref<HTMLInputElement>('.input'),
    kept: ref<HTMLElement>('.kept'),
    open: ref<JlButton>('.open'),
    worksheets: ref<HTMLDivElement>('.worksheets'),
  }));

  constructor() {
    super();
    this.useTranslation(i18n, () => this.writeTexts());
  }

  templateHtml(): Node {
    return (
      <div class="library">
        <div class="opening">
          <JlButton
            class="open"
            variant="primary"
            size="lg"
            icon={PDF_CONTROL_ICON.open}
            onPress={() => this._refs.input.click()}
          />
          <p class="hint" />
          <input class="input" type="file" accept={PDF_ACCEPT} hidden={true} onchange={() => this.picked()} />
        </div>
        <section class="kept" hidden={true}>
          <h2 class="kept-heading" />
          <div class="worksheets" />
        </section>
      </div>
    );
  }

  templateCss(): string {
    return styles;
  }

  /** Shows the worksheets kept, or shows them again after one is removed. */
  show(listing: WorksheetListing): void {
    this._listing = listing;
    this.drawWorksheets();
  }

  /** The big button spins while a file is read and kept, and takes no other one meanwhile. */
  showBusy(isBusy: boolean): void {
    this._refs.open.loading.set(isBusy);
  }

  private picked(): void {
    const { input } = this._refs;
    const [file] = input.files ?? [];
    // The same file picked again must fire again.
    input.value = '';
    if (!file) {
      return;
    }
    this.events.emit('pick', file);
  }

  private drawWorksheets(): void {
    const { worksheets } = this._listing;
    this._refs.kept.hidden = worksheets.length === 0;
    this._refs.worksheets.replaceChildren(...worksheets.map((worksheet) => this.createTile(worksheet)));
  }

  private createTile(worksheet: Worksheet): HTMLElement {
    const isElsewhere = this._listing.taken.has(worksheet.id);
    const name = worksheetTitle(worksheet.name);
    const tile: HTMLElement = (
      <div class={isElsewhere ? 'worksheet elsewhere' : 'worksheet'}>
        <button
          class="tile"
          type="button"
          disabled={isElsewhere}
          onclick={() => this.events.emit('open', worksheet.id)}
        >
          <span class="picture">
            <img class="thumbnail" src={worksheet.picture} alt="" />
            {isElsewhere ? <JlBadge class="place" label={i18n.t('apps.pdf.list.openElsewhere')} /> : ''}
          </span>
          <span class="text">
            <span class="name">{name}</span>
            <span class="date">
              {i18n.t('apps.pdf.list.changed', { date: formatWorksheetDate(worksheet.updatedAt) })}
            </span>
          </span>
        </button>
        <JlButton
          class="remove"
          disabled={isElsewhere}
          hint={i18n.t('apps.pdf.list.remove')}
          variant="ghost"
          onPress={() => void this.askRemove(worksheet.id)}
        >
          <JlIcon name={PDF_CONTROL_ICON.remove} size={PDF_REMOVE_ICON_SIZE} />
          <span class="sr-only">{i18n.t('apps.pdf.list.removeNamed', { name })}</span>
        </JlButton>
      </div>
    );
    return tile;
  }

  /** A worksheet removed is gone from the Mac, its ink with it: it asks first. */
  private async askRemove(worksheetId: WorksheetId): Promise<void> {
    const isConfirmed = await notifier.confirm({
      cancelLabel: i18n.t('apps.pdf.list.removeCancel'),
      confirmLabel: i18n.t('apps.pdf.list.removeConfirm'),
      heading: i18n.t('apps.pdf.list.removeHeading'),
      text: i18n.t('apps.pdf.list.removeText', platformWords()),
      tone: 'danger',
    });
    if (!isConfirmed) {
      return;
    }
    this.events.emit('remove', worksheetId);
  }

  private writeTexts(): void {
    const { heading, hint, open } = this._refs;
    open.label.set(i18n.t('apps.pdf.open'));
    hint.textContent = i18n.t('apps.pdf.openHint', platformWords());
    heading.textContent = i18n.t('apps.pdf.list.heading');
    this.drawWorksheets();
  }
}

WbWorksheetLibrary.register();
