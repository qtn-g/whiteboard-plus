import { Jadis } from '@jadis/core';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { WbPdfApp } from '../../src/apps/pdf/pdf-app';
import { i18n } from '../../src/i18n/i18n';
import { DEFAULT_INK_SETTINGS } from '../../src/ink/ink.constants';
import { downloadCanvas } from '../../src/ink/ink-download';
import { boards } from '../../src/services/boards/boards.service';
import { downloadBlob } from '../../src/services/file-save/download';
import { inkTargets } from '../../src/services/ink-target/ink-target.service';
import { layout } from '../../src/services/layout/layout.service';
import { notifier } from '../../src/services/notifier/notifier.service';
import { openPdf } from '../../src/services/pdf/pdf.service';
import { writeInkedPdf } from '../../src/services/pdf/pdf-writer';
import { screenShare } from '../../src/services/screen-share/screen-share.service';
import { WbDatabase } from '../../src/services/storage/database';
import { WORKSHEET_MAX_BYTES } from '../../src/services/storage/storage.constants';
import { createWorksheetRepository } from '../../src/services/storage/worksheet.repository';
import { createWorksheetStore } from '../../src/services/worksheets/worksheets.service';
import { stubModalDialogs } from './support/fake-capture';
import { pointer } from './support/pointer';

// The PDF library sits behind its module: the app is tested with a PDF of its own making, with no worker.
vi.mock('../../src/services/pdf/pdf.service', () => ({ openPdf: vi.fn() }));

// A toast or a dialog needs browser features jsdom lacks: what the teacher is told is checked by these mocks.
vi.mock('../../src/services/notifier/notifier.service', () => ({
  notifier: { confirm: vi.fn(() => Promise.resolve(true)), notify: vi.fn(), offer: vi.fn() },
}));

vi.mock('../../src/services/settings/settings.service', async (original) => ({
  ...(await original()),
  warnStorageFailed: vi.fn(),
}));

vi.mock('../../src/ink/ink-download', async (original) => ({ ...(await original()), downloadCanvas: vi.fn() }));

// The PDF with its ink is made by pdf-lib behind its module: the app is tested with bytes of its own making.
vi.mock('../../src/services/pdf/pdf-writer', () => ({ preloadPdfWriter: vi.fn(), writeInkedPdf: vi.fn() }));

// jsdom downloads nothing: what lands in the downloads is checked by this mock.
vi.mock('../../src/services/file-save/download', () => ({ downloadBlob: vi.fn() }));

import type { JlButton, JlDialog } from '@syware/jlib';
import type { WbWorksheetLibrary } from '../../src/apps/pdf/worksheet-library';
import type { WbInkSurface } from '../../src/ink/ink-surface';
import type { PaneHeading } from '../../src/types/app.types';
import type { InkTarget } from '../../src/types/ink-target.types';
import type { PaneId } from '../../src/types/layout.types';
import type { PdfDocument } from '../../src/types/pdf.types';
import type { PdfWriteError } from '../../src/types/pdf-writer.types';
import type { Result } from '../../src/types/result.types';
import type { Settings, SettingsService } from '../../src/types/storage.types';
import type { WorksheetStore } from '../../src/types/worksheets.types';

const PAGE_COUNT = 4;

/** A PDF of four A4 pages, drawn at once on empty canvases. */
const fakeDocument = (): PdfDocument => ({
  close: vi.fn(),
  pageCount: PAGE_COUNT,
  pagePicture: () => Promise.resolve({ ok: true, value: 'data:image/jpeg;base64,AA' }),
  pageSize: () => Promise.resolve({ ok: true, value: { height: 842, width: 595 } }),
  renderPage: () => Promise.resolve({ ok: true, value: document.createElement('canvas') }),
});

const pdfFile = (name = 'Les fractions.pdf'): File =>
  new File([new TextEncoder().encode('%PDF-1.7\n% a worksheet')], name, { type: 'application/pdf' });

