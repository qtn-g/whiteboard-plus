import { Jadis } from '@jadis/core';
import { JlButton, JlIcon } from '@syware/jlib';

import { i18n } from '../../i18n/i18n';
import { platformWords } from '../../i18n/platform-words';
import { downloadCanvas, fileStamp } from '../../ink/ink-download';
import { fitWidth } from '../../ink/ink-geometry';
import { renderScaledInkImage } from '../../ink/ink-render';
import { createInkSaver } from '../../ink/ink-save';
import { WbInkSurface } from '../../ink/ink-surface';
import { inkStateOf } from '../../ink/ink-target';
import { inkTargets } from '../../services/ink-target/ink-target.service';
import { notifier } from '../../services/notifier/notifier.service';
import { preloadPdfWriter, writeInkedPdf } from '../../services/pdf/pdf-writer';
import { warnStorageFailed } from '../../services/settings/settings.service';
import { WORKSHEET_MAX_BYTES } from '../../services/storage/storage.constants';
import { nameIconButton } from '../../shell/button-name';
import { createPageRenders } from './page-renders';
import {
  BYTES_PER_MEGABYTE,
  DRAGGED_FILES_TYPE,
  PDF_CONTROL_ICON,
  PDF_NAV_ICON_SIZE,
  PDF_PAGE_MARGIN,
  PDF_SHARPEN_DELAY_MS,
} from './pdf.constants';
import {
  clampPage,
  pageRenderScale,
  pageStrokes,
  pagesAround,
  withPageInk,
  withPageShown,
  worksheetTitle,
} from './pdf.rules';
import styles from './pdf-app.css?inline';
import { WbWorksheetExport } from './worksheet-export';
import { WbWorksheetLibrary } from './worksheet-library';
import { importWorksheet, openKeptWorksheet } from './worksheet-open';

import type { AppContext } from '../../types/app.types';
import type { TextKey } from '../../types/i18n.types';
import type { InkHolder, InkSize } from '../../types/ink.types';
import type { InkCommand, InkTarget, InkTargetState } from '../../types/ink-target.types';
import type { PageRenders } from '../../types/page-renders.types';
import type { OpenWorksheet, WorksheetImportError, WorksheetOpenError } from '../../types/pdf-app.types';
import type { Result } from '../../types/result.types';
import type { StorageError, Worksheet, WorksheetId } from '../../types/storage.types';

/** What the teacher is told of a file refused. */
const REFUSAL_TEXT: Readonly<Record<WorksheetImportError, TextKey>> = {
  damaged: 'apps.pdf.refused.damaged',
  locked: 'apps.pdf.refused.locked',
  notKept: 'apps.pdf.refused.notKept',
  notLoaded: 'apps.pdf.refused.notLoaded',
  notPdf: 'apps.pdf.refused.notPdf',
  tooLarge: 'apps.pdf.refused.tooLarge',
};

const carriesFiles = (event: DragEvent): boolean => event.dataTransfer?.types.includes(DRAGGED_FILES_TYPE) ?? false;

const pixelRatio = (): number => window.devicePixelRatio || 1;

/**
 * A PDF worksheet to write on, page by page. An empty pane opens one from the Finder, by its big button or a drop, or
 * one opened before. A page shows whole across the pane, on a grey ground, drawn sharp for the board when it shows,
 * its neighbours ahead of time; large buttons turn the pages. Each page has its own ink, in the page's own units, PDF
 * points, so it stays on the words at any size and zoom. The ink is written to the Mac as it is drawn, and the page
 * shown with it, so a reload opens the same worksheet on the same page. The dock draws on the page shown, and saves the
 * page as a picture, or the whole worksheet as a PDF, each with its ink.
 */
export class WbPdfApp extends Jadis implements InkHolder {
  static readonly selector = 'wb-pdf-app';

  appContext: AppContext | undefined = undefined;

  /** The worksheet shown, with its record as last written. */
  private _open: OpenWorksheet | undefined = undefined;

  /** Its pages drawn on canvases, while they may show. */
  private _renders: PageRenders | undefined = undefined;

  /** The page whose ink the surface holds: none while a worksheet's first page is read. */
  private _shownPage: number | undefined = undefined;

  /** Each page's size in PDF points, as read once. */
  private readonly _pageSizes = new Map<number, InkSize>();

  /** Counts the pages asked for: a page read after another was asked for is not shown. */
  private _pageRequest = 0;

  /** Whether a file is being read and kept: a second one waits for it. */
  private _isImporting = false;

