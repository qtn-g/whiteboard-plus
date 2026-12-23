import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

import {
  barButton,
  chooseInStrip,
  controlBySw,
  drawStroke,
  expectBarInNarrowPane,
  NARROWEST_PANE,
  SAVED_TEXT,
  splitAt,
  strokeBounds,
  strokeColors,
  strokeCounts,
  tapAction,
} from './support';

import type { Download, Page } from '@playwright/test';

/** A worksheet of four A4 pages, "Fiche 1 / 4" to "Fiche 4 / 4", with lines to fill in. */
const FIXTURE = new URL('./fixtures/worksheet.pdf', import.meta.url).pathname;

/**
 * A page as a school's copier scans it: one black-and-white image, CCITT Group 4, "Fiche scannée" over three lines and a
 * black box. pdf.js decodes such images only with its wasm decoders, or their fallbacks.
 */
const SCANNED = new URL('./fixtures/scanned-worksheet.pdf', import.meta.url).pathname;

/** pdf.js's standard fonts, for the test to read a PDF's text as the app does. */
const STANDARD_FONTS = new URL('../../node_modules/pdfjs-dist/standard_fonts/', import.meta.url).pathname;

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

/** Where the stroke is drawn on page 2, on the screen: from its first point to its last, a finger's width round it. */
const STROKE_AREA = { bottom: 370, left: 470, right: 830, top: 270 } as const;

/**
 * How many pixels of the page shown are the pen's red, in all and within the stroke's area: the ink printed on a saved
 * PDF's page is part of its picture.
 */
const redPixels = (page: Page): Promise<{ readonly all: number; readonly inStroke: number }> =>
  page.locator('wb-pdf-app wb-ink-surface canvas.finished').evaluate((canvas: HTMLCanvasElement, area) => {
    const context = canvas.getContext('2d');
    if (!context || canvas.width === 0) {
      return { all: 0, inStroke: 0 };
    }
    const box = canvas.getBoundingClientRect();
    const ratio = canvas.width / box.width;
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    const red = Array.from({ length: canvas.width * canvas.height }, (_, pixel) => pixel).filter((pixel) => {
      const index = pixel * 4;
      return (data[index] ?? 0) > 180 && (data[index + 1] ?? 255) < 100 && (data[index + 2] ?? 255) < 100;
    });
    const inStroke = red.filter((pixel) => {
      const x = box.left + (pixel % canvas.width) / ratio;
      const y = box.top + Math.floor(pixel / canvas.width) / ratio;
      return x >= area.left && x <= area.right && y >= area.top && y <= area.bottom;
    });
    return { all: red.length, inStroke: inStroke.length };
  }, STROKE_AREA);

/**
 * Safari has no save window: the PDF goes to the downloads. Chrome's is taken away, so the test sees the same, and
 * the save window itself is on the manual checklist.
 */
const withoutSaveWindow = async (page: Page): Promise<void> => {
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, 'showSaveFilePicker');
  });
};

/** Writes on page 2 alone, in red, from the bar. */
const writeOnPageTwo = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: 'Page suivante' }).click();
  await expectPage(page, 2);
  await expect.poll(() => pageIsDrawn(page)).toBe(true);
  await chooseInStrip(page, 'Rouge');
  await drawStroke(page, [
    [500, 300],
    [650, 320],
    [800, 340],
  ]);
  await expect.poll(() => strokeCounts(page)).toEqual([1]);
};

/** "Enregistrer", then "Toute la fiche en PDF" once it is ready: the PDF lands in the downloads. */
const savePdf = async (page: Page): Promise<Download> => {
  await tapAction(page, 'Enregistrer');
  await expect(page.getByText('Enregistrer « worksheet »')).toBeVisible();
  const choice = page.getByRole('button', { name: /Toute la fiche en PDF/u });
  await expect(choice).toBeEnabled();
  const download = page.waitForEvent('download');
  await choice.click();
  return download;
};

