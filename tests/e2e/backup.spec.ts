import { expect, test } from '@playwright/test';

import {
  controlBySw,
  drawStroke,
  KEEPS_NOTHING_TEXT,
  KEEPS_TWO_BOARDS_AND_A_WORKSHEET_TEXT,
  keptBoardCount,
  strokeCounts,
} from './support';

import type { BrowserContext, Locator, Page } from '@playwright/test';

/** A worksheet of four A4 pages, "Fiche 1 / 4" to "Fiche 4 / 4". */
const WORKSHEET = new URL('./fixtures/worksheet.pdf', import.meta.url).pathname;

/** The app names the file with spaces; WebKit on Linux turns them into underscores as it downloads. */
const BACKUP_FILE_NAME = /^Whiteboard\+[ _]sauvegarde[ _]\d{4}-\d{2}-\d{2}[ _]\d{2}\.\d{2}\.wbplus$/u;

const DOWNLOADED_TEXT =
  /^« Whiteboard\+ sauvegarde \d{4}-\d{2}-\d{2} \d{2}\.\d{2}\.wbplus » est dans les téléchargements\./u;

/** Chrome's save window gone, as in Safari: the file downloads within the tap. */
const withoutSavePicker = async (context: BrowserContext): Promise<void> => {
  await context.addInitScript(() => {
    Reflect.deleteProperty(window, 'showSaveFilePicker');
    Reflect.deleteProperty(Window.prototype, 'showSaveFilePicker');
  });
};

/** Every request to the network the page makes from now on. */
const recordRequests = (page: Page): string[] => {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (/^https?:/u.test(request.url())) {
      requests.push(request.url());
    }
  });
  return requests;
};

const backup = (page: Page): Locator => page.locator('wb-backup-section');

/** The cog at the top right of the apps: its menu holds the backup. */
const openSettings = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: 'Réglages' }).click();
  await expect(backup(page)).toBeVisible();
};

const openApp = async (page: Page, name: string): Promise<void> => {
  await page.locator('jl-card').filter({ hasText: name }).click();
};

/** What the menu says this computer keeps, read from it closed again. */
const expectKept = async (page: Page, text: RegExp): Promise<void> => {
  await openSettings(page);
  await expect(backup(page).locator('.kept')).toHaveText(text);
  await page.keyboard.press('Escape');
  await expect(backup(page)).toBeHidden();
};

/** Back to the apps, from the top of the pane. */
const goHome = async (page: Page): Promise<void> => {
  await page.locator('wb-pane').getByRole('button', { name: 'Accueil' }).click();
  await expect(page.getByRole('button', { name: 'Réglages' })).toBeVisible();
};

const expectPage = async (page: Page, shown: number): Promise<void> => {
  await expect(page.locator('wb-pane .subject')).toHaveText(`worksheet · ${shown} / 4`);
};

/** The background of the board changed last, read from the app's database. */
const lastChangedBackground = (page: Page): Promise<unknown> =>
  page.evaluate(
    () =>
      new Promise<unknown>((resolve, reject) => {
        const opening = indexedDB.open('whiteboard-plus');
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const database = opening.result;
          const reading = database.transaction('boards').objectStore('boards').getAll();
          reading.onsuccess = () => {
            const boards: { background?: unknown; updatedAt: number }[] = reading.result;
            resolve(boards.toSorted((first, second) => second.updatedAt - first.updatedAt)[0]?.background);
            database.close();
          };
          reading.onerror = () => reject(reading.error);
        };
      }),
  );

const openBoardList = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: 'Tableaux' }).click();
  await expect(page.locator('wb-board-list .board')).not.toHaveCount(0);
};

/**
 * Two boards: the first made gets a stroke, a second gets two, then the first gets 1 cm squares. The board changed
 * last is then neither the one made last nor the one with the most ink.
 */
