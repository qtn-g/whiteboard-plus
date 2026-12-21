import { Jadis } from '@jadis/core';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { APPS } from '../../src/apps/apps';
import { launcherApp } from '../../src/apps/launcher/launcher.manifest';
import { LauncherApp } from '../../src/apps/launcher/launcher-app';
import { registerApps } from '../../src/apps/registry';
import { screenApp } from '../../src/apps/screen/screen.manifest';
import { whiteboardApp } from '../../src/apps/whiteboard/whiteboard.manifest';
import { i18n } from '../../src/i18n/i18n';
import { platformWords } from '../../src/i18n/platform-words';
import { BACKUP_FILE_MARK, BACKUP_FORMAT_VERSION } from '../../src/services/backup/backup.constants';
import { backups } from '../../src/services/backup/backup.service';
import { createBackupFile, readBackupFile } from '../../src/services/backup/backup-file';
import { boards } from '../../src/services/boards/boards.service';
import { layout } from '../../src/services/layout/layout.service';
import { notifier } from '../../src/services/notifier/notifier.service';
import { screenShare } from '../../src/services/screen-share/screen-share.service';
import { settings } from '../../src/services/settings/settings.service';
import { database } from '../../src/services/storage/database';
import { worksheets } from '../../src/services/worksheets/worksheets.service';
import { stubModalDialogs } from './support/fake-capture';

import type { Mock } from 'vitest';

// A toast or a dialog needs browser features jsdom lacks: what the teacher is told is checked by these mocks.
vi.mock('../../src/services/notifier/notifier.service', () => ({
  notifier: { confirm: vi.fn(() => Promise.resolve(true)), notify: vi.fn(), offer: vi.fn() },
}));

import type { JlAlert, JlButton, JlCard, JlDialog, JlIcon, JlMenu } from '@syware/jlib';
import type { Backup } from '../../src/types/backup.types';
import type { AppLocale } from '../../src/types/i18n.types';
import type { Board, Worksheet } from '../../src/types/storage.types';
import type { FakeFileHandle } from '../types/launcher-app.types';

const renderLauncher = async (): Promise<LauncherApp> => {
  const launcher = document.body.appendChild(new LauncherApp());
  await Jadis.settled();
  return launcher;
};

const tilesOf = (launcher: LauncherApp): JlCard[] => [
  ...(launcher.shadowRoot?.querySelectorAll<JlCard>('.tile') ?? []),
];

/** What each tile says: its name, and what the app is for. */
const textsOf = (launcher: LauncherApp): string[][] =>
  tilesOf(launcher).map((tile) => [tile.heading.get(), tile.description.get()]);

const textOf = (launcher: LauncherApp, selector: string): string | null | undefined =>
  launcher.shadowRoot?.querySelector(selector)?.textContent;

// Not written: a locale kept would stay for the tests after the one that chose it.
const keepNoSetting = (): void => {
  vi.spyOn(settings, 'set').mockImplementation(() => undefined);
};