  /** Whether the Mac cannot keep worksheets: the database did not answer, or a write failed. */
  private _isStorageBroken = false;

  private _sharpenTimer: ReturnType<typeof setTimeout> | undefined = undefined;

  /** What the dock drives while a worksheet shows: its page's ink. There is no frame to freeze, nor instruments. */
  private readonly _commands: Readonly<Record<InkCommand, () => void>> = {
    clear: () => this._refs.surface.clear(),
    compass: () => undefined,
    freeze: () => undefined,
    redo: () => this._refs.surface.redo(),
    ruler: () => undefined,
    save: () => this.openExport(),
    setSquare: () => undefined,
    undo: () => this._refs.surface.undo(),
    unfreeze: () => undefined,
    zoomIn: () => this._refs.surface.zoomStep('in'),
    zoomOut: () => this._refs.surface.zoomStep('out'),
    zoomReset: () => this._refs.surface.resetView(),
  };

  /** What the teacher is told of a worksheet that did not open again: nothing for one removed meanwhile. */
  private readonly _openFailures: Readonly<Record<WorksheetOpenError, () => void>> = {
    damaged: () => this.refuse('damaged'),
    missing: () => undefined,
    notLoaded: () => this.refuse('notLoaded'),
    unavailable: () => this.noteStorageBroken(),
  };

  /** The ink offered to the dock while a worksheet shows: none while the list shows. */
  private readonly _ink: InkTarget = {
    inkState: () => this.inkState(),
    releaseInk: () => this._refs.surface.deselect(),
    runInk: (command) => this._commands[command](),
    useInkSettings: (settings) => {
      this._refs.surface.settings = settings;
    },
  };

  /** Saves the ink once the hand rests: set as the app connects. */
  private _saveSoon: () => void = () => undefined;

  private readonly _refs = this.useRefs((ref) => ({
    dropText: ref<HTMLSpanElement>('.drop-text'),
    export: ref(WbWorksheetExport),
    library: ref(WbWorksheetLibrary),
    next: ref<JlButton>('.next'),
    previous: ref<JlButton>('.previous'),
    reader: ref<HTMLDivElement>('.reader'),
    surface: ref(WbInkSurface),
  }));

  constructor() {
    super();
    this.useTranslation(i18n, () => this.writeTexts());
  }

  templateHtml(): Node {
    return (
      <div class="pdf">
        <WbWorksheetLibrary
          class="library"
          onPick={(file) => void this.importFile(file)}
          onOpen={(worksheetId) => void this.openKept(worksheetId)}
          onRemove={(worksheetId) => void this.removeWorksheet(worksheetId)}
        />
        <div class="reader" hidden={true}>
          <WbInkSurface
            class="surface"
            zoomable={true}
            pageMargin={PDF_PAGE_MARGIN}
            onChange={() => this.inkChanged()}
            onView={() => this.viewMoved()}
          />
          <JlButton class="turn previous" size="lg" onPress={() => void this.turnPage(-1)}>
            <JlIcon name={PDF_CONTROL_ICON.previous} size={PDF_NAV_ICON_SIZE} />
            <span class="name sr-only" />
          </JlButton>
          <JlButton class="turn next" size="lg" onPress={() => void this.turnPage(1)}>
            <JlIcon name={PDF_CONTROL_ICON.next} size={PDF_NAV_ICON_SIZE} />
            <span class="name sr-only" />
          </JlButton>
        </div>
        <div class="drop" aria-hidden="true">
          <span class="drop-text" />
        </div>
        <WbWorksheetExport />
      </div>
    );
  }

  templateCss(): string {
    return styles;
  }

  onConnect(): void {
    const context = this.appContext;
    if (!context) {
      return;
    }
    // A PDF dragged from the Finder opens here, wherever it lands in the pane, never in the browser in place of the app.
    this.on(this, 'dragover', (event) => this.dragOver(event));
    this.on(this, 'dragleave', (event) => this.dragLeft(event));
    this.on(this, 'drop', (event) => this.dropped(event));
    this._saveSoon = createInkSaver({
      isDrawing: () => this._refs.surface.isDrawing(),
      save: () => this.saveNow(),
      signal: this.killSignal,
    });
    // Leaving the page, or the pane showing another app: whatever is not written yet is, at once.
    this.on(document, 'visibilitychange', () => this.saveNow());
    // A write begun as the page hides may not end: one begun before it unloads does.
    this.on(window, 'beforeunload', () => this.saveNow());
    this.on(window, 'pagehide', () => this.saveNow());
    this.watchSize();
    this.killSignal.addEventListener('abort', () => {
      clearTimeout(this._sharpenTimer);
      this.closeWorksheet();
      context.worksheets.release(context.paneId);
    });
    void this.openFirst(context);
  }