const prepareBoards = async (page: Page): Promise<void> => {
  await openApp(page, 'Tableau blanc');
  await expect(page.locator('wb-whiteboard-app')).toHaveClass(/\bready\b/u);
  await drawStroke(page, [
    [300, 300],
    [500, 260],
  ]);
  await expect.poll(() => keptBoardCount(page)).toBe(1);

  await openBoardList(page);
  await page.locator('wb-board-list .create').click();
  await expect.poll(() => strokeCounts(page)).toEqual([0]);
  await drawStroke(page, [
    [300, 400],
    [500, 360],
  ]);
  await drawStroke(page, [
    [300, 500],
    [500, 460],
  ]);
  await expect.poll(() => strokeCounts(page)).toEqual([2]);
  await expect.poll(() => keptBoardCount(page)).toBe(2);

  await openBoardList(page);
  await page.locator('wb-board-list .board:not(.here) .open').click();
  await expect.poll(() => strokeCounts(page)).toEqual([1]);
  const dock = page.getByRole('toolbar', { name: 'Actions' });
  await dock.getByRole('button', { name: 'Fond' }).click();
  await page.locator('wb-dock .background-choices').getByRole('button', { name: 'Carreaux 1 cm' }).click();
  await expect.poll(() => lastChangedBackground(page)).toBe('squares');
  await goHome(page);
};

/** Two boards, the one changed last on 1 cm squares, and the worksheet with a stroke on its page 2. */
const prepareWork = async (page: Page): Promise<void> => {
  await prepareBoards(page);

  await openApp(page, 'Fiches PDF');
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Ouvrir une fiche PDF' }).click();
  await (await chooser).setFiles(WORKSHEET);
  await expectPage(page, 1);
  await page.getByRole('button', { name: 'Page suivante' }).click();
  await expectPage(page, 2);
  await drawStroke(page, [
    [500, 300],
    [800, 340],
  ]);
  await expect.poll(() => strokeCounts(page)).toEqual([1]);
  await goHome(page);
};

/** Backs up from the apps: the file downloads within the tap, and the notice says where it is. Gives its path. */
const backUp = async (page: Page, path: string): Promise<void> => {
  await openSettings(page);
  await expect(backup(page).locator('.kept')).toHaveText(KEEPS_TWO_BOARDS_AND_A_WORKSHEET_TEXT);
  await backup(page).getByRole('button', { name: 'Sauvegarder' }).click();
  const saveFile = page.getByRole('button', { name: 'Enregistrer le fichier' });
  await expect(saveFile).toBeVisible();
  const download = page.waitForEvent('download');
  await saveFile.click();
  expect((await download).suggestedFilename()).toMatch(BACKUP_FILE_NAME);
  await (await download).saveAs(path);
  await expect(page.getByText(DOWNLOADED_TEXT)).toBeVisible();
  await expect(saveFile).toBeHidden();
};

/** Picks a file in "Restaurer", as the Finder gives it. */
const pickBackup = async (page: Page, path: string): Promise<void> => {
  await openSettings(page);
  const chooser = page.waitForEvent('filechooser');
  await backup(page).getByRole('button', { name: 'Restaurer' }).click();
  await (await chooser).setFiles(path);
};

const restore = async (page: Page, path: string): Promise<void> => {
  await pickBackup(page, path);
  // The question's buttons are the dialog's light children: they are found from the question, not its inner dialog.
  const question = page.locator('wb-question-dialog');
  await expect(question.getByRole('dialog', { name: 'Restaurer cette sauvegarde ?' })).toBeVisible();
  await expect(question.getByText(/: 2 tableaux et 1 fiche\./u)).toBeVisible();
  await question.getByRole('button', { name: 'Restaurer' }).click();
};

test.beforeEach(async ({ context }) => {
  await withoutSavePicker(context);
});