const memorySettings = (initial: Partial<Settings> = {}): Pick<SettingsService, 'get' | 'set'> => {
  let kept: Partial<Settings> = initial;
  return {
    get: (key) => kept[key],
    set: (key, value) => {
      kept = { ...kept, [key]: value };
    },
  };
};

const databases: WbDatabase[] = [];

/** The worksheets of one Mac: a database of its own, and what its panes showed. */
const createMac = (): WorksheetStore => {
  const database = new WbDatabase(`test-${crypto.randomUUID()}`);
  databases.push(database);
  return createWorksheetStore({ repository: createWorksheetRepository(database), settings: memorySettings() });
};

/**
 * The same Mac after a reload: the same database, and the panes' worksheets as the settings kept them, read again by a
 * new page. The page before is gone without its panes letting go of anything.
 */
const reloadMac = (before: WorksheetStore, database: WbDatabase): WorksheetStore => {
  const remembered = before.remembered('pane-1');
  return createWorksheetStore({
    repository: createWorksheetRepository(database),
    settings: memorySettings(remembered ? { worksheetOfPane: { 'pane-1': remembered } } : {}),
  });
};

/** A pane of the worksheets app: what it told its header, the ink it offered the dock. */
const openApp = async ({ paneId = 'pane-1', worksheets }: { paneId?: PaneId; worksheets: WorksheetStore }) => {
  const headings: PaneHeading[] = [];
  const offered: (InkTarget | undefined)[] = [];
  const app = new WbPdfApp();
  app.appContext = {
    boards,
    layout,
    offerInk: (target) => offered.push(target),
    paneId,
    screenShare,
    showHeading: (heading) => headings.push(heading),
    worksheets,
  };
  document.body.append(app);
  await Jadis.settled();
  const root = app.shadowRoot;
  const library = root?.querySelector<WbWorksheetLibrary>('wb-worksheet-library');
  const surface = root?.querySelector<WbInkSurface>('wb-ink-surface');
  const reader = root?.querySelector<HTMLElement>('.reader');
  const canvas = surface?.shadowRoot?.querySelector('.live');
  if (!(library && surface && reader && canvas)) {
    throw new Error('The worksheets app is not drawn.');
  }
  const heading = (): PaneHeading | undefined => headings.at(-1);
  const pick = (file: File): void => {
    library.events.emit('pick', file);
  };
  const draw = (at: readonly [number, number]): void => {
    pointer(canvas).down(at);
    pointer(canvas).up(at);
  };
  const press = (name: 'previous' | 'next'): void => {
    root?.querySelector(`.${name}`)?.dispatchEvent(new CustomEvent('press'));
  };
  const showsPage = async (page: number): Promise<void> => {
    await vi.waitFor(() => expect(heading()?.subject).toBe(`Les fractions · ${page} / ${PAGE_COUNT}`));
  };
  return { app, draw, heading, library, offered, pick, press, reader, root, showsPage, surface };
};

const keptPages = async (worksheets: WorksheetStore): Promise<number[][]> => {
  const listed = await worksheets.list();
  return listed.ok ? listed.value.map((worksheet) => worksheet.pages.map((page) => page.length)) : [];
};

/** The worksheet's PDF as the writer gives it, ink and all. */
const INKED_PDF = new TextEncoder().encode('%PDF-1.7\n% the worksheet with its ink');

/** A preparation of the PDF that waits until the test lets it finish. */
const holdPreparation = () => {
  let finish: (result: Result<Uint8Array, PdfWriteError>) => void = () => undefined;
  vi.mocked(writeInkedPdf).mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  return { finish: (result: Result<Uint8Array, PdfWriteError> = { ok: true, value: INKED_PDF }) => finish(result) };
};

/** What the save window was asked for and given: the name, the types, and the bytes written. */
interface PickedFile {
  readonly options: { readonly suggestedName: string; readonly types: unknown };
  readonly written: Blob[];
}

