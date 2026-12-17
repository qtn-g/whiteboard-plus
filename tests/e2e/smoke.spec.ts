import { expect, test } from '@playwright/test';

import { drawStroke, fakeScreenCapture, keptBoardCount, strokeCounts } from './support';

test.beforeEach(async ({ page }) => {
  await fakeScreenCapture(page);
  await page.goto('/');
});

test('opens on the launcher, in French, light, with its tools at the bottom', async ({ page }) => {
  await expect(page.getByText('Choisissez une application')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  const share = await page.getByRole('button', { name: 'Partager l’écran' }).boundingBox();
  const viewport = page.viewportSize();
  expect(share && viewport && share.y > viewport.height / 2).toBe(true);
});

test('keeps a whiteboard drawing across a reload', async ({ page }) => {
  await page.locator('jl-card').filter({ hasText: 'Tableau blanc' }).click();
  await drawStroke(page, [
    [300, 300],
    [500, 260],
    [700, 340],
  ]);
  await expect.poll(() => strokeCounts(page)).toEqual([1]);
  // Each stroke is written as it ends.
  await expect.poll(() => keptBoardCount(page)).toBe(1);

  await page.reload();

  await expect.poll(() => strokeCounts(page)).toEqual([1]);
  await page.getByRole('button', { name: 'Tableaux' }).click();
  await expect(page.locator('wb-board-list jl-card')).toHaveCount(1);
});

test('keeps the split layout and the language across a reload', async ({ page }) => {
  await page.getByRole('button', { name: 'Diviser' }).click();
  await page.getByRole('button', { name: '70 / 30' }).click();
  await page.getByRole('radio', { name: 'DE' }).click();
  await expect(page.getByRole('button', { name: 'Bildschirm freigeben' })).toBeVisible();

  await page.reload();

  await expect(page.locator('wb-pane')).toHaveCount(2);
  await expect(page.getByRole('button', { name: 'Bildschirm freigeben' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  const [left, right] = await Promise.all([0, 1].map((index) => page.locator('wb-pane').nth(index).boundingBox()));
  expect(left && right && left.width / (left.width + right.width)).toBeCloseTo(0.7, 1);
});

test('shares the screen beside the app in use, draws over it, freezes and saves it', async ({ page }) => {
  await page.locator('jl-card').filter({ hasText: 'Tableau blanc' }).click();
  await page.getByRole('button', { name: 'Partager l’écran' }).click();
  await page.getByRole('button', { name: 'Choisir une fenêtre' }).click();
  await expect(page.locator('wb-screen-app video')).toHaveJSProperty('videoWidth', 1600);

  await page.getByRole('button', { name: 'Dessiner' }).click();
  const layer = await page.locator('wb-ink-layer').boundingBox();
  if (!layer) {
    throw new Error('No ink layer.');
  }
  const middle: readonly [number, number] = [layer.x + layer.width / 2, layer.y + layer.height / 3];
  await drawStroke(page, [middle, [middle[0] + 120, middle[1] + 40]]);
  await page.getByRole('button', { name: 'Figer' }).click();
  await expect(page.getByRole('button', { name: 'Reprendre' })).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Enregistrer' }).click();

  expect((await download).suggestedFilename()).toMatch(/^Whiteboard\+ \d{4}-\d{2}-\d{2} \d{2}\.\d{2}\.png$/);
});

test('starts with no network once installed', async ({ context, page }) => {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);

  await context.setOffline(true);
  await page.reload();

  await expect(page.getByText('Choisissez une application')).toBeVisible();
  await page.getByRole('radio', { name: 'DE' }).click();
  await expect(page.getByText('Wählen Sie eine Anwendung')).toBeVisible();
});