test('backs up the boards and worksheets, and restores them in a browser that kept nothing', async ({
  browser,
  page,
}, testInfo) => {
  // Two browsers, a backup and two restores: on CI's WebKit it runs past the default 30 seconds.
  test.slow();
  const path = testInfo.outputPath('backup.wbplus');
  await page.goto('/');
  expect(await page.evaluate(() => 'showSaveFilePicker' in window)).toBe(false);
  await prepareWork(page);
  const requestsWhileBackingUp = recordRequests(page);
  await backUp(page, path);
  expect(requestsWhileBackingUp).toEqual([]);

  const fresh = await browser.newContext();
  const other = await fresh.newPage();
  await other.goto('/');
  await expectKept(other, KEEPS_NOTHING_TEXT);
  const requestsWhileRestoring = recordRequests(other);

  await restore(other, path);

  await expect(other.getByText('Ajoutés : 3. Mis à jour : 0. Déjà à jour : 0.')).toBeVisible();
  await expectKept(other, KEEPS_TWO_BOARDS_AND_A_WORKSHEET_TEXT);
  expect(requestsWhileRestoring).toEqual([]);

  // The board changed last, though made first and with the less ink, with its ink and its background.
  await openApp(other, 'Tableau blanc');
  await expect(other.locator('wb-whiteboard-app')).toHaveClass(/\bready\b/u);
  await expect.poll(() => strokeCounts(other)).toEqual([1]);
  const dock = other.getByRole('toolbar', { name: 'Actions' });
  await dock.getByRole('button', { name: 'Fond' }).click();
  await expect(
    other.locator('wb-dock .background-choices').getByRole('button', { name: 'Carreaux 1 cm' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await other.keyboard.press('Escape');
  await goHome(other);

  // The worksheet in the list with its picture, opening on its page shown last, with its ink.
  await openApp(other, 'Fiches PDF');
  const tile = other.locator('wb-worksheet-library .worksheet');
  await expect(tile).toHaveCount(1);
  await expect(tile.locator('img')).toHaveJSProperty('complete', true);
  expect(await tile.locator('img').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await tile.getByText('worksheet', { exact: true }).click();
  await expectPage(other, 2);
  await expect.poll(() => strokeCounts(other)).toEqual([1]);
  await other.getByRole('button', { name: 'Page précédente' }).click();
  await expectPage(other, 1);
  await expect.poll(() => strokeCounts(other)).toEqual([0]);
  await goHome(other);

  // The same file again doubles nothing.
  expect(await keptBoardCount(other)).toBe(2);
  const requestsWhileRestoringAgain = recordRequests(other);
  await restore(other, path);
  await expect(other.getByText('Ajoutés : 0. Mis à jour : 0. Déjà à jour : 3.')).toBeVisible();
  expect(await keptBoardCount(other)).toBe(2);
  expect(requestsWhileRestoringAgain).toEqual([]);
  await fresh.close();
});

test('refuses a PDF picked in "Restaurer", and adds nothing', async ({ page }) => {
  await page.goto('/');
  await expectKept(page, KEEPS_NOTHING_TEXT);

  await pickBackup(page, WORKSHEET);

  await expect(page.getByText('Sauvegarde non restaurée')).toBeVisible();
  await expect(
    page.getByText('Ce fichier n’est pas une sauvegarde de Whiteboard+. Choisissez un fichier .wbplus.'),
  ).toBeVisible();
  await expect(page.getByText('Restaurer cette sauvegarde ?')).toBeHidden();
  await expect(backup(page).locator('.kept')).toHaveText(KEEPS_NOTHING_TEXT);
  expect(await keptBoardCount(page)).toBe(0);
});

test('backs up and restores with no network, once the app is installed', async ({ context, page }, testInfo) => {
  const path = testInfo.outputPath('offline.wbplus');
  await page.goto('/');
  await controlBySw(page);
  await prepareWork(page);
  await context.setOffline(true);
  const requests = recordRequests(page);

  await backUp(page, path);
  await restore(page, path);

  await expect(page.getByText('Ajoutés : 0. Mis à jour : 0. Déjà à jour : 3.')).toBeVisible();
  expect(requests).toEqual([]);
});