/** Chrome's save window: it gives the place picked, or fails as told. */
const fakeSaveWindow = ({
  refusal,
  writeFailure,
}: {
  readonly refusal?: string;
  readonly writeFailure?: boolean;
} = {}): PickedFile[] => {
  const picked: PickedFile[] = [];
  const showSaveFilePicker = vi.fn((options: PickedFile['options']) => {
    if (refusal) {
      return Promise.reject(new DOMException('Refused', refusal));
    }
    const file: PickedFile = { options, written: [] };
    picked.push(file);
    return Promise.resolve({
      createWritable: () =>
        Promise.resolve({
          close: () => Promise.resolve(),
          write: (blob: Blob) => {
            if (writeFailure) {
              return Promise.reject(new DOMException('The USB key is gone', 'NotFoundError'));
            }
            file.written.push(blob);
            return Promise.resolve();
          },
        }),
      name: options.suggestedName,
    });
  });
  Object.defineProperty(window, 'showSaveFilePicker', { configurable: true, value: showSaveFilePicker });
  return picked;
};

/** The dialog "Enregistrer" opens on a worksheet, as the teacher sees and taps it. */
const exportDialogOf = (root: ShadowRoot | null | undefined) => {
  const element = root?.querySelector('wb-worksheet-export');
  const shadow = element?.shadowRoot;
  const dialog = shadow?.querySelector<JlDialog>('jl-dialog');
  const page = shadow?.querySelector<HTMLButtonElement>('.choice.page');
  const pdf = shadow?.querySelector<HTMLButtonElement>('.choice.document');
  const close = shadow?.querySelector<JlButton>('.close');
  if (!(dialog && page && pdf && close)) {
    throw new Error('The dialog to save a worksheet is not drawn.');
  }
  const textOf = (choice: HTMLElement, part: 'name' | 'hint'): string =>
    choice.querySelector(`.${part}`)?.textContent ?? '';
  return {
    close: () => close.events.emit('press'),
    closeLabel: () => close.label.get(),
    dialog,
    isOpen: () => dialog.open.get(),
    page,
    pageText: () => [textOf(page, 'name'), textOf(page, 'hint')],
    pdf,
    pdfText: () => [textOf(pdf, 'name'), textOf(pdf, 'hint')],
  };
};