  /**
   * Whether leaving would lose ink: only when the Mac could not keep it. Any page's, not only the one shown: the ink of
   * the pages turned from is then in memory alone.
   */
  hasInk(): boolean {
    const open = this._open;
    if (!(this._isStorageBroken && open)) {
      return false;
    }
    return this._refs.surface.strokes().length > 0 || open.worksheet.pages.some((strokes) => strokes.length > 0);
  }

  private inkState(): InkTargetState {
    const { surface } = this._refs;
    return inkStateOf({
      frame: 'none',
      history: surface.history(),
      // Saved once its page is drawn: before, there is nothing to save yet.
      save: surface.background.get() === undefined ? 'empty' : 'ready',
      zoom: surface.zoom(),
    });
  }

  /** The pane changed size, as when it is split: the page is drawn again, as sharp as its new width needs. */
  private watchSize(): void {
    if (typeof ResizeObserver === 'undefined') {
      return;
    }
    const observer = new ResizeObserver(() => this.sharpenSoon());
    observer.observe(this._refs.reader);
    this.killSignal.addEventListener('abort', () => observer.disconnect());
  }

  /** The worksheet this pane showed before a reload, unless the other pane shows it now; else the list. */
  private async openFirst(context: AppContext): Promise<void> {
    const remembered = context.worksheets.remembered(context.paneId);
    if (remembered !== undefined && !context.worksheets.takenFrom(context.paneId).has(remembered)) {
      await this.openKept(remembered);
      return;
    }
    await this.showLibrary();
  }

  /** A file from the Finder, in place of what the pane shows: after asking, as leaving does, if its ink would be lost. */
  private async importFile(file: File): Promise<void> {
    const context = this.appContext;
    if (!context || this._isImporting) {
      return;
    }
    // A second file dropped while the first one's question waits is not read twice.
    if (!(await this.mayLeave()) || this._isImporting) {
      return;
    }
    const imported = await this.importBusy({ context, file });
    if (!imported.ok) {
      this.refuse(imported.error);
      return;
    }
    // Kept, but the pane shows another app now: the worksheet waits in the list.
    if (!this.isConnected) {
      imported.value.document.close();
      return;
    }
    this.present(imported.value);
  }

  /** Reads and keeps the file while the open button spins: it stops, and the pane takes files again, whatever comes. */
  private async importBusy({
    context,
    file,
  }: {
    readonly context: AppContext;
    readonly file: File;
  }): Promise<Result<OpenWorksheet, WorksheetImportError>> {
    this._isImporting = true;
    this._refs.library.showBusy(true);
    try {
      return await importWorksheet({ file, now: Date.now(), repository: context.worksheets });
    } finally {
      this._isImporting = false;
      this._refs.library.showBusy(false);
    }
  }

  private refuse(error: WorksheetImportError): void {
    notifier.notify({
      heading: i18n.t('apps.pdf.refused.heading'),
      text: i18n.t(REFUSAL_TEXT[error], {
        ...platformWords(),
        limit: WORKSHEET_MAX_BYTES / BYTES_PER_MEGABYTE,
      }),
      tone: 'warn',
    });
  }

  /** A worksheet kept on the Mac, opened again: one gone, or unreadable, leaves the list showing. */
  private async openKept(worksheetId: WorksheetId): Promise<void> {
    const context = this.appContext;
    if (!context) {
      return;
    }
    const opened = await openKeptWorksheet({ id: worksheetId, repository: context.worksheets });
    if (!opened.ok) {
      await this.openFailed(opened.error);
      return;
    }
    // The other pane opened it meanwhile: two panes never write one worksheet's ink.
    const isTaken = context.worksheets.takenFrom(context.paneId).has(worksheetId);
    if (this.isConnected && !isTaken) {
      this.present(opened.value);
      return;
    }
    opened.value.document.close();
    if (!this.isConnected) {
      return;
    }
    await this.showLibrary();
  }

  /** A worksheet that did not open again: the list shows, and says why when the teacher can do something. */
  private async openFailed(error: WorksheetOpenError): Promise<void> {
    if (!this.isConnected) {
      return;
    }
    this._openFailures[error]();
    await this.showLibrary();
  }

