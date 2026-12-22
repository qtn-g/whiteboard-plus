import { Jadis } from '@jadis/core';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { WbSettingsMenu } from '../../src/apps/launcher/settings-menu';
import { i18n } from '../../src/i18n/i18n';
import { BACKUP_FILE_MARK, BACKUP_FORMAT_VERSION } from '../../src/services/backup/backup.constants';
import { backups } from '../../src/services/backup/backup.service';
import { createBackupFile, readBackupFile } from '../../src/services/backup/backup-file';
import { boards } from '../../src/services/boards/boards.service';
import { notifier } from '../../src/services/notifier/notifier.service';
import { settings } from '../../src/services/settings/settings.service';
import { database } from '../../src/services/storage/database';
import { worksheets } from '../../src/services/worksheets/worksheets.service';
import { stubModalDialogs } from './support/fake-capture';

import type { Mock } from 'vitest';

// A toast or a dialog needs browser features jsdom lacks: what the teacher is told is checked by these mocks.
vi.mock('../../src/services/notifier/notifier.service', () => ({
  notifier: { confirm: vi.fn(() => Promise.resolve(true)), notify: vi.fn(), offer: vi.fn() },
}));

import type { JlAlert, JlButton, JlDialog, JlField, JlIcon, JlPopover, JlSelect } from '@syware/jlib';
import type { Backup } from '../../src/types/backup.types';
import type { AppLocale } from '../../src/types/i18n.types';
import type { Board, Worksheet } from '../../src/types/storage.types';
import type { FakeFileHandle } from '../types/settings-menu.test.types';

const renderMenu = async (): Promise<WbSettingsMenu> => {
  const menu = document.body.appendChild(new WbSettingsMenu());
  await Jadis.settled();
  return menu;
};

const popoverOf = (menu: WbSettingsMenu): JlPopover | null | undefined =>
  menu.shadowRoot?.querySelector<JlPopover>('jl-popover');

// Not written: a locale kept would stay for the tests after the one that chose it.
const keepNoSetting = (): void => {
  vi.spyOn(settings, 'set').mockImplementation(() => undefined);
};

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

const sectionOf = (menu: WbSettingsMenu): ShadowRoot | null | undefined =>
  menu.shadowRoot?.querySelector('wb-backup-section')?.shadowRoot;

const backupButton = (menu: WbSettingsMenu, name: 'save' | 'restore'): JlButton | null | undefined =>
  sectionOf(menu)?.querySelector<JlButton>(`.${name}`);

const keptText = (menu: WbSettingsMenu): string | null | undefined =>
  sectionOf(menu)?.querySelector('.kept')?.textContent;

const dialogRoot = (menu: WbSettingsMenu): ShadowRoot | null | undefined =>
  menu.shadowRoot?.querySelector('wb-backup-dialog')?.shadowRoot;

const dialogOf = (menu: WbSettingsMenu): JlDialog | null | undefined =>
  dialogRoot(menu)?.querySelector<JlDialog>('jl-dialog');

const dialogButton = (menu: WbSettingsMenu, name: 'save' | 'close'): JlButton | null | undefined =>
  dialogRoot(menu)?.querySelector<JlButton>(`.${name}`);

/** What the dialog shows: its heading, its line, and its buttons that show. */
const dialogTexts = (menu: WbSettingsMenu): string[] => {
  const dialog = dialogOf(menu);
  const buttons = (['close', 'save'] as const)
    .map((name) => dialogButton(menu, name))
    .filter((button) => button && !button.hidden)
    .map((button) => button?.label.get() ?? '');
  return [dialog?.heading.get() ?? '', dialog?.description.get() ?? '', ...buttons];
};

const restoreInput = (menu: WbSettingsMenu): HTMLInputElement | null | undefined =>
  sectionOf(menu)?.querySelector<HTMLInputElement>('input[type="file"]');

