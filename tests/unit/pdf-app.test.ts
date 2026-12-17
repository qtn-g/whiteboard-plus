import { Jadis } from '@jadis/core';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { WbPdfApp } from '../../src/apps/pdf/pdf-app';
import { DEFAULT_INK_SETTINGS } from '../../src/ink/ink.constants';
import { downloadCanvas } from '../../src/ink/ink-download';
import { boards } from '../../src/services/boards/boards.service';
import { inkTargets } from '../../src/services/ink-target/ink-target.service';
import { layout } from '../../src/services/layout/layout.service';
import { notifier } from '../../src/services/notifier/notifier.service';
import { openPdf } from '../../src/services/pdf/pdf.service';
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

import type { JlButton } from '@syware/jlib';
import type { WbWorksheetLibrary } from '../../src/apps/pdf/worksheet-library';
import type { WbInkSurface } from '../../src/ink/ink-surface';
import type { PaneHeading } from '../../src/types/app.types';
import type { InkTarget } from '../../src/types/ink-target.types';
import type { PaneId } from '../../src/types/layout.types';
import type { PdfDocument } from '../../src/types/pdf.types';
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
  });

  afterEach(async () => {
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

  it('saves the page shown with its ink as a PNG named as the shared screen’s', async () => {
    const { draw, offered, pick, showsPage } = await openApp({ worksheets: createMac() });
    pick(pdfFile());
    await showsPage(1);
    attachOffered(offered);
    await vi.waitFor(() => expect(inkTargets.current().target?.canSave).toBe(true));
    draw([10, 10]);

    inkTargets.run('save');

    expect(vi.mocked(downloadCanvas)).toHaveBeenCalledWith(
      expect.any(HTMLCanvasElement),
      expect.stringMatching(/^Whiteboard\+ \d{4}-\d\d-\d\d \d\d\.\d\d\.png$/u),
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