describe('wb-launcher-app', () => {
  afterEach(async () => {
    vi.restoreAllMocks();
    document.body.replaceChildren();
    await i18n.setLocale('fr');
  });

  it('shows a tile for each app registered but itself, and the next app once it is registered', async () => {
    registerApps([launcherApp, whiteboardApp]);
    expect(textsOf(await renderLauncher())).toEqual([['Tableau blanc', 'Écrire, dessiner, garder chaque tableau.']]);

    registerApps([screenApp]);
    expect(textsOf(await renderLauncher())).toEqual([
      ['Tableau blanc', 'Écrire, dessiner, garder chaque tableau.'],
      ['Écran partagé', 'Montrer une fenêtre de ce Mac et dessiner dessus.'],
    ]);
  });

  it('says what it is for under its heading, and each tile is one tap', async () => {
    const launcher = await renderLauncher();

    expect([textOf(launcher, 'h2'), textOf(launcher, '.lead')]).toEqual([
      'Applications',
      'Touchez une application pour l’ouvrir dans ce panneau.',
    ]);
    expect(tilesOf(launcher).map((tile) => tile.interactive.get())).toEqual([true, true]);
  });

  it('opens the app tapped in its own pane', async () => {
    const open = vi.spyOn(layout, 'openApp').mockImplementation(() => undefined);
    const launcher = new LauncherApp();
    launcher.appContext = {
      boards,
      layout,
      offerInk: () => undefined,
      paneId: 'right',
      screenShare,
      showHeading: () => undefined,
      worksheets,
    };
    document.body.append(launcher);
    await Jadis.settled();

    tilesOf(launcher)[1]?.events.emit('press');

    expect(open).toHaveBeenCalledWith(screenApp.id, 'right');
  });

  it('speaks German once chosen from its menu, and remembers it for the next visit', async () => {
    keepNoSetting();
    const launcher = await renderLauncher();
    const language = launcher.shadowRoot?.querySelector<JlMenu<AppLocale>>('.language');
    const button = launcher.shadowRoot?.querySelector<JlButton>('.language-button');
    expect([button?.label.get(), button?.hint.get(), language?.label.get()]).toEqual([
      'Français',
      'Langue : Français',
      'Langue',
    ]);
    expect(language?.items.get().map((item) => ('label' in item ? item.label : ''))).toEqual(['Français', 'Deutsch']);

    language?.events.emit('select', 'de');
    await vi.waitFor(() => expect(button?.label.get()).toBe('Deutsch'));

    expect(settings.set).toHaveBeenCalledWith('locale', 'de');
    expect(document.documentElement.lang).toBe('de');
    expect([textOf(launcher, 'h2'), textOf(launcher, '.lead')]).toEqual([
      'Anwendungen',
      'Tippen Sie auf eine Anwendung, um sie in diesem Bereich zu öffnen.',
    ]);
    expect(textsOf(launcher)).toEqual([
      ['Wandtafel', 'Schreiben, zeichnen, jede Tafel behalten.'],
      ['Freigegebener Bildschirm', 'Ein Fenster auf diesem Mac zeigen und darauf zeichnen.'],
    ]);
  });

  it('lists the document camera after the shared screen and before the timer, with its icon and its line', async () => {
    // The apps in the order the app registers them: this file registered some before, in another order.
    expect(APPS.map((app) => [i18n.t(app.titleKey), i18n.t(app.descriptionKey, platformWords())])).toEqual([
      ['Applications', 'Touchez une application pour l’ouvrir dans ce panneau.'],
      ['Tableau blanc', 'Écrire, dessiner, garder chaque tableau.'],
      ['Fiches PDF', 'Ouvrir une fiche et écrire dessus, page par page.'],
      ['Écran partagé', 'Montrer une fenêtre de ce Mac et dessiner dessus.'],
      ['Visualiseur', 'Montrer une feuille sous la caméra et écrire dessus.'],
      ['Minuteur', 'Compte à rebours, chronomètre, horloge.'],
    ]);

    registerApps(APPS);
    const tile = tilesOf(await renderLauncher()).find((each) => each.heading.get() === 'Visualiseur');

    expect(tile?.description.get()).toBe('Montrer une feuille sous la caméra et écrire dessus.');
    expect(tile?.querySelector<JlIcon>('jl-icon')?.name.get()).toBe('camera');
  });
});

const SAVED_AT = new Date(2026, 11, 17, 14, 30);

const TWO_MINUTES_MS = 120_000;

const boardAt = (id: string, updatedAt: number): Board => ({
  background: 'squares',
  createdAt: 1,
  id,
  strokes: [{ color: '#000', points: [[updatedAt, 2]], size: 4, tool: 'pen' }],
  updatedAt,
});

const WORKSHEET: Worksheet = {
  createdAt: 1,
  id: 'w1',
  name: 'Les fractions.pdf',
  pageCount: 2,
  pageShown: 2,
  pages: [[], [{ color: '#000', points: [[1, 2]], size: 2, tool: 'pen' }]],
  picture: 'data:image/jpeg;base64,AA',
  updatedAt: 5,
};

const pdfOf = (id: string): ArrayBuffer => new TextEncoder().encode(`%PDF-1.7\n${id}`).buffer;

