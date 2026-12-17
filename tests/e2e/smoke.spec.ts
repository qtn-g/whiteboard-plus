import { expect, test } from '@playwright/test';

import { drawStroke, fakeScreenCapture, keptBoardCount, strokeCounts } from './support';

import type { Page } from '@playwright/test';

/** The dock whole on the screen, on one row: narrower than the board, its buttons show their icon alone. */
const expectDockOnScreen = async (page: Page): Promise<void> => {
  const box = await page.getByRole('toolbar', { name: 'Actions' }).boundingBox();
  const button = await page.locator('wb-dock .undo').boundingBox();
  const width = page.viewportSize()?.width ?? 0;
  expect(box && box.x >= 0 && box.x + box.width <= width).toBe(true);
  expect(box && button && box.height < 2 * button.height).toBe(true);
};

test.beforeEach(async ({ page }) => {
  await fakeScreenCapture(page);
  await page.goto('/');
});

test('opens on the launcher, in French, light, with every action in one dock at the bottom', async ({ page }) => {
  await expect(page.getByText('Touchez une application pour l’ouvrir dans ce panneau.')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  const dock = page.getByRole('toolbar', { name: 'Actions' });
  await expect(dock.getByRole('button', { name: 'Partager l’écran' })).toBeVisible();
  const box = await dock.boundingBox();
  const viewport = page.viewportSize();
  expect(box && viewport && box.y > viewport.height / 2).toBe(true);
});

test('drives the whiteboard from the dock: tools, colours, undo', async ({ page }) => {
  await page.locator('jl-card').filter({ hasText: 'Tableau blanc' }).click();
  // The whiteboard takes ink once its board is read.
  await expect(page.locator('wb-whiteboard-app')).toHaveClass(/\bready\b/u);
  // A new board is kept once it holds ink: until then, its header says nothing of it.
  await expect(page.getByText('Enregistré sur ce Mac', { exact: true })).toBeHidden();
  const dock = page.getByRole('toolbar', { name: 'Actions' });
  await expect(dock.getByRole('button', { name: 'Stylo' })).toHaveAttribute('aria-pressed', 'true');
  await expectDockOnScreen(page);

  await dock.getByRole('button', { name: 'Gomme' }).click();
  await expect(dock.getByRole('button', { name: 'Rouge' })).toBeHidden();
  await dock.getByRole('button', { name: 'Stylo' }).click();
  // Green from the colour's menu, which closes; black, the colour given up, waits beside it.
  await dock.getByRole('button', { name: 'Couleur : Noir' }).click();
  await dock.getByRole('button', { exact: true, name: 'Vert' }).click();
  await expect(dock.getByRole('button', { exact: true, name: 'Vert' })).toBeHidden();
  await dock.getByRole('button', { exact: true, name: 'Noir' }).click();
  await dock.getByRole('button', { exact: true, name: 'Vert' }).click();
  await expect(dock.getByRole('button', { name: 'Couleur : Vert' })).toBeVisible();
  await drawStroke(page, [
    [300, 300],
    [500, 260],
  ]);
  await expect.poll(() => strokeCounts(page)).toEqual([1]);
  await expect(page.getByText('Enregistré sur ce Mac', { exact: true })).toBeVisible();

  await dock.getByRole('button', { name: 'Annuler' }).click();

  await expect.poll(() => strokeCounts(page)).toEqual([0]);
});

test("opens the apps from the pane's chip, in place of the app", async ({ page }) => {
  await page.locator('jl-card').filter({ hasText: 'Tableau blanc' }).click();

  await page
    .locator('wb-pane')
    .getByRole('button', { name: /Tableau blanc/u })
    .click();

  await expect(page.getByText('Touchez une application pour l’ouvrir dans ce panneau.')).toBeVisible();
  await expect(
    page.getByRole('toolbar', { name: 'Actions' }).getByRole('button', { name: 'Applications' }),
  ).toHaveCount(0);
});

test('zooms the whiteboard with a trackpad pinch, and goes back to 100 % from the dock', async ({ page }) => {
  await page.locator('jl-card').filter({ hasText: 'Tableau blanc' }).click();
  const level = page.locator('wb-dock .zoom-level');
  await expect(level).toHaveText(/^100\s%$/u);

  // Chrome sends a trackpad's pinch as the wheel with Ctrl.
  await page.mouse.move(600, 400);
  await page.keyboard.down('Control');
  for (const _ of [1, 2, 3, 4, 5]) {
    await page.mouse.wheel(0, -20);
  }
  await page.keyboard.up('Control');

  await expect(level).not.toHaveText(/^100\s%$/u);
  await level.click();
  await expect(level).toHaveText(/^100\s%$/u);
});

test('keeps a whiteboard drawing across a reload', async ({ page }) => {
  await page.locator('jl-card').filter({ hasText: 'Tableau blanc' }).click();
  // The whiteboard takes ink once its board is read.
  await expect(page.locator('wb-whiteboard-app')).toHaveClass(/\bready\b/u);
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
  await expect(page.locator('wb-board-list .board')).toHaveCount(1);
});

test('keeps the split layout and the language across a reload', async ({ page }) => {
  await page.getByRole('button', { name: 'Diviser' }).click();
  const divider = page.getByRole('separator');
  const box = await divider.boundingBox();
  if (!box) {
    throw new Error('No divider.');
  }
  // Dragged to 30 / 70, showing the ratio meanwhile; a double tap puts it back; the arrows move it by 5 %.
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - (page.viewportSize()?.width ?? 0) * 0.2, box.y + box.height / 2, {
    steps: 8,
  });
  await expect(page.getByText(/^\d+ \/ \d+$/u)).toBeVisible();
  await page.mouse.up();
  await expect(page.getByText(/^\d+ \/ \d+$/u)).toBeHidden();
  await divider.dblclick();
  await divider.focus();
  // One after the other: each key moves the divider from where the last one left it.
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight']) {
    await page.keyboard.press(key);
  }
  // Both panes show the apps: either one's language will do.
  await page.getByRole('button', { name: 'Français' }).first().click();
  await page.getByRole('menuitem', { name: 'Deutsch' }).click();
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
  // The dock at its widest: split, sharing, drawing over the screen.
  await expectDockOnScreen(page);
  await page.getByRole('button', { name: 'Figer' }).click();
  await expect(page.getByRole('button', { name: 'Reprendre' })).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Enregistrer' }).click();

  expect((await download).suggestedFilename()).toMatch(/^Whiteboard\+ \d{4}-\d{2}-\d{2} \d{2}\.\d{2}\.png$/);
});