describe('wb-pdf-app', () => {
  let attachment = new AbortController();

  /** The dock drives the ink the app offered last, as its pane does while it is focused. */
  const attachOffered = (offered: readonly (InkTarget | undefined)[]): void => {
    const target = offered.at(-1);
    if (!target) {
      throw new Error('No ink offered.');
    }
    inkTargets.attach(target, { signal: attachment.signal });
  };

  beforeAll(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    stubModalDialogs();
  });

  beforeEach(() => {
    attachment = new AbortController();
    vi.mocked(openPdf).mockImplementation(() => Promise.resolve({ ok: true, value: fakeDocument() }));
    vi.mocked(writeInkedPdf).mockImplementation(() => Promise.resolve({ ok: true, value: INKED_PDF }));
  });

  afterEach(async () => {
    Reflect.deleteProperty(window, 'showSaveFilePicker');
    vi.useRealTimers();
    await i18n.setLocale('fr');
    attachment.abort();
    inkTargets.choose(DEFAULT_INK_SETTINGS);
    document.body.replaceChildren();
    vi.clearAllMocks();
    await Promise.all(databases.splice(0).map((database) => database.delete()));
  });

  it('opens on its big button, with no worksheet, no header subject and no ink for the dock', async () => {
    const { heading, library, offered, reader } = await openApp({ worksheets: createMac() });

    expect(library.shadowRoot?.querySelector<JlButton>('.open')?.label.get()).toBe('Ouvrir une fiche PDF');
    expect(library.shadowRoot?.querySelector<HTMLInputElement>('.input')?.accept).toBe('application/pdf,.pdf');
    expect(library.shadowRoot?.querySelector<HTMLElement>('.kept')?.hidden).toBe(true);
    expect(reader.hidden).toBe(true);
    expect(heading()).toMatchObject({ action: undefined, status: '', subject: '' });
    expect(offered.filter(Boolean)).toEqual([]);
  });

  it('opens a PDF on its first page, named without .pdf, kept on the Mac', async () => {
    const worksheets = createMac();
    const { heading, offered, pick, reader, showsPage } = await openApp({ worksheets });

    pick(pdfFile());

    await showsPage(1);
    expect(heading()?.status).toBe('Enregistré sur ce Mac');
    expect(reader.hidden).toBe(false);
    expect(offered.at(-1)).toBeDefined();
    expect(await keptPages(worksheets)).toEqual([[0, 0, 0, 0]]);
  });

  it('turns the pages with its buttons, disabled at the first and last page', async () => {
    const { pick, press, root, showsPage } = await openApp({ worksheets: createMac() });
    pick(pdfFile());
    await showsPage(1);
    const isDisabled = (name: string): boolean | undefined => root?.querySelector(`.${name}`)?.hasAttribute('disabled');

    expect([isDisabled('previous'), isDisabled('next')]).toEqual([true, false]);
    press('next');
    await showsPage(2);
    expect([isDisabled('previous'), isDisabled('next')]).toEqual([false, false]);
    press('next');
    await showsPage(3);
    press('next');
    await showsPage(4);
    expect([isDisabled('previous'), isDisabled('next')]).toEqual([false, true]);
    press('next');
    press('previous');
    await showsPage(3);
  });

  it('keeps each page’s ink on its page, written as it is drawn', async () => {
    const worksheets = createMac();
    const { draw, pick, press, showsPage, surface } = await openApp({ worksheets });
    pick(pdfFile());
    await showsPage(1);

    press('next');
    await showsPage(2);
    draw([100, 200]);
    draw([120, 220]);
    await vi.waitFor(async () => expect(await keptPages(worksheets)).toEqual([[0, 2, 0, 0]]));
    press('previous');
    await showsPage(1);
    expect(surface.strokes()).toEqual([]);
    draw([10, 10]);
    press('next');
    await showsPage(2);

    expect(surface.strokes().map((stroke) => stroke.points[0])).toEqual([
      [100, 200],
      [120, 220],
    ]);
    await vi.waitFor(async () => expect(await keptPages(worksheets)).toEqual([[1, 2, 0, 0]]));
  });

  it('drives the page shown from the dock: undo, redo and clear', async () => {
    const { draw, offered, pick, showsPage, surface } = await openApp({ worksheets: createMac() });
    pick(pdfFile());
    await showsPage(1);
    attachOffered(offered);
    draw([30, 40]);

    inkTargets.run('undo');
    expect(surface.strokes()).toEqual([]);
    inkTargets.run('redo');
    expect(surface.strokes()).toHaveLength(1);
    inkTargets.run('clear');
    expect(surface.strokes()).toEqual([]);
    expect(inkTargets.current().target).toMatchObject({ canUndo: true, frame: 'none', zoom: 1 });
  });

  it('opens the same worksheet on the page shown last, with its ink, after a reload', async () => {
    const worksheets = createMac();
    const first = await openApp({ worksheets });
    first.pick(pdfFile());
    await first.showsPage(1);
    first.press('next');
    await first.showsPage(2);
    first.draw([50, 60]);
    await vi.waitFor(async () => expect(await keptPages(worksheets)).toEqual([[0, 1, 0, 0]]));
    const [database] = databases;
    if (!database) {
      throw new Error('No database.');
    }
    document.body.replaceChildren();

    const again = await openApp({ worksheets: reloadMac(worksheets, database) });

    await again.showsPage(2);
    expect(again.surface.strokes().map((stroke) => stroke.points[0])).toEqual([[50, 60]]);
  });

  /** A worksheet open on its first page, the dock driving it, ready to save. */
  const openToSave = async (worksheets = createMac()) => {
    const opened = await openApp({ worksheets });
    opened.pick(pdfFile());
    await opened.showsPage(1);
    attachOffered(opened.offered);
    await vi.waitFor(() => expect(inkTargets.current().target?.save).toBe('ready'));
    return opened;
  };

  /** "Enregistrer", then the PDF prepared: "Toute la fiche en PDF" can be tapped. */
  const openDialogReady = async (root: ShadowRoot | null | undefined) => {
    inkTargets.run('save');
    const saving = exportDialogOf(root);
    await vi.waitFor(() => expect(saving.pdf.disabled).toBe(false));
    return saving;
  };

  it('has nothing to save while its page is still being drawn', async () => {
    const drawing: PdfDocument = { ...fakeDocument(), renderPage: () => new Promise(() => undefined) };
    vi.mocked(openPdf).mockResolvedValueOnce({ ok: true, value: drawing });
    const { offered, pick, showsPage } = await openApp({ worksheets: createMac() });
    pick(pdfFile());
    await showsPage(1);
    attachOffered(offered);

    expect(inkTargets.current().target?.save).toBe('empty');
  });

  it('opens a dialog on "Enregistrer", named after the worksheet, with its two choices, and saves nothing by itself', async () => {
    const { root } = await openToSave();

    inkTargets.run('save');

    const saving = exportDialogOf(root);
    expect(saving.isOpen()).toBe(true);
    expect(saving.dialog.heading.get()).toBe('Enregistrer « Les fractions »');
    expect(saving.pageText()).toEqual(['Cette page en image', 'La page 1 avec ce qui est écrit dessus, en PNG.']);
    expect(saving.pdfText()[0]).toBe('Toute la fiche en PDF');
    expect(saving.closeLabel()).toBe('Fermer');
    expect(vi.mocked(downloadCanvas)).not.toHaveBeenCalled();
    expect(vi.mocked(downloadBlob)).not.toHaveBeenCalled();
  });

  it('saves the page shown with its ink as a PNG named as the shared screen’s, within the tap, and closes', async () => {
    const { draw, root } = await openToSave();
    draw([10, 10]);
    inkTargets.run('save');
    const saving = exportDialogOf(root);

    saving.page.click();

    expect(vi.mocked(downloadCanvas)).toHaveBeenCalledWith(
      expect.any(HTMLCanvasElement),
      expect.stringMatching(/^Whiteboard\+ \d{4}-\d\d-\d\d \d\d\.\d\d\.png$/u),
    );
    expect(saving.isOpen()).toBe(false);
  });

  it('greys the PDF while it is prepared, then offers it', async () => {
    const preparation = holdPreparation();
    const { root } = await openToSave();

    inkTargets.run('save');

    const saving = exportDialogOf(root);
    expect(saving.pdf.disabled).toBe(true);
    expect(saving.pdfText()[1]).toBe('Préparation du PDF…');
    preparation.finish();
    await vi.waitFor(() => expect(saving.pdf.disabled).toBe(false));
    expect(saving.pdfText()[1]).toBe('Chaque page avec ce qui est écrit dessus, à imprimer ou à envoyer aux familles.');
  });

  it('writes the PDF where the teacher picks in the save window, then says so', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 21, 14, 30));
    const picked = fakeSaveWindow();
    const { root } = await openToSave();
    const saving = await openDialogReady(root);

    saving.pdf.click();

    await vi.waitFor(() => expect(saving.isOpen()).toBe(false));
    expect(picked.map(({ options }) => options)).toEqual([
      {
        suggestedName: 'Les fractions annotée 2026-12-21 14.30.pdf',
        types: [{ accept: { 'application/pdf': ['.pdf'] }, description: 'Document PDF' }],
      },
    ]);
    const [written] = picked[0]?.written ?? [];
    expect((await written?.text())?.startsWith('%PDF-')).toBe(true);
    expect(vi.mocked(notifier.notify)).toHaveBeenCalledWith({
      heading: 'PDF enregistré',
      text: '« Les fractions annotée 2026-12-21 14.30.pdf » est enregistré.',
      tone: 'ok',
    });
    expect(vi.mocked(downloadBlob)).not.toHaveBeenCalled();
  });

  it('stays as it was, saying nothing, when the save window is cancelled', async () => {
    fakeSaveWindow({ refusal: 'AbortError' });
    const { root } = await openToSave();
    const saving = await openDialogReady(root);

    saving.pdf.click();

    await vi.waitFor(() => expect(saving.pdf.disabled).toBe(false));
    expect(saving.isOpen()).toBe(true);
    expect(vi.mocked(notifier.notify)).not.toHaveBeenCalled();
    expect(vi.mocked(downloadBlob)).not.toHaveBeenCalled();
  });

  it('warns when the PDF cannot be written where picked, and stays ready to try again', async () => {
    fakeSaveWindow({ writeFailure: true });
    const { root } = await openToSave();
    const saving = await openDialogReady(root);

    saving.pdf.click();

    await vi.waitFor(() =>
      expect(vi.mocked(notifier.notify)).toHaveBeenCalledWith({
        heading: 'PDF non enregistré',
        text: 'Il n’a pas pu être écrit à cet endroit. Réessayez, ou choisissez un autre endroit.',
        tone: 'warn',
      }),
    );
    expect(saving.isOpen()).toBe(true);
    expect(saving.pdf.disabled).toBe(false);
  });

  it('downloads the PDF within the tap where the browser has no save window, as Safari', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 21, 14, 30));
    const { root } = await openToSave();
    const saving = await openDialogReady(root);

    saving.pdf.click();

    expect(vi.mocked(downloadBlob)).toHaveBeenCalledWith(
      expect.any(Blob),
      'Les fractions annotée 2026-12-21 14.30.pdf',
    );
    await vi.waitFor(() => expect(saving.isOpen()).toBe(false));
    expect(vi.mocked(notifier.notify)).toHaveBeenCalledWith({
      heading: 'PDF enregistré',
      text: '« Les fractions annotée 2026-12-21 14.30.pdf » est dans les téléchargements.',
      tone: 'ok',
    });
  });

  it('downloads the PDF when the browser refuses to open its save window', async () => {
    fakeSaveWindow({ refusal: 'SecurityError' });
    const { root } = await openToSave();
    const saving = await openDialogReady(root);

    saving.pdf.click();

    await vi.waitFor(() => expect(vi.mocked(downloadBlob)).toHaveBeenCalledTimes(1));
    await vi.waitFor(() => expect(saving.isOpen()).toBe(false));
    expect(vi.mocked(notifier.notify)).toHaveBeenCalledWith(
      expect.objectContaining({ text: expect.stringContaining('est dans les téléchargements.') }),
    );
  });

  it('puts in the PDF the ink as it shows, from the file in the pane, also when the Mac failed to keep it', async () => {
    const worksheets = createMac();
    const { draw, press, showsPage } = await openToSave(worksheets);
    vi.spyOn(worksheets, 'save').mockResolvedValue({ error: 'failed', ok: false });
    vi.spyOn(worksheets, 'file').mockResolvedValue({ error: 'unavailable', ok: false });
    press('next');
    await showsPage(2);
    draw([40, 50]);

    inkTargets.run('save');

    expect(vi.mocked(writeInkedPdf)).toHaveBeenCalledTimes(1);
    const [inked] = vi.mocked(writeInkedPdf).mock.calls[0] ?? [];
    expect(inked?.pages.map((strokes) => strokes.length)).toEqual([0, 1, 0, 0]);
    expect(inked && new TextDecoder().decode(inked.bytes)).toBe('%PDF-1.7\n% a worksheet');
  });

  it('says to reload when the PDF cannot be prepared, and still saves the page as a picture', async () => {
    vi.mocked(writeInkedPdf).mockResolvedValueOnce({ error: 'notLoaded', ok: false });
    const { root } = await openToSave();
    inkTargets.run('save');
    const saving = exportDialogOf(root);

    await vi.waitFor(() =>
      expect(saving.pdfText()[1]).toBe('Le PDF n’a pas pu être préparé. Rechargez la page (Cmd-R), puis réessayez.'),
    );
    expect(saving.pdf.disabled).toBe(true);
    saving.page.click();
    expect(vi.mocked(downloadCanvas)).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['"Fermer"', (saving: ReturnType<typeof exportDialogOf>) => saving.close()],
    [
      'Escape',
      (saving: ReturnType<typeof exportDialogOf>) => saving.dialog.shadowRoot?.querySelector('dialog')?.close(),
    ],
  ])('closes on %s while the PDF is prepared, and saves nothing', async (_way, closeIt) => {
    const picked = fakeSaveWindow();
    const preparation = holdPreparation();
    const { root } = await openToSave();
    inkTargets.run('save');
    const saving = exportDialogOf(root);

    closeIt(saving);
    await vi.waitFor(() => expect(saving.isOpen()).toBe(false));
    preparation.finish();
    await new Promise((resolve) => setTimeout(resolve));

    expect(saving.pdf.disabled).toBe(true);
    expect(picked).toEqual([]);
    expect(vi.mocked(downloadBlob)).not.toHaveBeenCalled();
    expect(vi.mocked(downloadCanvas)).not.toHaveBeenCalled();
  });

  it('speaks German', async () => {
    const preparation = holdPreparation();
    const { root } = await openToSave();
    await i18n.setLocale('de');
    inkTargets.run('save');
    const saving = exportDialogOf(root);

    expect(saving.dialog.heading.get()).toBe('„Les fractions“ speichern');
    expect(saving.pageText()[0]).toBe('Diese Seite als Bild');
    expect(saving.pdfText()).toEqual(['Ganzes Arbeitsblatt als PDF', 'PDF wird vorbereitet …']);
    preparation.finish();
    await vi.waitFor(() => expect(saving.pdf.disabled).toBe(false));
    saving.pdf.click();
    await vi.waitFor(() =>
      expect(vi.mocked(notifier.notify)).toHaveBeenCalledWith(expect.objectContaining({ heading: 'PDF gespeichert' })),
    );
  });

  it('lists the worksheets opened before from its header, the newest first, and reopens one', async () => {
    const worksheets = createMac();
    const { heading, library, pick, reader, showsPage } = await openApp({ worksheets });
    pick(pdfFile());
    await showsPage(1);
    pick(pdfFile('Les fractions.pdf'));
    await vi.waitFor(async () => expect(await keptPages(worksheets)).toHaveLength(2));

    heading()?.action?.run();

    await vi.waitFor(() => expect(reader.hidden).toBe(true));
    const tiles = (): string[] =>
      [...(library.shadowRoot?.querySelectorAll('.worksheet .name') ?? [])].map((name) => name.textContent ?? '');
    await vi.waitFor(() => expect(tiles()).toEqual(['Les fractions', 'Les fractions']));
    library.shadowRoot?.querySelector<HTMLButtonElement>('.worksheet .tile')?.click();
    await showsPage(1);
  });

  it('removes a worksheet from the list once the teacher confirms', async () => {
    const worksheets = createMac();
    const { heading, library, pick, showsPage } = await openApp({ worksheets });
    pick(pdfFile());
    await showsPage(1);
    heading()?.action?.run();
    await vi.waitFor(() => expect(library.shadowRoot?.querySelectorAll('.worksheet')).toHaveLength(1));

    library.shadowRoot?.querySelector('.remove')?.dispatchEvent(new CustomEvent('press'));

    await vi.waitFor(async () => expect(await keptPages(worksheets)).toEqual([]));
    expect(vi.mocked(notifier.confirm)).toHaveBeenCalledWith(
      expect.objectContaining({ heading: 'Supprimer cette fiche ?', tone: 'danger' }),
    );
    await vi.waitFor(() => expect(library.shadowRoot?.querySelectorAll('.worksheet')).toHaveLength(0));
  });

  it('does not remove a worksheet the other pane opened since the list showed', async () => {
    const worksheets = createMac();
    const list = await openApp({ worksheets });
    list.pick(pdfFile());
    await list.showsPage(1);
    list.heading()?.action?.run();
    await vi.waitFor(() => expect(list.library.shadowRoot?.querySelectorAll('.worksheet')).toHaveLength(1));
    const listed = await worksheets.list();
    const worksheetId = listed.ok ? listed.value[0]?.id : undefined;
    if (!worksheetId) {
      throw new Error('No worksheet kept.');
    }
    worksheets.claim({ paneId: 'pane-2', worksheetId });

    list.library.events.emit('remove', worksheetId);

    await vi.waitFor(() =>
      expect(list.library.shadowRoot?.querySelector('.worksheet')?.classList.contains('elsewhere')).toBe(true),
    );
    expect(await keptPages(worksheets)).toEqual([[0, 0, 0, 0]]);
  });

  it('says to reload when the PDF library did not load, and takes files again', async () => {
    vi.mocked(openPdf).mockResolvedValueOnce({ error: 'notLoaded', ok: false });
    const worksheets = createMac();
    const { pick, showsPage } = await openApp({ worksheets });

    pick(pdfFile());
    await vi.waitFor(() =>
      expect(vi.mocked(notifier.notify)).toHaveBeenCalledWith(
        expect.objectContaining({ text: expect.stringContaining('Rechargez la page') }),
      ),
    );
    expect(await keptPages(worksheets)).toEqual([]);
    pick(pdfFile());

    await showsPage(1);
  });

  it('asks before leaving when the Mac could not keep the ink of a page turned from', async () => {
    const worksheets = createMac();
    const { app, draw, pick, press, showsPage } = await openApp({ worksheets });
    pick(pdfFile());
    await showsPage(1);
    vi.spyOn(worksheets, 'save').mockResolvedValue({ error: 'failed', ok: false });
    draw([10, 10]);
    press('next');
    await showsPage(2);

    await vi.waitFor(() => expect(app.hasInk()).toBe(true));
  });

  it('asks before a dropped PDF replaces a worksheet whose ink the Mac could not keep', async () => {
    vi.mocked(notifier.confirm).mockResolvedValueOnce(false);
    const worksheets = createMac();
    const { app, draw, pick, showsPage } = await openApp({ worksheets });
    pick(pdfFile());
    await showsPage(1);
    vi.spyOn(worksheets, 'save').mockResolvedValue({ error: 'failed', ok: false });
    draw([10, 10]);
    await vi.waitFor(() => expect(app.hasInk()).toBe(true));

    pick(pdfFile('Les angles.pdf'));

    await vi.waitFor(() => expect(vi.mocked(notifier.confirm)).toHaveBeenCalled());
    await showsPage(1);
    expect(vi.mocked(openPdf)).toHaveBeenCalledTimes(1);
  });

  it.each([
    [
      'a file that is not a PDF',
      new File(['hello'], 'notes.txt', { type: 'text/plain' }),
      'Ce fichier n’est pas un PDF.',
    ],
    ['a file named .pdf that is not one', new File(['hello'], 'faux.pdf', { type: 'application/pdf' }), 'pas un PDF'],
    [
      'a file over the size limit',
      new File([new Uint8Array(WORKSHEET_MAX_BYTES + 1)], 'scan.pdf', { type: 'application/pdf' }),
      'dépasse 30 Mo',
    ],
  ])('refuses %s, says why, and keeps nothing', async (_case, file, said) => {
    const worksheets = createMac();
    const { pick, reader } = await openApp({ worksheets });

    pick(file);

    await vi.waitFor(() =>
      expect(vi.mocked(notifier.notify)).toHaveBeenCalledWith(
        expect.objectContaining({ heading: 'Fiche non ouverte', text: expect.stringContaining(said), tone: 'warn' }),
      ),
    );
    expect(reader.hidden).toBe(true);
    expect(vi.mocked(openPdf)).not.toHaveBeenCalled();
    expect(await keptPages(worksheets)).toEqual([]);
  });

  it.each([
    ['damaged', 'endommagé'],
    ['locked', 'mot de passe'],
  ] as const)('refuses a %s PDF, says why, and keeps nothing', async (error, said) => {
    vi.mocked(openPdf).mockResolvedValue({ error, ok: false });
    const worksheets = createMac();
    const { pick, reader } = await openApp({ worksheets });

    pick(pdfFile());

    await vi.waitFor(() =>
      expect(vi.mocked(notifier.notify)).toHaveBeenCalledWith(
        expect.objectContaining({ text: expect.stringContaining(said) }),
      ),
    );
    expect(reader.hidden).toBe(true);
    expect(await keptPages(worksheets)).toEqual([]);
  });
});