  /** Shows a worksheet in place of the list, or of another worksheet, on the page it showed last. */
  private present(open: OpenWorksheet): void {
    const context = this.appContext;
    if (!context) {
      open.document.close();
      return;
    }
    this.closeWorksheet();
    this._open = open;
    this._renders = createPageRenders(open.document);
    context.worksheets.claim({ paneId: context.paneId, worksheetId: open.worksheet.id });
    // What writes the PDF loads now: saving it later asks nothing of the network.
    preloadPdfWriter();
    void this.showPage(clampPage(open.worksheet.pageShown, open.document.pageCount));
  }

  /** Lets the worksheet shown go, its ink written first: its PDF, its pages' canvases, and the dock's hold on it. */
  private closeWorksheet(): void {
    const open = this._open;
    if (!open) {
      return;
    }
    this.saveNow();
    this._open = undefined;
    this._shownPage = undefined;
    this._pageRequest += 1;
    this._pageSizes.clear();
    this._refs.surface.background.set(undefined);
    this._refs.surface.load([]);
    this._renders?.clear();
    this._renders = undefined;
    open.document.close();
    this.appContext?.offerInk(undefined);
  }

  /** The list in place of the worksheet: the pane forgets it, so a reload shows the list too. */
  private async showLibrary(): Promise<void> {
    const context = this.appContext;
    if (!context) {
      return;
    }
    this.closeWorksheet();
    context.worksheets.release(context.paneId);
    this._refs.reader.hidden = true;
    this._refs.library.hidden = false;
    this.drawHeading();
    const listed = await context.worksheets.list();
    if (!this.isConnected) {
      return;
    }
    this._refs.library.show({
      taken: context.worksheets.takenFrom(context.paneId),
      worksheets: this.storedOr({ fallback: [], stored: listed }),
    });
  }

  /** Back to the list from a worksheet: its ink is written already, so nothing is asked unless the Mac failed. */
  private async leaveWorksheet(): Promise<void> {
    if (!(await this.mayLeave())) {
      return;
    }
    await this.showLibrary();
  }

  /** Whether the worksheet may go: at once when its ink is kept; after asking when the Mac failed to keep it. */
  private async mayLeave(): Promise<boolean> {
    if (!this.hasInk()) {
      return true;
    }
    return notifier.confirm({
      cancelLabel: i18n.t('inkGuard.cancel'),
      confirmLabel: i18n.t('inkGuard.confirm'),
      heading: i18n.t('inkGuard.heading'),
      text: i18n.t('inkGuard.text'),
      tone: 'danger',
    });
  }

  /** Removes a worksheet from the Mac, unless the other pane opened it since the list showed: the list shows it so. */
  private async removeWorksheet(worksheetId: WorksheetId): Promise<void> {
    const context = this.appContext;
    if (!context) {
      return;
    }
    if (context.worksheets.takenFrom(context.paneId).has(worksheetId)) {
      await this.showLibrary();
      return;
    }
    const removed = await context.worksheets.remove(worksheetId);
    if (!removed.ok) {
      warnStorageFailed();
      return;
    }
    await this.showLibrary();
  }

  /**
   * Shows a page: the ink of the page before is written, the new page's ink loaded in its own units, the page fitted to
   * the pane's width from its top, then drawn, then its neighbours ahead of time.
   */
  private async showPage(page: number): Promise<void> {
    const open = this._open;
    const renders = this._renders;
    if (!(open && renders)) {
      return;
    }
    this._pageRequest += 1;
    const request = this._pageRequest;
    const size = await this.pageSizeOf(page);
    // The same worksheet, though its record may have been written meanwhile: each write makes a new one.
    if (!(request === this._pageRequest && this._open?.document === open.document && this.isConnected)) {
      return;
    }
    if (!size) {
      await this.pageFailed();
      return;
    }
    this.saveNow();
    const { surface } = this._refs;
    this._shownPage = page;
    surface.content.set(size);
    const drawn = renders.drawn(page);
    surface.background.set(drawn ? { image: drawn, size } : undefined);
    surface.load(pageStrokes(this._open.worksheet, page));
    renders.keep(pagesAround(page, open.document.pageCount));
    this.keepPageShown(page);
    this._refs.library.hidden = true;
    this._refs.reader.hidden = false;
    this.appContext?.offerInk(this._ink);
    this.drawPageControls();
    this.drawHeading();
    inkTargets.refresh(this._ink);
    await this.drawPage();
    this.drawNeighbours();
  }