/** Picks a file in the open window, as the Finder gives it. */
const pickFile = (menu: WbSettingsMenu, file: File): void => {
  const input = restoreInput(menu);
  if (!input) {
    return;
  }
  Object.defineProperty(input, 'files', { configurable: true, value: [file] });
  input.dispatchEvent(new Event('change'));
};

const renderWithCounts = async (expected: string): Promise<WbSettingsMenu> => {
  const menu = await renderMenu();
  popoverOf(menu)?.events.emit('open');
  await vi.waitFor(() => expect(keptText(menu)).toBe(expected));
  return menu;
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

describe('wb-settings-menu', () => {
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

  it('says in its menu what this computer keeps, with a button to back up and one to restore', async () => {
    await keepWork();

    const menu = await renderWithCounts(KEPT_TEXT);

    expect(sectionOf(menu)?.querySelector('.heading')?.textContent).toBe('Sauvegarde');
    expect([backupButton(menu, 'save'), backupButton(menu, 'restore')].map((button) => button?.label.get())).toEqual([
      'Sauvegarder',
      'Restaurer',
    ]);
    expect(backupButton(menu, 'save')?.disabled.get()).toBe(false);
  });

  it('counts again each time it opens', async () => {
    const menu = await renderWithCounts('Aucun tableau ni fiche sur ce Mac pour l’instant.');
    await keepWork();

    popoverOf(menu)?.events.emit('open');

    await vi.waitFor(() => expect(keptText(menu)).toBe(KEPT_TEXT));
  });

  it('is a cog alone, its name read and shown as a tooltip', async () => {
    const menu = await renderMenu();
    const trigger = menu.shadowRoot?.querySelector<JlButton>('.trigger');

    expect(trigger?.querySelector<JlIcon>('jl-icon')?.name.get()).toBe('settings');
    expect([trigger?.textContent, trigger?.hint.get()]).toEqual(['Réglages', 'Réglages']);
  });

  it('speaks German once chosen in its list, and remembers it for the next visit', async () => {
    keepNoSetting();
    const menu = await renderMenu();
    const language = menu.shadowRoot?.querySelector<JlSelect<AppLocale>>('.language');
    const field = menu.shadowRoot?.querySelector<JlField>('jl-field');
    expect([field?.label.get(), language?.value.get()]).toEqual(['Langue', 'fr']);
    expect(language?.options.get().map(({ label }) => label)).toEqual(['Français', 'Deutsch']);

    language?.events.emit('change', 'de');
    await vi.waitFor(() => expect(field?.label.get()).toBe('Sprache'));

    expect(settings.set).toHaveBeenCalledWith('locale', 'de');
    expect(document.documentElement.lang).toBe('de');
    expect(language?.value.get()).toBe('de');
  });

  it('says this computer keeps nothing yet, and offers only to restore', async () => {
    const menu = await renderWithCounts('Aucun tableau ni fiche sur ce Mac pour l’instant.');

    expect(backupButton(menu, 'save')?.disabled.get()).toBe(true);
    expect(backupButton(menu, 'restore')?.disabled.get()).toBe(false);
  });

  it('says the browser keeps nothing when the database does not answer, and offers no backup', async () => {
    vi.spyOn(backups, 'count').mockResolvedValue({ error: 'unavailable', ok: false });

    const menu = await renderWithCounts(
      'Ce navigateur ne garde pas les tableaux sur ce Mac. Ce qui est dessiné sera perdu en fermant la page.',
    );

    expect(backupButton(menu, 'save')?.disabled.get()).toBe(true);
  });

  it('prepares the backup in a dialog, then offers to save it', async () => {
    await keepWork();
    const menu = await renderWithCounts(KEPT_TEXT);

    backupButton(menu, 'save')?.events.emit('press');

    expect(dialogOf(menu)?.open.get()).toBe(true);
    expect(dialogTexts(menu)).toEqual([
      'Sauvegarder les tableaux et les fiches',
      'Préparation de la sauvegarde…',
      'Fermer',
    ]);
    await vi.waitFor(() =>
      expect(dialogTexts(menu)).toEqual([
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
    const menu = await renderWithCounts(KEPT_TEXT);

    backupButton(menu, 'save')?.events.emit('press');

    const failure = dialogRoot(menu)?.querySelector<JlAlert>('jl-alert');
    await vi.waitFor(() => expect(failure?.hidden).toBe(false));
    expect([failure?.heading.get(), failure?.description.get()]).toEqual([
      'Sauvegarde impossible',
      'Les tableaux de ce Mac n’ont pas pu être lus. Rechargez la page (Cmd-R), puis réessayez.',
    ]);
    expect(dialogTexts(menu)).toEqual(['Sauvegarder les tableaux et les fiches', '', 'Fermer']);
  });

  it('saves the file in the save window, named by its date, then closes and says where it is', async () => {
    vi.useFakeTimers({ now: SAVED_AT, toFake: ['Date'] });
    await keepWork();
    const written: Blob[] = [];
    const picker = fakeSavePicker(written);
    useSavePicker(picker);
    const menu = await renderWithCounts(KEPT_TEXT);
    backupButton(menu, 'save')?.events.emit('press');
    await vi.waitFor(() => expect(dialogButton(menu, 'save')?.hidden).toBe(false));
    // The tap comes a while after the file was made: its name keeps the date its contents give.
    vi.setSystemTime(SAVED_AT.getTime() + TWO_MINUTES_MS);

    dialogButton(menu, 'save')?.events.emit('press');

    await vi.waitFor(() => expect(dialogOf(menu)?.open.get()).toBe(false));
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
    const menu = await renderWithCounts(KEPT_TEXT);
    backupButton(menu, 'save')?.events.emit('press');
    await vi.waitFor(() => expect(dialogButton(menu, 'save')?.hidden).toBe(false));

    dialogButton(menu, 'save')?.events.emit('press');

    await vi.waitFor(() => expect(dialogOf(menu)?.open.get()).toBe(false));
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
    const menu = await renderWithCounts(KEPT_TEXT);
    backupButton(menu, 'save')?.events.emit('press');
    await vi.waitFor(() => expect(dialogButton(menu, 'save')?.hidden).toBe(false));

    dialogButton(menu, 'save')?.events.emit('press');

    await vi.waitFor(() => expect(picker).toHaveBeenCalled());
    await vi.waitFor(() => expect(dialogButton(menu, 'save')?.loading.get()).toBe(false));
    expect(dialogOf(menu)?.open.get()).toBe(true);
    expect(notifier.notify).not.toHaveBeenCalled();
  });

  it('opens the Finder on backups only, and asks before restoring with the file’s date and counts', async () => {
    const menu = await renderWithCounts('Aucun tableau ni fiche sur ce Mac pour l’instant.');
    const click = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => undefined);
    vi.mocked(notifier.confirm).mockResolvedValueOnce(false);

    backupButton(menu, 'restore')?.events.emit('press');
    expect(click).toHaveBeenCalledTimes(1);
    expect(restoreInput(menu)?.accept).toBe('.wbplus');
    pickFile(menu, backupFile());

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
    const menu = await renderWithCounts('Aucun tableau ni fiche sur ce Mac pour l’instant.');

    pickFile(menu, backupFile());

    await vi.waitFor(() =>
      expect(notifier.notify).toHaveBeenCalledWith({
        heading: 'Sauvegarde restaurée',
        text: 'Ajoutés : 3. Mis à jour : 0. Déjà à jour : 0.',
        tone: 'ok',
      }),
    );
    await vi.waitFor(() => expect(keptText(menu)).toBe(KEPT_TEXT));
    expect(backupButton(menu, 'save')?.disabled.get()).toBe(false);
  });

  it('closes before asking to restore, and its cog says the restore goes on until it is over', async () => {
    const menu = await renderWithCounts('Aucun tableau ni fiche sur ce Mac pour l’instant.');
    const popover = popoverOf(menu);
    const trigger = menu.shadowRoot?.querySelector<JlButton>('.trigger');
    const hide = popover && vi.spyOn(popover, 'hide');
    const hiddenWhenAsked = vi.fn();
    vi.mocked(notifier.confirm).mockImplementationOnce(async () => {
      hiddenWhenAsked(hide?.mock.calls.length);
      return true;
    });
    const written = Promise.withResolvers<Awaited<ReturnType<typeof backups.restore>>>();
    vi.spyOn(backups, 'restore').mockReturnValue(written.promise);

    pickFile(menu, backupFile());

    await vi.waitFor(() => expect(trigger?.loading.get()).toBe(true));
    expect(hiddenWhenAsked).toHaveBeenCalledExactlyOnceWith(1);
    written.resolve({ error: 'failed', ok: false });
    await vi.waitFor(() => expect(trigger?.loading.get()).toBe(false));
  });

  it('leaves alone a board the other pane shows, and says so', async () => {
    await keepWork();
    const menu = document.body.appendChild(new WbSettingsMenu());
    menu.shownElsewhere = () => ({ boards: boards.takenFrom('right'), worksheets: worksheets.takenFrom('right') });
    boards.claim({ boardId: 'b1', paneId: 'left' });
    popoverOf(menu)?.events.emit('open');
    await vi.waitFor(() => expect(keptText(menu)).toBe(KEPT_TEXT));

    pickFile(menu, backupFile({ ...BACKUP, boards: [boardAt('b1', 9), boardAt('b2', 9)] }));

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
    const menu = await renderWithCounts('Aucun tableau ni fiche sur ce Mac pour l’instant.');

    pickFile(menu, file);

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
    const menu = await renderWithCounts('Aucun tableau ni fiche sur ce Mac pour l’instant.');

    pickFile(menu, backupFile());

    await vi.waitFor(() =>
      expect(notifier.notify).toHaveBeenCalledWith({ heading: 'Sauvegarde non restaurée', text, tone: 'warn' }),
    );
    expect(keptText(menu)).toBe('Aucun tableau ni fiche sur ce Mac pour l’instant.');
  });

  it('speaks German in the menu, the dialog, the question and the notices, and names the file in German', async () => {
    vi.useFakeTimers({ now: SAVED_AT, toFake: ['Date'] });
    await keepWork();
    const picker = fakeSavePicker([]);
    useSavePicker(picker);
    await i18n.setLocale('de');
    const menu = await renderWithCounts(
      'Auf diesem Mac: 2 Tafeln und 1 Arbeitsblatt. Bewahren Sie eine Kopie auf einem USB-Stick oder dem Laufwerk der Schule auf.',
    );
    expect(sectionOf(menu)?.querySelector('.heading')?.textContent).toBe('Sicherung');
    expect([backupButton(menu, 'save'), backupButton(menu, 'restore')].map((button) => button?.label.get())).toEqual([
      'Sichern',
      'Wiederherstellen',
    ]);

    backupButton(menu, 'save')?.events.emit('press');
    await vi.waitFor(() =>
      expect(dialogTexts(menu)).toEqual([
        'Tafeln und Arbeitsblätter sichern',
        'Die Sicherung enthält 2 Tafeln und 1 Arbeitsblatt (1 MB). Speichern Sie sie auf einem USB-Stick oder dem Laufwerk der Schule, um sie auf einem anderen Computer wiederzufinden.',
        'Schliessen',
        'Datei speichern',
      ]),
    );
    dialogButton(menu, 'save')?.events.emit('press');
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

    pickFile(menu, backupFile());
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

    pickFile(menu, new File(['Liste'], 'notes.txt'));
    await vi.waitFor(() =>
      expect(notifier.notify).toHaveBeenCalledWith({
        heading: 'Sicherung nicht wiederhergestellt',
        text: 'Diese Datei ist keine Whiteboard+-Sicherung. Wählen Sie eine .wbplus-Datei.',
        tone: 'warn',
      }),
    );
  });
});