/** A PDF's pages as pdf.js reads them: their size in points and their text. */
const readPdf = async (path: string): Promise<{ size: [number, number]; text: string }[]> => {
  // pdf.js takes plain bytes, not Node's Buffer.
  const task = getDocument({ data: new Uint8Array(await readFile(path)), standardFontDataUrl: STANDARD_FONTS });
  const pdf = await task.promise;
  const pages = await Promise.all(
    Array.from({ length: pdf.numPages }, async (_, index) => {
      const read = await pdf.getPage(index + 1);
      const { height, width } = read.getViewport({ scale: 1 });
      const content = await read.getTextContent();
      const text = content.items.map((item) => ('str' in item ? item.str : '')).join(' ');
      return { size: [Math.round(width), Math.round(height)] as [number, number], text };
    }),
  );
  await task.destroy();
  return pages;
};

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('opens a PDF, writes on its second page, and finds the ink there after a reload', async ({ page }) => {
  await openPdfApp(page);
  await pickWorksheet(page);
  await expectPage(page, 1);
  await expect(page.getByText(SAVED_TEXT)).toBeVisible();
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

test('turns a stroke on a worksheet red, selected with a loop, and finds it red after a reload', async ({ page }) => {
  await openPdfApp(page);
  await pickWorksheet(page);
  await expectPage(page, 1);
  await expect.poll(() => pageIsDrawn(page)).toBe(true);
  await drawStroke(page, [
    [500, 300],
    [650, 320],
    [800, 340],
  ]);
  await expect.poll(() => strokeCounts(page)).toEqual([1]);

  await tapAction(page, 'Sélection');
  await drawStroke(page, [
    [460, 260],
    [840, 260],
    [840, 380],
    [460, 380],
    [460, 270],
  ]);
  await page.getByRole('toolbar', { name: 'Sélection' }).getByRole('button', { exact: true, name: 'Rouge' }).click();

  await expect.poll(() => strokeColors(page)).toEqual([['#dc2626']]);
  await expect(page.getByText(SAVED_TEXT)).toBeVisible();
  await page.reload();
  await expectPage(page, 1);
  await expect.poll(() => strokeColors(page)).toEqual([['#dc2626']]);
});

test('moves the page of a worksheet with one finger and "Déplacer", and writes nothing', async ({ page }) => {
  await openPdfApp(page);
  await pickWorksheet(page);
  await expectPage(page, 1);
  await expect.poll(() => pageIsDrawn(page)).toBe(true);
  await barButton(page, 'move').click();
  await drawStroke(page, [
    [700, 450],
    [640, 330],
  ]);
  await expect(barButton(page, 'undo')).toBeDisabled();
  await barButton(page, 'pen').click();
  const ink = await page.locator('wb-pdf-app wb-ink-surface').boundingBox();
  if (!ink) {
    throw new Error('No ink on the page.');
  }

  // The page 595 points wide between margins of 24, under 96 for the header: moved 60 to the left and 120 up.
  const scale = (ink.width - 2 * 24) / 595;
  await drawStroke(page, [
    [ink.x + 600, ink.y + 300],
    [ink.x + 650, ink.y + 300],
  ]);

  await expect.poll(() => strokeCounts(page)).toEqual([1]);
  const [[box] = []] = await strokeBounds(page);
  expect(box?.left).toBeCloseTo((600 + 60 - 24) / scale, 0);
  expect(box?.top).toBeCloseTo((300 + 120 - 96) / scale, 0);
});

test("keeps the selection's buttons clear of the page's turn, beside a note in the margin", async ({ page }) => {
  await openPdfApp(page);
  await pickWorksheet(page);
  await expectPage(page, 1);
  await expect.poll(() => pageIsDrawn(page)).toBe(true);
  const turn = await page.getByRole('button', { name: 'Page précédente' }).boundingBox();
  if (!turn) {
    throw new Error('No button to turn the page.');
  }
  // Under the button, near enough that the bar above the note's frame lies at its height.
  const noteTop = turn.y + turn.height + 20;
  await drawStroke(page, [
    [40, noteTop],
    [100, noteTop + 10],
  ]);
  await expect.poll(() => strokeCounts(page)).toEqual([1]);
  await tapAction(page, 'Sélection');
  await drawStroke(page, [
    [70, noteTop + 5],
    [70, noteTop + 5],
  ]);

  const bar = await page.getByRole('toolbar', { name: 'Sélection' }).boundingBox();

  expect(bar && bar.y < turn.y + turn.height && bar.x >= turn.x + turn.width).toBe(true);
});

for (const { height, name, share, width } of [
  { height: 800, name: 'a pane at 30 %', share: 0.3, width: 1440 },
  { height: 800, name: 'the narrowest pane', share: NARROWEST_PANE, width: 1440 },
  { height: 768, name: 'the narrowest pane, 1024 pixels wide', share: NARROWEST_PANE, width: 1024 },
]) {
  test(`keeps the selection's buttons whole beside the page's turn in ${name}`, async ({ page }) => {
    await page.setViewportSize({ height, width });
    await openPdfApp(page);
    await pickWorksheet(page);
    await expectPage(page, 1);
    await splitAt(page, share);
    await expect.poll(() => pageIsDrawn(page)).toBe(true);

    await expectBarInNarrowPane(page, 'wb-pdf-app');
  });
}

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

test.describe('saved as a PDF', () => {
  test.beforeEach(async ({ page }) => {
    await withoutSaveWindow(page);
    await page.reload();
  });

  test('saves the whole worksheet as a PDF, its text still text, the ink on its own page', async ({ page }) => {
    await openPdfApp(page);
    await pickWorksheet(page);
    await expectPage(page, 1);
    await writeOnPageTwo(page);
    const requests: string[] = [];
    page.on('request', (request) => {
      if (!/^(?:data|blob):/u.test(request.url())) {
        requests.push(request.url());
      }
    });

    const download = await savePdf(page);

    // The app names it with spaces; WebKit on Linux turns them into underscores as it downloads.
    expect(download.suggestedFilename()).toMatch(/^worksheet[ _]annotée[ _]\d{4}-\d{2}-\d{2}[ _]\d{2}\.\d{2}\.pdf$/u);
    await expect(page.getByText(/^« worksheet annotée .+\.pdf » est dans les téléchargements\.$/u)).toBeVisible();
    await expect(page.getByText('Enregistrer « worksheet »')).toBeHidden();
    expect(requests).toEqual([]);
    const path = await download.path();
    const [saved, original] = await Promise.all([readPdf(path), readPdf(FIXTURE)]);
    expect(saved.map(({ size }) => size)).toEqual(original.map(({ size }) => size));
    expect(saved).toHaveLength(4);
    expect(saved[1]?.text).toContain('Fiche 2 / 4');

    // Opened again, the saved PDF is a new worksheet with the ink printed on its second page only.
    await page.getByRole('button', { exact: true, name: 'Fiches' }).click();
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Ouvrir une fiche PDF' }).click();
    await (await chooser).setFiles({
      buffer: await readFile(path),
      mimeType: 'application/pdf',
      name: download.suggestedFilename(),
    });
    await expect(page.locator('wb-pane .subject')).toHaveText(/ · 1 \/ 4$/u);
    await expect.poll(() => pageIsDrawn(page)).toBe(true);
    expect((await redPixels(page)).all).toBe(0);
    await page.getByRole('button', { name: 'Page suivante' }).click();
    await expect(page.locator('wb-pane .subject')).toHaveText(/ · 2 \/ 4$/u);
    await expect.poll(async () => (await redPixels(page)).inStroke).toBeGreaterThan(100);
    const red = await redPixels(page);
    expect(red.inStroke).toBe(red.all);
    expect(await strokeCounts(page)).toEqual([0]);
  });

  test('saves a worksheet as a PDF with no network', async ({ context, page }) => {
    await controlBySw(page);
    await openPdfApp(page);
    await pickWorksheet(page);
    await expectPage(page, 1);
    await writeOnPageTwo(page);

    await context.setOffline(true);
    const download = await savePdf(page);

    const saved = await readPdf(await download.path());
    expect(saved).toHaveLength(4);
  });
});