/** Two boards and a worksheet, kept on this computer. */
const keepWork = async (): Promise<void> => {
  await boards.save(boardAt('b1', 5));
  await boards.save(boardAt('b2', 5));
  await worksheets.add({ file: { bytes: pdfOf('w1'), id: 'w1' }, worksheet: WORKSHEET });
};

const BACKUP: Backup = {
  boards: [boardAt('b1', 5), boardAt('b2', 5)],
  savedAt: SAVED_AT.getTime(),
  worksheets: [{ file: { bytes: pdfOf('w1'), id: 'w1' }, worksheet: WORKSHEET }],
};

const backupFile = (backup: Backup = BACKUP): File => new File([createBackupFile(backup)], 'sauvegarde.wbplus');

/** A backup of a later format, whatever it holds. */
const newerFile = (): File => {
  const numbers = new DataView(new ArrayBuffer(8));
  numbers.setUint32(0, BACKUP_FORMAT_VERSION + 1, true);
  numbers.setUint32(4, 2, true);
  return new File([BACKUP_FILE_MARK, numbers.buffer, '{}'], 'later.wbplus');
};

const bandOf = (launcher: LauncherApp): ShadowRoot | null | undefined =>
  launcher.shadowRoot?.querySelector('wb-backup-band')?.shadowRoot;

const bandButton = (launcher: LauncherApp, name: 'save' | 'restore'): JlButton | null | undefined =>
  bandOf(launcher)?.querySelector<JlButton>(`.${name}`);

const keptText = (launcher: LauncherApp): string | null | undefined =>
  bandOf(launcher)?.querySelector('.kept')?.textContent;

const dialogRoot = (launcher: LauncherApp): ShadowRoot | null | undefined =>
  bandOf(launcher)?.querySelector('wb-backup-dialog')?.shadowRoot;

const dialogOf = (launcher: LauncherApp): JlDialog | null | undefined =>
  dialogRoot(launcher)?.querySelector<JlDialog>('jl-dialog');

const dialogButton = (launcher: LauncherApp, name: 'save' | 'close'): JlButton | null | undefined =>
  dialogRoot(launcher)?.querySelector<JlButton>(`.${name}`);

/** What the dialog shows: its heading, its line, and its buttons that show. */
const dialogTexts = (launcher: LauncherApp): string[] => {
  const dialog = dialogOf(launcher);
  const buttons = (['close', 'save'] as const)
    .map((name) => dialogButton(launcher, name))
    .filter((button) => button && !button.hidden)
    .map((button) => button?.label.get() ?? '');
  return [dialog?.heading.get() ?? '', dialog?.description.get() ?? '', ...buttons];
};

const restoreInput = (launcher: LauncherApp): HTMLInputElement | null | undefined =>
  bandOf(launcher)?.querySelector<HTMLInputElement>('input[type="file"]');

/** Picks a file in the open window, as the Finder gives it. */
const pickFile = (launcher: LauncherApp, file: File): void => {
  const input = restoreInput(launcher);
  if (!input) {
    return;
  }
  Object.defineProperty(input, 'files', { configurable: true, value: [file] });
  input.dispatchEvent(new Event('change'));
};

const renderWithCounts = async (expected: string): Promise<LauncherApp> => {
  const launcher = await renderLauncher();
  await vi.waitFor(() => expect(keptText(launcher)).toBe(expected));
  return launcher;
};

/** Chrome's save window, writing into a list rather than onto a disk. */
const fakeSavePicker = (
  written: Blob[],
): Mock<(options: { readonly suggestedName: string }) => Promise<FakeFileHandle>> =>
  vi.fn(async (options: { readonly suggestedName: string }) => ({
    createWritable: async () => ({
      close: async () => undefined,
      write: async (blob: Blob) => {
        written.push(blob);
      },
    }),
    name: options.suggestedName,
  }));

const useSavePicker = (picker: unknown): void => {
  Object.defineProperty(window, 'showSaveFilePicker', { configurable: true, value: picker, writable: true });
};