test('shares another window without stopping, then stops from the bar once the drawing may go', async ({ page }) => {
  await page.locator('jl-card').filter({ hasText: 'Tableau blanc' }).click();
  await page.getByRole('button', { name: 'Partager l’écran' }).click();
  await page.getByRole('button', { name: 'Choisir une fenêtre' }).click();
  const bar = page.locator('wb-screen-app .bar');
  await expect(bar.getByText('En direct')).toBeVisible();
  // Sharing: the dock offers to share no more, the window's bar stops it.
  await expect(
    page.getByRole('toolbar', { name: 'Actions' }).getByRole('button', { name: 'Partager l’écran' }),
  ).toHaveCount(0);

  await bar.getByRole('button', { name: 'Autre fenêtre' }).click();
  await expect(bar.getByText('En direct')).toBeVisible();
  await expect(page.locator('wb-screen-app video')).toHaveJSProperty('videoWidth', 1600);

  await bar.getByRole('button', { name: 'Dessiner' }).click();
  const layer = await page.locator('wb-ink-layer').boundingBox();
  if (!layer) {
    throw new Error('No ink layer.');
  }
  const middle: readonly [number, number] = [layer.x + layer.width / 2, layer.y + layer.height / 3];
  await drawStroke(page, [middle, [middle[0] + 120, middle[1] + 40]]);

  await bar.getByRole('button', { name: 'Arrêter' }).click();
  await expect(page.getByText('Arrêter le partage ?')).toBeVisible();
  await page.getByRole('button', { name: 'Continuer le partage' }).click();
  await expect(page.locator('wb-pane')).toHaveCount(2);

  await bar.getByRole('button', { name: 'Arrêter' }).click();
  await page.getByRole('button', { name: 'Arrêter et effacer' }).click();

  await expect(page.locator('wb-pane')).toHaveCount(1);
  await expect(page.getByText('Le Mac n’enregistre plus la fenêtre.')).toBeVisible();
  await page.getByRole('button', { name: 'Partager à nouveau' }).click();
  await expect(page.locator('wb-pane')).toHaveCount(2);
  await expect(bar.getByText('En direct')).toBeVisible();
});

test('opens the timer from the launcher, starts a preset, and finds it running after a reload', async ({ page }) => {
  await page.locator('jl-card').filter({ hasText: 'Minuteur' }).click();
  const timer = page.locator('wb-timer-app');
  await expect(timer.getByRole('group', { name: 'Mode' }).getByRole('button', { name: 'Minuteur' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await timer.getByRole('button', { name: '10 minutes' }).click();

  await expect(timer.getByText('sur 10 minutes')).toBeVisible();
  await expect(timer.locator('.countdown .digits')).toHaveText(/^(10:00|9:\d\d)$/u);
  await expect(page.locator('wb-pane').getByText('Minuteur · 10 min')).toBeVisible();
  await expect(timer.getByRole('button', { name: 'Pause' })).toBeVisible();

  await page.reload();

  await expect(page.locator('wb-timer-app').locator('.countdown .digits')).toHaveText(/^(10:00|9:\d\d)$/u);
  await expect(page.locator('wb-timer-app').getByText('sur 10 minutes')).toBeVisible();
});

test('starts with no network once installed', async ({ context, page }) => {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);

  await context.setOffline(true);
  await page.reload();

  await expect(page.getByText('Touchez une application pour l’ouvrir dans ce panneau.')).toBeVisible();
  await page.getByRole('button', { name: 'Français' }).click();
  await page.getByRole('menuitem', { name: 'Deutsch' }).click();
  await expect(page.getByText('Tippen Sie auf eine Anwendung, um sie in diesem Bereich zu öffnen.')).toBeVisible();
});