  /** A page the file cannot give: a worksheet that cannot show its first page goes back to the list, saying why. */
  private async pageFailed(): Promise<void> {
    if (this._shownPage !== undefined) {
      return;
    }
    this.refuse('damaged');
    await this.showLibrary();
  }

  private async turnPage(step: number): Promise<void> {
    const open = this._open;
    const page = this._shownPage;
    if (!(open && page !== undefined)) {
      return;
    }
    const next = page + step;
    if (next < 1 || next > open.document.pageCount) {
      return;
    }
    await this.showPage(next);
  }

  private async pageSizeOf(page: number): Promise<InkSize | undefined> {
    const known = this._pageSizes.get(page);
    if (known) {
      return known;
    }
    const read = await this._open?.document.pageSize(page);
    if (!read?.ok) {
      return undefined;
    }
    this._pageSizes.set(page, read.value);
    return read.value;
  }

  /** How many CSS pixels a point of this page takes with the view at 100 %: the page fitted to the pane's width. */
  private fittedScaleOf(size: InkSize): number {
    const { surface } = this._refs;
    return fitWidth(size, {
      box: { height: surface.clientHeight, width: surface.clientWidth },
      margin: PDF_PAGE_MARGIN,
    }).scale;
  }

  /** The page shown, drawn as sharp as the board, its width in the pane and the zoom need; then shown under its ink. */
  private async drawPage(): Promise<void> {
    const page = this._shownPage;
    const renders = this._renders;
    const size = page === undefined ? undefined : this._pageSizes.get(page);
    if (!(page !== undefined && renders && size)) {
      return;
    }
    const { surface } = this._refs;
    const scale = pageRenderScale({
      fittedScale: this.fittedScaleOf(size),
      pixelRatio: pixelRatio(),
      size,
      zoom: surface.zoom(),
    });
    const canvas = await renders.render({ pageNumber: page, scale });
    if (!canvas || page !== this._shownPage || renders !== this._renders) {
      return;
    }
    if (surface.background.get()?.image !== canvas) {
      surface.background.set({ image: canvas, size });
    }
    inkTargets.refresh(this._ink);
  }

  /** The pages before and after the one shown, drawn ahead of time at 100 %: turning to them shows them at once. */
  private drawNeighbours(): void {
    const open = this._open;
    const page = this._shownPage;
    const renders = this._renders;
    if (!(open && page !== undefined && renders)) {
      return;
    }
    pagesAround(page, open.document.pageCount)
      .slice(1)
      .forEach((neighbour) => {
        void this.pageSizeOf(neighbour).then((size) => {
          if (!size || renders !== this._renders) {
            return;
          }
          const fittedScale = this.fittedScaleOf(size);
          void renders.render({
            pageNumber: neighbour,
            scale: pageRenderScale({ fittedScale, pixelRatio: pixelRatio(), size, zoom: 1 }),
          });
        });
      });
  }

  /** The view or the pane changed: once it rests, the page is drawn again if it now needs to be sharper. */
  private sharpenSoon(): void {
    clearTimeout(this._sharpenTimer);
    this._sharpenTimer = setTimeout(() => void this.drawPage(), PDF_SHARPEN_DELAY_MS);
  }

  private viewMoved(): void {
    inkTargets.refresh(this._ink);
    this.sharpenSoon();
  }

  /** A stroke ended, or was undone: it is written once the hand rests, and the dock shows what undo, redo and clear can do now. */
  private inkChanged(): void {
    this._saveSoon();
    inkTargets.refresh(this._ink);
  }

  /** The page shown is kept with the worksheet: a reload opens it again. */
  private keepPageShown(page: number): void {
    const open = this._open;
    if (!open || open.worksheet.pageShown === page) {
      return;
    }
    this.writeWorksheet(withPageShown(open.worksheet, { now: Date.now(), page }));
  }

  /** The page's ink, written if it changed since it was last written or read. */
  private saveNow(): void {
    const open = this._open;
    const page = this._shownPage;
    if (!(open && page !== undefined)) {
      return;
    }
    const strokes = this._refs.surface.strokes();
    if (strokes === pageStrokes(open.worksheet, page)) {
      return;
    }
    this.writeWorksheet(withPageInk(open.worksheet, { now: Date.now(), page, strokes }));
  }

  private writeWorksheet(worksheet: Worksheet): void {
    const open = this._open;
    const context = this.appContext;
    if (!(open && context)) {
      return;
    }
    this._open = { ...open, worksheet };
    void context.worksheets.save(worksheet).then((written) => this.afterSave(written));
  }