const KEPT_TEXT = 'Sur ce Mac : 2 tableaux et 1 fiche. Gardez-en une copie sur une clé USB ou le disque de l’école.';

describe('wb-launcher-app backup', () => {
  beforeAll(stubModalDialogs);

  afterEach(async () => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    document.body.replaceChildren();
    await i18n.setLocale('fr');
    Reflect.deleteProperty(window, 'showSaveFilePicker');
    await Promise.all([database.boards.clear(), database.worksheets.clear(), database.worksheetFiles.clear()]);
    vi.mocked(notifier.notify).mockClear();
    vi.mocked(notifier.confirm).mockClear();
  });

  it('says under the tiles what this computer keeps, with a button to back up and one to restore', async () => {
    await keepWork();

    const launcher = await renderWithCounts(KEPT_TEXT);

    expect(bandOf(launcher)?.querySelector('.heading')?.textContent).toBe('Sauvegarde');
    expect(launcher.shadowRoot?.querySelector('.grid + wb-backup-band')).not.toBeNull();
    expect(
      [bandButton(launcher, 'save'), bandButton(launcher, 'restore')].map((button) => button?.label.get()),
    ).toEqual(['Sauvegarder', 'Restaurer']);
    expect(bandButton(launcher, 'save')?.disabled.get()).toBe(false);
  });

  it('says this computer keeps nothing yet, and offers only to restore', async () => {
    const launcher = await renderWithCounts('Aucun tableau ni fiche sur ce Mac pour l’instant.');

    expect(bandButton(launcher, 'save')?.disabled.get()).toBe(true);
    expect(bandButton(launcher, 'restore')?.disabled.get()).toBe(false);
  });

  it('says the browser keeps nothing when the database does not answer, and offers no backup', async () => {
    vi.spyOn(backups, 'count').mockResolvedValue({ error: 'unavailable', ok: false });

    const launcher = await renderWithCounts(
      'Ce navigateur ne garde pas les tableaux sur ce Mac. Ce qui est dessiné sera perdu en fermant la page.',
    );

    expect(bandButton(launcher, 'save')?.disabled.get()).toBe(true);
  });

  it('prepares the backup in a dialog, then offers to save it', async () => {
    await keepWork();
    const launcher = await renderWithCounts(KEPT_TEXT);

    bandButton(launcher, 'save')?.events.emit('press');

    expect(dialogOf(launcher)?.open.get()).toBe(true);
    expect(dialogTexts(launcher)).toEqual([
      'Sauvegarder les tableaux et les fiches',
      'Préparation de la sauvegarde…',
      'Fermer',
    ]);
    await vi.waitFor(() =>
      expect(dialogTexts(launcher)).toEqual([
        'Sauvegarder les tableaux et les fiches',
        'La sauvegarde contient 2 tableaux et 1 fiche (1 Mo). Enregistrez-la sur une clé USB ou le disque de l’école pour la retrouver sur un autre ordinateur.',
        'Fermer',
        'Enregistrer le fichier',
      ]),
    );
  });

  it('says in the dialog when the boards cannot be read, in place of its button', async () => {
    await keepWork();
    vi.spyOn(backups, 'readAll').mockResolvedValue({ error: 'failed', ok: false });
    const launcher = await renderWithCounts(KEPT_TEXT);

    bandButton(launcher, 'save')?.events.emit('press');

    const failure = dialogRoot(launcher)?.querySelector<JlAlert>('jl-alert');
    await vi.waitFor(() => expect(failure?.hidden).toBe(false));
    expect([failure?.heading.get(), failure?.description.get()]).toEqual([
      'Sauvegarde impossible',
      'Les tableaux de ce Mac n’ont pas pu être lus. Rechargez la page (Cmd-R), puis réessayez.',
    ]);
    expect(dialogTexts(launcher)).toEqual(['Sauvegarder les tableaux et les fiches', '', 'Fermer']);
  });

  it('saves the file in the save window, named by its date, then closes and says where it is', async () => {
    vi.useFakeTimers({ now: SAVED_AT, toFake: ['Date'] });
    await keepWork();
    const written: Blob[] = [];
    const picker = fakeSavePicker(written);
    useSavePicker(picker);
    const launcher = await renderWithCounts(KEPT_TEXT);
    bandButton(launcher, 'save')?.events.emit('press');
    await vi.waitFor(() => expect(dialogButton(launcher, 'save')?.hidden).toBe(false));
    // The tap comes a while after the file was made: its name keeps the date its contents give.
    vi.setSystemTime(SAVED_AT.getTime() + TWO_MINUTES_MS);

    dialogButton(launcher, 'save')?.events.emit('press');

    await vi.waitFor(() => expect(dialogOf(launcher)?.open.get()).toBe(false));
    expect(picker).toHaveBeenCalledWith({
      suggestedName: 'Whiteboard+ sauvegarde 2026-12-17 14.30.wbplus',
      types: [{ accept: { 'application/octet-stream': ['.wbplus'] }, description: 'Sauvegarde Whiteboard+' }],
    });
    expect(notifier.notify).toHaveBeenCalledWith({
      heading: 'Sauvegarde enregistrée',
      text: '« Whiteboard+ sauvegarde 2026-12-17 14.30.wbplus » est enregistrée.',
      tone: 'ok',
    });
    const [blob] = written;
    const read = blob ? await readBackupFile(blob) : undefined;
    expect(read?.ok && [read.value.boards.length, read.value.worksheets.length]).toEqual([2, 1]);
  });

  it('puts the file in the downloads when the save window fails otherwise than by a cancel', async () => {
    vi.useFakeTimers({ now: SAVED_AT, toFake: ['Date'] });
    await keepWork();
    const picker = vi.fn(() => Promise.reject(new DOMException('The device was removed.', 'NotFoundError')));
    useSavePicker(picker);
    const download = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:backup');
    const launcher = await renderWithCounts(KEPT_TEXT);
    bandButton(launcher, 'save')?.events.emit('press');
    await vi.waitFor(() => expect(dialogButton(launcher, 'save')?.hidden).toBe(false));

    dialogButton(launcher, 'save')?.events.emit('press');

    await vi.waitFor(() => expect(dialogOf(launcher)?.open.get()).toBe(false));
    expect(download).toHaveBeenCalledOnce();
    expect(download.mock.contexts[0]).toMatchObject({ download: 'Whiteboard+ sauvegarde 2026-12-17 14.30.wbplus' });
    expect(notifier.notify).toHaveBeenCalledWith(
      expect.objectContaining({
        text: '« Whiteboard+ sauvegarde 2026-12-17 14.30.wbplus » est dans les téléchargements. Copiez-la sur une clé USB ou le disque de l’école.',
      }),
    );
  });

  it('stays open and says nothing when the save window is cancelled', async () => {
    await keepWork();
    const picker = vi.fn(() => Promise.reject(new DOMException('The user aborted a request.', 'AbortError')));
    useSavePicker(picker);
    const launcher = await renderWithCounts(KEPT_TEXT);
    bandButton(launcher, 'save')?.events.emit('press');
    await vi.waitFor(() => expect(dialogButton(launcher, 'save')?.hidden).toBe(false));

    dialogButton(launcher, 'save')?.events.emit('press');

    await vi.waitFor(() => expect(picker).toHaveBeenCalled());
    await vi.waitFor(() => expect(dialogButton(launcher, 'save')?.loading.get()).toBe(false));
    expect(dialogOf(launcher)?.open.get()).toBe(true);
    expect(notifier.notify).not.toHaveBeenCalled();
  });

  it('opens the Finder on backups only, and asks before restoring with the file’s date and counts', async () => {
    const launcher = await renderWithCounts('Aucun tableau ni fiche sur ce Mac pour l’instant.');
    const click = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => undefined);
    vi.mocked(notifier.confirm).mockResolvedValueOnce(false);

    bandButton(launcher, 'restore')?.events.emit('press');
    expect(click).toHaveBeenCalledTimes(1);
    expect(restoreInput(launcher)?.accept).toBe('.wbplus');
    pickFile(launcher, backupFile());

    await vi.waitFor(() =>
      expect(notifier.confirm).toHaveBeenCalledWith({
        cancelLabel: 'Annuler',
        confirmLabel: 'Restaurer',
        heading: 'Restaurer cette sauvegarde ?',
        text: 'Sauvegarde du 17 déc. 2026, 14:30 : 2 tableaux et 1 fiche. Ce qui manque sur ce Mac est ajouté ; ce qui y est déjà garde sa version la plus récente. Rien n’est supprimé.',
        tone: 'accent',
      }),
    );
    await Jadis.settled();
    expect(await backups.count()).toEqual({ ok: true, value: { boards: 0, worksheets: 0 } });
    expect(notifier.notify).not.toHaveBeenCalled();
  });

  it('restores once confirmed, says what it added, and shows the new counts at once', async () => {
    const launcher = await renderWithCounts('Aucun tableau ni fiche sur ce Mac pour l’instant.');

    pickFile(launcher, backupFile());

    await vi.waitFor(() =>
      expect(notifier.notify).toHaveBeenCalledWith({
        heading: 'Sauvegarde restaurée',
        text: 'Ajoutés : 3. Mis à jour : 0. Déjà à jour : 0.',
        tone: 'ok',
      }),
    );
    await vi.waitFor(() => expect(keptText(launcher)).toBe(KEPT_TEXT));
    expect(bandButton(launcher, 'save')?.disabled.get()).toBe(false);
  });

  it('leaves alone a board the other pane shows, and says so', async () => {
    keepNoSetting();
    await keepWork();
    const launcher = new LauncherApp();
    launcher.appContext = {
      boards,
      layout,
      offerInk: () => undefined,
      paneId: 'right',
      screenShare,
      showHeading: () => undefined,
      worksheets,
    };
    boards.claim({ boardId: 'b1', paneId: 'left' });
    document.body.append(launcher);
    await vi.waitFor(() => expect(keptText(launcher)).toBe(KEPT_TEXT));

    pickFile(launcher, backupFile({ ...BACKUP, boards: [boardAt('b1', 9), boardAt('b2', 9)] }));

    await vi.waitFor(() =>
      expect(notifier.notify).toHaveBeenCalledWith({
        heading: 'Sauvegarde restaurée',
        text: 'Ajoutés : 0. Mis à jour : 1. Déjà à jour : 1. Ouverts à côté, non modifiés : 1.',
        tone: 'ok',
      }),
    );
    expect(await boards.get('b1')).toEqual({ ok: true, value: boardAt('b1', 5) });
    expect(await boards.get('b2')).toEqual({ ok: true, value: boardAt('b2', 9) });
    boards.release('left');
  });

  it.each([
    [
      'a PDF',
      new File([pdfOf('fiche')], 'fiche.pdf'),
      'Ce fichier n’est pas une sauvegarde de Whiteboard+. Choisissez un fichier .wbplus.',
    ],
    [
      'a backup cut short',
      new File([createBackupFile(BACKUP).slice(0, 60)], 'cut.wbplus'),
      'Cette sauvegarde est endommagée : elle ne peut pas être lue. Rien n’a été ajouté.',
    ],
    [
      'a backup of a newer Whiteboard+',
      newerFile(),
      'Cette sauvegarde vient d’une version plus récente de Whiteboard+. Mettez Whiteboard+ à jour, puis réessayez.',
    ],
  ])('refuses %s before asking anything, and adds nothing', async (_, file, text) => {
    const launcher = await renderWithCounts('Aucun tableau ni fiche sur ce Mac pour l’instant.');

    pickFile(launcher, file);

    await vi.waitFor(() =>
      expect(notifier.notify).toHaveBeenCalledWith({ heading: 'Sauvegarde non restaurée', text, tone: 'warn' }),
    );
    expect(notifier.confirm).not.toHaveBeenCalled();
    expect(await backups.count()).toEqual({ ok: true, value: { boards: 0, worksheets: 0 } });
  });

  it.each([
    ['unavailable', 'Ce navigateur ne garde pas les tableaux sur ce Mac. Ouvrez Whiteboard+ hors navigation privée.'],
    ['failed', 'Rien n’a été restauré : ce Mac n’a pas pu l’enregistrer. Libérez de la place, puis réessayez.'],
  ] as const)('says nothing was restored when the write is %s', async (error, text) => {
    vi.spyOn(backups, 'restore').mockResolvedValue({ error, ok: false });
    const launcher = await renderWithCounts('Aucun tableau ni fiche sur ce Mac pour l’instant.');

    pickFile(launcher, backupFile());

    await vi.waitFor(() =>
      expect(notifier.notify).toHaveBeenCalledWith({ heading: 'Sauvegarde non restaurée', text, tone: 'warn' }),
    );
    expect(keptText(launcher)).toBe('Aucun tableau ni fiche sur ce Mac pour l’instant.');
  });

  it('speaks German in the band, the dialog, the question and the notices, and names the file in German', async () => {
    vi.useFakeTimers({ now: SAVED_AT, toFake: ['Date'] });
    await keepWork();
    const picker = fakeSavePicker([]);
    useSavePicker(picker);
    await i18n.setLocale('de');
    const launcher = await renderWithCounts(
      'Auf diesem Mac: 2 Tafeln und 1 Arbeitsblatt. Bewahren Sie eine Kopie auf einem USB-Stick oder dem Laufwerk der Schule auf.',
    );
    expect(bandOf(launcher)?.querySelector('.heading')?.textContent).toBe('Sicherung');
    expect(
      [bandButton(launcher, 'save'), bandButton(launcher, 'restore')].map((button) => button?.label.get()),
    ).toEqual(['Sichern', 'Wiederherstellen']);

    bandButton(launcher, 'save')?.events.emit('press');
    await vi.waitFor(() =>
      expect(dialogTexts(launcher)).toEqual([
        'Tafeln und Arbeitsblätter sichern',
        'Die Sicherung enthält 2 Tafeln und 1 Arbeitsblatt (1 MB). Speichern Sie sie auf einem USB-Stick oder dem Laufwerk der Schule, um sie auf einem anderen Computer wiederzufinden.',
        'Schliessen',
        'Datei speichern',
      ]),
    );
    dialogButton(launcher, 'save')?.events.emit('press');
    await vi.waitFor(() =>
      expect(notifier.notify).toHaveBeenCalledWith({
        heading: 'Sicherung gespeichert',
        text: '«Whiteboard+ Sicherung 2026-12-17 14.30.wbplus» ist gespeichert.',
        tone: 'ok',
      }),
    );
    expect(picker).toHaveBeenCalledWith(
      expect.objectContaining({ suggestedName: 'Whiteboard+ Sicherung 2026-12-17 14.30.wbplus' }),
    );

    pickFile(launcher, backupFile());
    await vi.waitFor(() =>
      expect(notifier.confirm).toHaveBeenCalledWith({
        cancelLabel: 'Abbrechen',
        confirmLabel: 'Wiederherstellen',
        heading: 'Diese Sicherung wiederherstellen?',
        text: 'Sicherung vom 17.12.2026, 14:30: 2 Tafeln und 1 Arbeitsblatt. Was auf diesem Mac fehlt, wird hinzugefügt; was schon da ist, behält seine neueste Fassung. Nichts wird gelöscht.',
        tone: 'accent',
      }),
    );
    await vi.waitFor(() =>
      expect(notifier.notify).toHaveBeenCalledWith({
        heading: 'Sicherung wiederhergestellt',
        text: 'Hinzugefügt: 0. Aktualisiert: 0. Bereits aktuell: 3.',
        tone: 'ok',
      }),
    );

    pickFile(launcher, new File(['Liste'], 'notes.txt'));
    await vi.waitFor(() =>
      expect(notifier.notify).toHaveBeenCalledWith({
        heading: 'Sicherung nicht wiederhergestellt',
        text: 'Diese Datei ist keine Whiteboard+-Sicherung. Wählen Sie eine .wbplus-Datei.',
        tone: 'warn',
      }),
    );
  });
});
