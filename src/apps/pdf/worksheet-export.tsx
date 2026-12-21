import { Jadis } from '@jadis/core';
import { JlButton, JlDialog, JlIcon } from '@syware/jlib';

import { i18n } from '../../i18n/i18n';
import { platformWords } from '../../i18n/platform-words';
import { fileStamp } from '../../ink/ink-download';
import { saveFile } from '../../services/file-save/file-save.service';
import { notifier } from '../../services/notifier/notifier.service';
import { PDF_CONTROL_ICON, PDF_EXPORT_ICON_SIZE, PDF_EXTENSION, PDF_MIME_TYPE } from './pdf.constants';
import { annotatedFileName, worksheetTitle } from './pdf.rules';
import styles from './worksheet-export.css?inline';

import type { FileSaveOutcome } from '../../types/file-save.types';
import type { TextKey } from '../../types/i18n.types';
import type { WorksheetExportRequest, WorksheetExportView } from '../../types/worksheet-export.types';

/** The line under "Toute la fiche en PDF", as the PDF is made, ready or not made. */
const DOCUMENT_HINT: Readonly<Record<WorksheetExportView['kind'], TextKey>> = {
  failed: 'apps.pdf.export.prepareFailed',
  preparing: 'apps.pdf.export.preparing',
  ready: 'apps.pdf.export.documentHint',
  saving: 'apps.pdf.export.documentHint',
};

/**
 * "Enregistrer" on a worksheet: the page shown as a picture, or the whole worksheet as a PDF with what was written on
 * every page. The PDF is made as the dialog opens, so its tap saves it at once: Safari downloads only within the tap
 * that asked. Closed, by "Fermer" or Escape, a PDF being made is dropped and nothing is saved.
 */
export class WbWorksheetExport extends Jadis {
  static readonly selector = 'wb-worksheet-export';

  private _request: WorksheetExportRequest | undefined = undefined;

  private readonly _view = this.useChange<WorksheetExportView>({ kind: 'preparing' }, () => this.writeTexts());

  /** What each way a save ends tells the teacher, and leaves of the dialog. */
  private readonly _outcomes: Readonly<{
    [Kind in FileSaveOutcome['kind']]: (outcome: FileSaveOutcome & { readonly kind: Kind }) => void;
  }> = {
    cancelled: () => this.backToReady(),
    downloaded: ({ name }) => this.saved({ file: name, text: 'apps.pdf.export.downloadedText' }),
    saved: ({ name }) => this.saved({ file: name, text: 'apps.pdf.export.savedText' }),
    writeFailed: () => {
      notifier.notify({
        heading: i18n.t('apps.pdf.export.writeFailedHeading'),
        text: i18n.t('apps.pdf.export.writeFailedText'),
        tone: 'warn',
      });
      this.backToReady();
    },
  };

  private readonly _refs = this.useRefs((ref) => ({
    close: ref<JlButton>('.close'),
    dialog: ref(JlDialog),
    document: ref<HTMLButtonElement>('.choice.document'),
    documentHint: ref<HTMLSpanElement>('.choice.document .hint'),
    documentName: ref<HTMLSpanElement>('.choice.document .name'),
    page: ref<HTMLButtonElement>('.choice.page'),
    pageHint: ref<HTMLSpanElement>('.choice.page .hint'),
    pageName: ref<HTMLSpanElement>('.choice.page .name'),
  }));

  constructor() {
    super();
    this.useTranslation(i18n, () => this.writeTexts());
  }

  templateHtml(): Node {
    return (
      <JlDialog onClose={() => this.forgetRequest()}>
        <div class="choices">
          <button class="choice page" type="button" onclick={() => this.savePage()}>
            <JlIcon name={PDF_CONTROL_ICON.savePage} size={PDF_EXPORT_ICON_SIZE} />
            <span class="text">
              <span class="name" />
              <span class="hint" />
            </span>
          </button>
          <button class="choice document" type="button" disabled={true} onclick={() => void this.saveDocument()}>
            <JlIcon name={PDF_CONTROL_ICON.saveDocument} size={PDF_EXPORT_ICON_SIZE} />
            <span class="text">
              <span class="name" />
              <span class="hint" />
            </span>
          </button>
        </div>
        <JlButton slot="actions" class="close" onPress={() => this._refs.dialog.close()} />
      </JlDialog>
    );
  }

  templateCss(): string {
    return styles;
  }

  /** Opens on a worksheet, and starts making its PDF at once. */
  open(request: WorksheetExportRequest): void {
    this._request = request;
    this._view.set({ kind: 'preparing' });
    this._refs.dialog.show();
    void request.preparePdf().then((prepared) => {
      // Closed meanwhile, or opened again: this PDF is dropped.
      if (this._request !== request || !this._refs.dialog.open.get()) {
        return;
      }
      this._view.set(prepared.ok ? { bytes: prepared.value, kind: 'ready' } : { kind: 'failed' });
    });
  }

  /** The page shown as a PNG, within the tap. */
  private savePage(): void {
    this._request?.savePicture();
    this._refs.dialog.close();
  }

  /**
   * The PDF, saved from the tap: the save window opens within it, and where there is none, the download starts in it,
   * before anything is awaited.
   */
  private async saveDocument(): Promise<void> {
    const request = this._request;
    const view = this._view.get();
    if (!(request && view.kind === 'ready')) {
      return;
    }
    this._view.set({ bytes: view.bytes, kind: 'saving' });
    const outcome = await saveFile({
      blob: new Blob([view.bytes.slice()], { type: PDF_MIME_TYPE }),
      name: annotatedFileName({ name: request.name, stamp: fileStamp(new Date()) }),
      type: { description: i18n.t('apps.pdf.export.fileType'), extension: PDF_EXTENSION, mime: PDF_MIME_TYPE },
    });
    this.settle(outcome);
  }

  private settle<Kind extends FileSaveOutcome['kind']>(outcome: FileSaveOutcome & { readonly kind: Kind }): void {
    this._outcomes[outcome.kind](outcome);
  }

  private saved({ file, text }: { readonly file: string; readonly text: TextKey }): void {
    notifier.notify({ heading: i18n.t('apps.pdf.export.savedHeading'), text: i18n.t(text, { file }), tone: 'ok' });
    this._refs.dialog.close();
  }

  /** The PDF still made, to save again: the save window was cancelled, or could not write. */
  private backToReady(): void {
    const view = this._view.get();
    if (view.kind !== 'saving') {
      return;
    }
    this._view.set({ bytes: view.bytes, kind: 'ready' });
  }

  private forgetRequest(): void {
    this._request = undefined;
  }

  private writeTexts(): void {
    const request = this._request;
    const view = this._view.get();
    const { close, dialog, document, documentHint, documentName, pageHint, pageName } = this._refs;
    dialog.heading.set(request ? i18n.t('apps.pdf.export.heading', { name: worksheetTitle(request.name) }) : '');
    pageName.textContent = i18n.t('apps.pdf.export.page');
    pageHint.textContent = request ? i18n.t('apps.pdf.export.pageHint', { page: request.page }) : '';
    documentName.textContent = i18n.t('apps.pdf.export.document');
    documentHint.textContent = i18n.t(DOCUMENT_HINT[view.kind], platformWords());
    document.disabled = view.kind !== 'ready';
    close.label.set(i18n.t('apps.pdf.export.close'));
  }
}

WbWorksheetExport.register();
