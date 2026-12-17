import { expect, test } from '@playwright/test';

import { drawStroke, strokeCounts } from './support';

import type { Page } from '@playwright/test';

/** A worksheet of four A4 pages, "Fiche 1 / 4" to "Fiche 4 / 4", with lines to fill in. */
const FIXTURE = new URL('./fixtures/worksheet.pdf', import.meta.url).pathname;

/**
 * A page as a school's copier scans it: one black-and-white image, CCITT Group 4, "Fiche scannée" over three lines and a
 * black box. pdf.js decodes such images only with its wasm decoders, or their fallbacks.
 */
const SCANNED = new URL('./fixtures/scanned-worksheet.pdf', import.meta.url).pathname;

/** A text file named as a PDF: the name says PDF, the bytes do not. */
const NOT_A_PDF = new URL('./fixtures/not-a-worksheet.pdf', import.meta.url).pathname;

/** Where the page fetches the fixture from, to drop it as the Finder would. */
const FIXTURE_ROUTE = '/e2e-fixture/worksheet.pdf';

const openPdfApp = async (page: Page): Promise<void> => {
  await page.locator('jl-card').filter({ hasText: 'Fiches PDF' }).click();
  await expect(page.getByRole('button', { name: 'Ouvrir une fiche PDF' })).toBeVisible();
};

const pickWorksheet = async (page: Page, file = FIXTURE): Promise<void> => {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Ouvrir une fiche PDF' }).click();
  await (await chooser).setFiles(file);
};

/** The pane's header, once it shows the page: the worksheet's name and where it is in it. */
const expectPage = async (page: Page, shown: number): Promise<void> => {
  await expect(page.locator('wb-pane .subject')).toHaveText(`worksheet · ${shown} / 4`);
};

/** The service worker controls the page: what it precached answers with no network. */
const controlBySw = async (page: Page): Promise<void> => {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
};

/** Whether the page shown is drawn: the canvas under the ink holds the page's dark text, not a blank. */
const pageIsDrawn = (page: Page): Promise<boolean> =>
  page.locator('wb-pdf-app wb-ink-surface canvas.finished').evaluate((canvas: HTMLCanvasElement) => {
    const context = canvas.getContext('2d');
    if (!context || canvas.width === 0) {
      return false;
    }
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    return data.some((value, index) => index % 4 === 0 && value < 128 && (data[index + 3] ?? 0) > 0);
  });

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('opens a PDF, writes on its second page, and finds the ink there after a reload', async ({ page }) => {
  await openPdfApp(page);
  await pickWorksheet(page);
  await expectPage(page, 1);
  await expect(page.getByText('Enregistré sur ce Mac', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Page précédente' })).toBeDisabled();
  await expect.poll(() => pageIsDrawn(page)).toBe(true);

  await page.getByRole('button', { name: 'Page suivante' }).click();
  await expectPage(page, 2);
  await drawStroke(page, [
    [500, 300],
    [800, 340],
  ]);
  await expect.poll(() => strokeCounts(page)).toEqual([1]);
  await page.getByRole('button', { name: 'Page précédente' }).click();
  await expectPage(page, 1);
  await expect.poll(() => strokeCounts(page)).toEqual([0]);
  await page.getByRole('button', { name: 'Page suivante' }).click();
  await expectPage(page, 2);

  await page.reload();

  await expectPage(page, 2);
  await expect.poll(() => strokeCounts(page)).toEqual([1]);
  await expect.poll(() => pageIsDrawn(page)).toBe(true);
});

test.describe('from the Finder', () => {
  // The service worker would answer the fixture's address with the app: the test serves it itself.
  test.use({ serviceWorkers: 'block' });

  test('opens a PDF dropped from the Finder, and lists it with its picture to open again', async ({ page }) => {
    await page.route(`**${FIXTURE_ROUTE}`, (route) => route.fulfill({ contentType: 'application/pdf', path: FIXTURE }));
    await openPdfApp(page);

    await page.locator('wb-pdf-app').evaluate(async (app, address) => {
      const bytes = await (await fetch(address)).arrayBuffer();
      const transfer = new DataTransfer();
      transfer.items.add(new File([bytes], 'worksheet.pdf', { type: 'application/pdf' }));
      app.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: transfer }));
      app.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: transfer }));
    }, FIXTURE_ROUTE);

    await expectPage(page, 1);
    await page.getByRole('button', { exact: true, name: 'Fiches' }).click();
    await expect(page.getByText('Fiches ouvertes')).toBeVisible();
    const tile = page.locator('wb-worksheet-library .worksheet');
    await expect(tile).toHaveCount(1);
    await expect(tile.locator('img')).toHaveJSProperty('complete', true);
    await tile.getByText('worksheet', { exact: true }).click();
    await expectPage(page, 1);
  });
});

test('refuses a file that is not a PDF, in words, and keeps nothing', async ({ page }) => {
  await openPdfApp(page);
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Ouvrir une fiche PDF' }).click();

  await (await chooser).setFiles(NOT_A_PDF);

  await expect(page.getByText('Ce fichier n’est pas un PDF.', { exact: false })).toBeVisible();
  await expect(page.getByText('Fiches ouvertes')).toBeHidden();
});

test('precaches the PDF worker, and opens a worksheet with no network', async ({ context, page }) => {
  const worker = await page.evaluate(async () => {
    const script = await (await fetch('/sw.js')).text();
    return /pdf\.worker\.min-[\w-]+\.mjs/u.test(script);
  });
  expect(worker).toBe(true);
  await controlBySw(page);
  await openPdfApp(page);
  await pickWorksheet(page);
  await expectPage(page, 1);

  await context.setOffline(true);
  await page.reload();

  await expectPage(page, 1);
  await expect.poll(() => pageIsDrawn(page)).toBe(true);
  await page.getByRole('button', { name: 'Page suivante' }).click();
  await expectPage(page, 2);
  await expect.poll(() => pageIsDrawn(page)).toBe(true);
});

test('draws a black-and-white scan from the copier, with no network', async ({ context, page }) => {
  await controlBySw(page);
  await context.setOffline(true);
  await openPdfApp(page);

  await pickWorksheet(page, SCANNED);

  await expect(page.locator('wb-pane .subject')).toHaveText('scanned-worksheet · 1 / 1');
  await expect.poll(() => pageIsDrawn(page)).toBe(true);
});