  private afterSave(written: Result<void, StorageError>): void {
    if (written.ok) {
      this._isStorageBroken = false;
      this.drawHeading();
      return;
    }
    this.noteStorageBroken();
  }

  /** What the database gave, or the fallback when it failed. */
  private storedOr<T>({ fallback, stored }: { readonly fallback: T; readonly stored: Result<T, StorageError> }): T {
    if (stored.ok) {
      return stored.value;
    }
    this.noteStorageBroken();
    return fallback;
  }

  private noteStorageBroken(): void {
    this._isStorageBroken = true;
    warnStorageFailed();
    this.drawHeading();
  }

  /**
   * "Save": the dialog that saves the page shown as a picture or the whole worksheet as a PDF. The PDF holds the ink as
   * it shows now, the page shown's last stroke included, and is made from the file open in the pane, not the database:
   * it saves also when the Mac failed to keep the worksheet.
   */
  private openExport(): void {
    const open = this._open;
    const page = this._shownPage;
    if (!(open && page !== undefined)) {
      return;
    }
    const { pages } = withPageInk(open.worksheet, { now: Date.now(), page, strokes: this._refs.surface.strokes() });
    this._refs.export.open({
      name: open.worksheet.name,
      page,
      preparePdf: () => writeInkedPdf({ bytes: open.bytes, pages }),
      savePicture: () => this.savePicture(),
    });
  }

  /**
   * The page as a picture: the whole page shown, at its width in the pane times the screen's density, whatever the
   * zoom, with its ink, as a PNG named as the shared screen's are; never larger than a canvas holds, as the page's own
   * renders. Synchronous: Safari downloads only within the tap.
   */
  private savePicture(): void {
    const page = this._shownPage;
    const size = page === undefined ? undefined : this._pageSizes.get(page);
    const background = this._refs.surface.background.get();
    if (!(size && background)) {
      return;
    }
    const canvas = renderScaledInkImage({
      background,
      scale: pageRenderScale({ fittedScale: this.fittedScaleOf(size), pixelRatio: pixelRatio(), size, zoom: 1 }),
      strokes: this._refs.surface.strokes(),
    });
    downloadCanvas(canvas, `${i18n.t('ink.fileName', { stamp: fileStamp(new Date()) })}.png`);
  }

  private dragOver(event: DragEvent): void {
    if (!carriesFiles(event)) {
      return;
    }
    event.preventDefault();
    this.toggleClass('dropping', true);
    if (!event.dataTransfer) {
      return;
    }
    event.dataTransfer.dropEffect = 'copy';
  }

  private dragLeft(event: DragEvent): void {
    const into = event.relatedTarget;
    if (into instanceof Node && (into === this || this.contains(into))) {
      return;
    }
    this.toggleClass('dropping', false);
  }

  private dropped(event: DragEvent): void {
    if (!carriesFiles(event)) {
      return;
    }
    event.preventDefault();
    this.toggleClass('dropping', false);
    const file = event.dataTransfer?.files[0];
    if (!file) {
      return;
    }
    void this.importFile(file);
  }

  private drawPageControls(): void {
    const open = this._open;
    const page = this._shownPage ?? 1;
    const pageCount = open?.document.pageCount ?? 1;
    this._refs.previous.disabled.set(page <= 1);
    this._refs.next.disabled.set(page >= pageCount);
  }

  /** The pane's header: the worksheet's name and page, whether the Mac keeps it, and the way back to the list. */
  private drawHeading(): void {
    const open = this._open;
    const page = this._shownPage;
    this.appContext?.showHeading({
      action: open
        ? { icon: PDF_CONTROL_ICON.list, label: i18n.t('apps.pdf.list.action'), run: () => void this.leaveWorksheet() }
        : undefined,
      drawsOwnBar: false,
      status: open ? i18n.t(this._isStorageBroken ? 'apps.pdf.notSaved' : 'apps.pdf.saved', platformWords()) : '',
      subject:
        open && page !== undefined
          ? i18n.t('apps.pdf.heading', {
              count: open.document.pageCount,
              name: worksheetTitle(open.worksheet.name),
              page,
            })
          : '',
    });
  }

  private writeTexts(): void {
    const { dropText, next, previous } = this._refs;
    nameIconButton(previous, i18n.t('apps.pdf.previous'));
    nameIconButton(next, i18n.t('apps.pdf.next'));
    dropText.textContent = i18n.t('apps.pdf.drop');
    this.drawHeading();
  }
}

WbPdfApp.register();
