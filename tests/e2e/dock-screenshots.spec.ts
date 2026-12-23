import { expect, test } from '@playwright/test';

import {
  barButton,
  chooseInStrip,
  drawStroke,
  expectButtonsWhole,
  expectOneRow,
  fakeScreenCapture,
  openOverlay,
  tapAction,
} from './support';

import type { Page } from '@playwright/test';

/** The worksheet shown: four A4 pages. */
const FIXTURE = new URL('./fixtures/worksheet.pdf', import.meta.url).pathname;

/** The names the pictures' way goes through, by language. */
const LANGUAGES = [
  {
    code: 'fr',
    label: 'Français',
    names: { board: 'Tableau blanc', open: 'Ouvrir une fiche PDF', pdf: 'Fiches PDF', red: 'Rouge', split: 'Diviser' },
    share: { choose: 'Choisir une fenêtre', draw: 'Dessiner', start: 'Partager l’écran' },
  },
  {
    code: 'de',
    label: 'Deutsch',
    names: {
      board: 'Wandtafel',
      open: 'PDF-Arbeitsblatt öffnen',
      pdf: 'PDF-Arbeitsblätter',
      red: 'Rot',
      split: 'Teilen',
    },
    share: { choose: 'Ein Fenster wählen', draw: 'Zeichnen', start: 'Bildschirm freigeben' },
  },
] as const;

const SIZES = [
  { height: 1080, width: 1920 },
  { height: 768, width: 1024 },
  { height: 1024, width: 768 },
] as const;

// Pictures to look at in review, in one browser; what they show is checked in both by dock.spec.ts.
test.skip(({ browserName }) => browserName !== 'chromium', 'Pictures are taken in Chromium alone.');

for (const { code, label, names, share } of LANGUAGES) {
  for (const { height, width } of SIZES) {
    test(`takes the bar's pictures at ${width} by ${height}, in ${label}`, async ({ page }) => {
      test.slow();
      await page.setViewportSize({ height, width });
      await fakeScreenCapture(page);
      await page.goto('/');
      await page.getByRole('button', { name: 'Réglages' }).click();
      await page.locator('wb-settings-menu .language select').selectOption({ label });
      await page.keyboard.press('Escape');
      /** Asserts one row with nothing cut, then takes the picture. */
      const take = async (name: string): Promise<void> => {
        await expectOneRow(page);
        await expectButtonsWhole(page, page.locator('wb-dock .dock'));
        await page.screenshot({ path: `test-results/bar/${code}-${width}x${height}-${name}.png` });
      };

      await take('apps');
      await page.locator('jl-card').filter({ hasText: names.board }).click();
      await expect(page.locator('wb-whiteboard-app')).toHaveClass(/\bready\b/u);
      await takeTools(page, { red: names.red, take: (tool) => take(`whiteboard-${tool}`) });
      await tapAction(page, names.split);
      await expect(page.locator('wb-pane')).toHaveCount(2);
      await take('split');

      await page.locator('wb-pane').nth(1).locator('jl-card').filter({ hasText: names.pdf }).click();
      const choosing = page.waitForEvent('filechooser');
      await page.getByRole('button', { name: names.open }).click();
      await (await choosing).setFiles(FIXTURE);
      await expect(page.locator('wb-pdf-app canvas').first()).toBeVisible();
      await barButton(page, 'more').click();
      await page.locator('wb-dock .overlay .unsplit').click();
      await expect(page.locator('wb-pane')).toHaveCount(1);
      await expect(page.locator('wb-pdf-app')).toBeVisible();
      await takeTools(page, { red: names.red, take: (tool) => take(`worksheet-${tool}`) });

      await tapAction(page, share.start);
      await page.getByRole('button', { name: share.choose }).click();
      await expect(page.locator('wb-screen-app video')).toHaveJSProperty('videoWidth', 1600);
      await page.getByRole('button', { name: share.draw }).click();
      await expect(barButton(page, 'freeze')).toBeVisible();
      await takeTools(page, { red: names.red, take: (tool) => take(`screen-${tool}`) });
    });
  }
}

/** The bar with a black pen, a red one, its strip, the highlighter and the eraser, then what "Plus" opens. */
const takeTools = async (
  page: Page,
  { red, take }: { readonly red: string; readonly take: (tool: string) => Promise<void> },
): Promise<void> => {
  await barButton(page, 'eraser').click();
  await barButton(page, 'pen').click();
  // Black again: a board before this one may have left the pen red.
  await barButton(page, 'pen').click();
  await page.locator('wb-dock .pen-strip .color').first().click();
  await expect(openOverlay(page)).toHaveCount(0);
  await drawStroke(page, [
    [200, 300],
    [260, 330],
    [320, 300],
  ]);
  await take('black-pen');
  await chooseInStrip(page, red);
  await take('red-pen');
  await barButton(page, 'pen').click();
  await take('pen-strip');
  await page.keyboard.press('Escape');
  await barButton(page, 'highlighter').click();
  await take('highlighter');
  await barButton(page, 'eraser').click();
  await take('eraser');
  await barButton(page, 'more').click();
  await expectButtonsWhole(page, openOverlay(page));
  await take('more');
  await page.keyboard.press('Escape');
};
