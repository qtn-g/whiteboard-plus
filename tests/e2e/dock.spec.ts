import { expect, test } from '@playwright/test';

import {
  actionsOf,
  barButton,
  boxOf,
  chooseInStrip,
  dockOf,
  drawStroke,
  expectButtonsWhole,
  expectOneRow,
  expectOnScreen,
  fakeCameras,
  fakeScreenCapture,
  keptBoardCount,
  MAC_CAMERA,
  openOverlay,
  strokeColors,
  strokeCounts,
  tapAction,
} from './support';

import type { Locator, Page } from '@playwright/test';
import type { Place } from '../types/support.types';

/** The worksheet the tests open: four A4 pages. */
const FIXTURE = new URL('./fixtures/worksheet.pdf', import.meta.url).pathname;

/** How long the hold that opens a strip takes, and a bit: the tests' own clock, not the app's constant. */
const HOLD_MS = 450;

const middleOf = async (locator: Locator): Promise<Place> => {
  const { height, width, x, y } = await boxOf(locator);
  return [x + width / 2, y + height / 2];
};

const openBoard = async (page: Page): Promise<void> => {
  await page
    .locator('jl-card')
    .filter({ hasText: /Tableau blanc|Wandtafel/u })
    .first()
    .click();
  await expect(page.locator('wb-whiteboard-app')).toHaveClass(/\bready\b/u);
};

/** The mouse goes down there, and stays down. */
const pressAt = async (page: Page, [x, y]: Place): Promise<void> => {
  await page.mouse.move(x, y);
  await page.mouse.down();
};

/** A choice of the strip that is open. */
const choice = (page: Page, name: string): Locator =>
  page.locator('wb-dock .strip:not([hidden])').getByRole('button', { exact: true, name });

const penStrip = (page: Page): Locator => page.locator('wb-dock .pen-strip');

test.beforeEach(async ({ page }) => {
  await fakeScreenCapture(page);
  await page.goto('/');
});

test('shows seven buttons 128 by 100, their icons 34 and their names 18, at 1920 pixels', async ({ page }) => {
  await page.setViewportSize({ height: 1080, width: 1920 });
  await openBoard(page);

  const buttons = await dockOf(page).evaluate((bar) =>
    [...bar.querySelectorAll('button')]
      .filter((button) => button.checkVisibility())
      .map((button) => {
        const { height, width } = button.getBoundingClientRect();
        const icon = button.querySelector('jl-icon')?.shadowRoot?.querySelector('svg')?.getBoundingClientRect();
        const name = button.querySelector('.name');
        const { fontSize, fontWeight } = getComputedStyle(name ?? button);
        return [name?.textContent, width, height, icon?.width, fontSize, fontWeight];
      }),
  );

  expect(buttons).toEqual(
    ['Stylo', 'Surligneur', 'Gomme', 'Déplacer', 'Annuler', 'Rétablir', 'Plus'].map((name) => [
      name,
      128,
      100,
      34,
      '18px',
      '600',
    ]),
  );
  const tab = await boxOf(page.locator('wb-dock .pen .tab'));
  expect([Math.round(tab.width), tab.height]).toEqual([146, 52]);
});

for (const { actions, language } of [
  { actions: { background: 'Fond', geometry: 'Géométrie', split: 'Diviser' }, language: 'Français' },
  { actions: { background: 'Hintergrund', geometry: 'Geometrie', split: 'Teilen' }, language: 'Deutsch' },
]) {
  for (const { height, width } of [
    { height: 1080, width: 1920 },
    { height: 768, width: 1024 },
    { height: 1024, width: 768 },
  ]) {
    test(`keeps the bar on one row, whole and named, and what it opens, at ${width} pixels, in ${language}`, async ({
      page,
    }) => {
      test.slow();
      await page.setViewportSize({ height, width });
      await page.getByRole('button', { name: 'Réglages' }).click();
      await page.locator('wb-settings-menu .language select').selectOption({ label: language });
      await page.keyboard.press('Escape');
      const checkBar = async (): Promise<void> => {
        await expectOneRow(page);
        await expectButtonsWhole(page, dockOf(page));
      };
      const checkOverlays = async (): Promise<void> => {
        for (const tool of ['pen', 'highlighter', 'eraser']) {
          // Another tool first: a tap on the one in use opens its strip.
          await barButton(page, 'move').click();
          await barButton(page, tool).click();
          await expect(openOverlay(page)).toHaveCount(0);
          await expect(page.locator(`wb-dock .${tool} .tab`)).toBeVisible();
          expectOnScreen(page, await boxOf(page.locator(`wb-dock .${tool} .tab`)));
          await barButton(page, tool).click();
          await expectButtonsWhole(page, openOverlay(page));
          await page.keyboard.press('Escape');
        }
        await barButton(page, 'more').click();
        await expectButtonsWhole(page, openOverlay(page));
        await actionsOf(page).getByRole('button', { exact: true, name: actions.background }).click();
        await expectButtonsWhole(page, openOverlay(page));
        await page.keyboard.press('Escape');
        await tapAction(page, actions.geometry);
        await expectButtonsWhole(page, openOverlay(page));
        await page.keyboard.press('Escape');
      };

      // No ink, one pane, then two; then the whiteboard in one of them, then alone.
      await checkBar();
      await page.locator('wb-dock .screen-buttons .split').click();
      await checkBar();
      await openBoard(page);
      await checkBar();
      await checkOverlays();
      await barButton(page, 'more').click();
      await actionsOf(page).locator('.unsplit').click();
      await expect(page.locator('wb-pane')).toHaveCount(1);
      await checkBar();
      await checkOverlays();
    });
  }
}

for (const { height, width } of [
  { height: 1080, width: 1920 },
  { height: 768, width: 1024 },
]) {
  test(`keeps the apps' buttons and the messages clear of the bar, ${width} pixels wide`, async ({ page }) => {
    await page.setViewportSize({ height, width });
    await fakeCameras(page, [MAC_CAMERA]);
    await page.reload();
    /** Over the bar, its tab included, and under nothing else: a finger in its middle touches it. */
    const expectClear = async (locator: Locator): Promise<void> => {
      await expect(locator).toBeVisible();
      const box = await boxOf(locator);
      const bars = await page.locator('wb-dock .dock, wb-dock .tab:not([hidden])').all();
      const tops = await Promise.all(bars.map(async (bar) => (await bar.boundingBox())?.y ?? Infinity));
      expect(box.y + box.height).toBeLessThanOrEqual(Math.min(...tops));
    };

    for (const tile of await page.locator('jl-card').all()) {
      await expectClear(tile);
    }
    await page.locator('jl-card').filter({ hasText: 'Visualiseur' }).click();
    await expectClear(page.getByRole('button', { name: 'Allumer la caméra' }));

    await page.locator('wb-pane').getByRole('button', { name: 'Accueil' }).click();
    await page.locator('jl-card').filter({ hasText: 'Fiches PDF' }).click();
    const choosing = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Ouvrir une fiche PDF' }).click();
    await (await choosing).setFiles(FIXTURE);
    await expectClear(page.getByRole('button', { name: 'Page suivante' }));
    await expectClear(page.getByRole('button', { name: 'Page précédente' }));
  });
}

for (const { height, width } of [
  { height: 1080, width: 1920 },
  { height: 768, width: 1024 },
]) {
  test(`keeps a message clear of the bar, ${width} pixels wide`, async ({ page }) => {
    await page.setViewportSize({ height, width });
    // A file that is no PDF: the app says so in a message, at the bottom of the screen.
    await page.locator('jl-card').filter({ hasText: 'Fiches PDF' }).click();
    const choosing = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Ouvrir une fiche PDF' }).click();
    await (await choosing).setFiles({ buffer: Buffer.from('%PDF-'), mimeType: 'application/pdf', name: 'fiche.pdf' });

    const message = page.locator('jl-toast').first();
    await expect(message).toBeVisible();

    // It rises into its place.
    await expect
      .poll(async () => {
        const [box, bar] = [await boxOf(message), await boxOf(dockOf(page))];
        return box.y + box.height <= bar.y;
      })
      .toBe(true);
  });
}

test('chooses a colour in two taps from the tab, its next stroke in it, and closes with a second tap', async ({
  page,
}) => {
  await openBoard(page);
  const [tabX, tabY] = await middleOf(page.locator('wb-dock .pen .tab'));

  await page.mouse.click(tabX, tabY);
  await expect(penStrip(page)).toBeVisible();
  await expect(page.locator('wb-dock .pen .tab')).toBeHidden();
  await choice(page, 'Rouge').click();
  await expect(penStrip(page)).toBeHidden();
  await expect(page.locator('wb-dock .pen .tab')).toBeVisible();
  await barButton(page, 'pen').click();
  await expect(penStrip(page)).toBeVisible();
  await barButton(page, 'pen').click();
  await expect(penStrip(page)).toBeHidden();

  await drawStroke(page, [
    [400, 300],
    [600, 320],
  ]);
  await expect.poll(() => strokeColors(page)).toEqual([['#dc2626']]);
});

for (const { height, width } of [
  { height: 1080, width: 1920 },
  { height: 768, width: 1024 },
]) {
  test(`starts the strips of colours at the bar's left edge, ${width} pixels wide`, async ({ page }) => {
    await page.setViewportSize({ height, width });
    await openBoard(page);
    const barLeft = Math.round((await boxOf(dockOf(page))).x);

    for (const tool of ['pen', 'highlighter']) {
      await barButton(page, 'move').click();
      await barButton(page, tool).click();
      await barButton(page, tool).click();
      await expect.poll(async () => Math.round((await boxOf(openOverlay(page))).x)).toBe(barLeft);
      await page.keyboard.press('Escape');
    }
  });
}

test('fills the tool in use with its colour, black for the others, and tints the pen and the highlighter not in use', async ({
  page,
}) => {
  await openBoard(page);
  const fillOf = (tool: string): Promise<string> =>
    barButton(page, tool).evaluate((button) => getComputedStyle(button).backgroundColor);
  const lineOf = (tool: string): Promise<string> =>
    barButton(page, tool).evaluate((button) => {
      const { backgroundColor, content } = getComputedStyle(button, '::before');
      return content === 'none' ? 'none' : backgroundColor;
    });
  const [ink, yellow, black] = ['rgb(31, 35, 40)', 'rgb(250, 204, 21)', 'rgb(10, 10, 10)'];

  await expect.poll(() => fillOf('pen')).toBe(ink);
  expect([await lineOf('pen'), await lineOf('highlighter')]).toEqual(['none', yellow]);
  expect(await fillOf('highlighter')).not.toBe(yellow);

  await barButton(page, 'highlighter').click();
  await expect.poll(() => fillOf('highlighter')).toBe(yellow);
  expect([await lineOf('pen'), await lineOf('highlighter')]).toEqual([ink, 'none']);

  for (const tool of ['eraser', 'move']) {
    await barButton(page, tool).click();
    await expect.poll(() => fillOf(tool)).toBe(black);
  }
});

test('opens the strip of a tool held, its tab too, and changes nothing on release', async ({ page }) => {
  await openBoard(page);
  await pressAt(page, await middleOf(barButton(page, 'highlighter')));
  await expect(page.locator('wb-dock .highlighter-strip')).toBeVisible();
  await page.mouse.up();
  await expect(page.locator('wb-dock .highlighter-strip')).toBeVisible();
  await expect(choice(page, 'Jaune')).toHaveAttribute('aria-pressed', 'true');
  await expect(barButton(page, 'highlighter')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');

  // The strip opens in the tab's place, a choice right under the finger: it is not taken.
  await pressAt(page, await middleOf(page.locator('wb-dock .highlighter .tab')));
  await expect(page.locator('wb-dock .highlighter-strip')).toBeVisible();
  await page.waitForTimeout(HOLD_MS);
  await page.mouse.up();
  await expect(page.locator('wb-dock .highlighter-strip')).toBeVisible();
  await expect(choice(page, 'Jaune')).toHaveAttribute('aria-pressed', 'true');
});

test('takes a colour with a swipe up and a slide to it, and none with a swipe of 20 or a quick flick', async ({
  page,
}) => {
  await openBoard(page);
  const [x, y] = await middleOf(barButton(page, 'pen'));

  await pressAt(page, [x, y]);
  await page.mouse.move(x, y - 20);
  await expect(penStrip(page)).toBeHidden();
  await page.mouse.move(x, y - 25);
  await expect(penStrip(page)).toBeVisible();
  const [blueX, blueY] = await middleOf(choice(page, 'Violet'));
  await page.mouse.move(blueX, blueY, { steps: 6 });
  await expect(choice(page, 'Violet')).toHaveClass(/\baimed\b/u);
  await page.mouse.up();
  await expect(penStrip(page)).toBeHidden();
  await expect(barButton(page, 'pen')).toHaveAccessibleDescription(/Couleur : Violet/u);

  // Straight up onto the choice above the button, and off at once.
  await barButton(page, 'pen').click();
  const above = await penStrip(page).evaluate((strip, buttonX) => {
    const under = [...strip.querySelectorAll('.choice')].find((each) => {
      const { left, right } = each.getBoundingClientRect();
      return left < buttonX && buttonX < right;
    });
    const box = under?.getBoundingClientRect();
    return box && { name: under?.textContent, y: box.top + box.height / 2 };
  }, x);
  expect(above?.name).toBeTruthy();
  expect(above?.name).not.toBe('Violet');
  await page.keyboard.press('Escape');
  await barButton(page, 'pen').evaluate(
    (button, [startX, startY, endY]) => {
      const send = (name: string, { at, buttons }: { readonly at: number; readonly buttons: number }): void => {
        button.dispatchEvent(
          new PointerEvent(name, {
            bubbles: true,
            buttons,
            cancelable: true,
            clientX: startX,
            clientY: at,
            composed: true,
            isPrimary: true,
            pointerId: 1,
            pointerType: 'mouse',
          }),
        );
      };
      // In one go: the driver's own mouse may be slower than a flick.
      send('pointerdown', { at: startY, buttons: 1 });
      send('pointermove', { at: (startY + endY) / 2, buttons: 1 });
      send('pointermove', { at: endY, buttons: 1 });
      send('pointerup', { at: endY, buttons: 0 });
    },
    [x, y, above?.y ?? 0] as const,
  );
  await expect(penStrip(page)).toBeVisible();
  await expect(choice(page, 'Violet')).toHaveAttribute('aria-pressed', 'true');
});

for (const { name, opener } of [
  { name: 'a strip', opener: 'pen' },
  { name: 'what "Plus" opens', opener: 'more' },
]) {
  test(`only closes ${name} with a tap or a drag beside it, and draws again after`, async ({ page }) => {
    await openBoard(page);
    const presses: readonly (readonly Place[])[] = [
      [
        [300, 200],
        [300, 200],
      ],
      [
        [300, 200],
        [500, 260],
        [700, 200],
      ],
    ];
    for (const press of presses) {
      await barButton(page, opener).click();
      await expect(openOverlay(page)).toBeVisible();
      await drawStroke(page, press);
      await expect(openOverlay(page)).toHaveCount(0);
    }
    // On a button of the app too: the boards' list stays closed.
    await barButton(page, opener).click();
    const [listX, listY] = await middleOf(page.getByRole('button', { name: 'Tableaux' }));
    await page.mouse.click(listX, listY);
    await expect(openOverlay(page)).toHaveCount(0);
    await expect(page.locator('wb-board-list .board')).toHaveCount(0);

    await drawStroke(page, [
      [300, 300],
      [500, 320],
    ]);
    await expect.poll(() => strokeCounts(page)).toEqual([1]);
  });
}

test('selects no text and scrolls nothing under a finger that holds or slides', async ({ page }) => {
  await openBoard(page);
  const [x, y] = await middleOf(barButton(page, 'pen'));

  await pressAt(page, [x, y]);
  await page.mouse.move(x, y - 30);
  await page.mouse.move(x + 200, y - 60, { steps: 4 });
  await page.mouse.up();

  expect(await page.evaluate(() => getSelection()?.toString())).toBe('');
  const styles = await dockOf(page).evaluate((bar) => {
    const styleOf = (selector: string): CSSStyleDeclaration => getComputedStyle(bar.querySelector(selector) ?? bar);
    return ['.pen', '.pen .tab', '.highlighter', '.eraser'].map((selector) => {
      const style = styleOf(selector);
      const select = style.getPropertyValue('user-select') || style.getPropertyValue('-webkit-user-select');
      return [selector, select];
    });
  });
  expect(styles.map(([, select]) => select)).toEqual(['none', 'none', 'none', 'none']);
  expect(await barButton(page, 'pen').evaluate((button) => getComputedStyle(button).touchAction)).toBe('none');
});

test('moves nothing by itself for whom movement is a trouble', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openBoard(page);
  const moving = (): Promise<string[]> =>
    page.locator('wb-dock').evaluate((dock) =>
      [...(dock.shadowRoot?.querySelectorAll('.dock, .dock *, .overlay, .overlay *, .zoom, .zoom *') ?? [])]
        .filter((element) => {
          const { animationName, transitionDuration } = getComputedStyle(element);
          return animationName !== 'none' || transitionDuration.split(', ').some((each) => Number.parseFloat(each) > 0);
        })
        .map((element) => element.className.toString()),
    );

  expect(await moving()).toEqual([]);
  await barButton(page, 'pen').click();
  expect(await moving()).toEqual([]);
  await page.keyboard.press('Escape');
  await barButton(page, 'more').click();
  expect(await moving()).toEqual([]);
});

test('keeps a colour for the pen and another for the highlighter, across a reload', async ({ page }) => {
  await openBoard(page);
  await chooseInStrip(page, 'Rouge');
  await barButton(page, 'highlighter').click();
  await chooseInStrip(page, 'Rose');
  await drawStroke(page, [
    [300, 300],
    [500, 320],
  ]);
  await expect.poll(() => keptBoardCount(page)).toBe(1);

  await page.reload();

  await expect(page.locator('wb-whiteboard-app')).toHaveClass(/\bready\b/u);
  await expect(barButton(page, 'highlighter')).toHaveCSS('background-color', 'rgb(244, 114, 182)');
  await expect(barButton(page, 'highlighter')).toHaveAccessibleDescription(/Couleur : Rose/u);
  await expect(barButton(page, 'pen')).toHaveAccessibleDescription(/Couleur : Rouge/u);
  await expect.poll(() => strokeColors(page)).toEqual([['#f472b6']]);
});

test('moves the whiteboard with one finger, writes nothing, and never loses it', async ({ page }) => {
  await openBoard(page);
  const ink = await boxOf(page.locator('wb-whiteboard-app wb-ink-surface'));
  await barButton(page, 'move').click();
  await expect(page.locator('wb-dock .zoom-level')).toBeVisible();

  await drawStroke(page, [
    [600, 400],
    [500, 350],
  ]);
  // The finger draws with the pen where the board went: 100 to the left and 50 up.
  await barButton(page, 'pen').click();
  await drawStroke(page, [
    [ink.x + 300, ink.y + 200],
    [ink.x + 320, ink.y + 200],
  ]);
  await expect.poll(() => strokeCounts(page)).toEqual([1]);
  expect((await firstPoint(page)).map(Math.round)).toEqual([400, 250]);
  await barButton(page, 'undo').click();
  await expect(barButton(page, 'undo')).toBeDisabled();

  // Pushed as far as it goes, twice: 96 pixels of the first screen are left in the top left corner.
  await barButton(page, 'move').click();
  for (const _ of [1, 2, 3]) {
    await drawStroke(page, [
      [ink.x + ink.width - 20, 400],
      [ink.x + 5, 20],
    ]);
  }
  await barButton(page, 'pen').click();
  await drawStroke(page, [
    [ink.x + 20, ink.y + 150],
    [ink.x + 40, ink.y + 150],
  ]);
  await expect.poll(() => strokeCounts(page)).toEqual([1]);
  expect((await firstPoint(page))[0]).toBeCloseTo(ink.width - 96 + 20, 0);
});

test('slides a blank whiteboard down and right, and writes up and left of where it opened', async ({ page }) => {
  await openBoard(page);
  const ink = await boxOf(page.locator('wb-whiteboard-app wb-ink-surface'));
  await barButton(page, 'move').click();
  await drawStroke(page, [
    [400, 300],
    [700, 500],
  ]);
  await barButton(page, 'pen').click();
  await drawStroke(page, [
    [ink.x + 100, ink.y + 120],
    [ink.x + 140, ink.y + 120],
  ]);

  await expect.poll(() => strokeCounts(page)).toEqual([1]);
  expect((await firstPoint(page)).map(Math.round)).toEqual([-200, -80]);
});

/** Where the first stroke of the whiteboard starts, in the board's own units. */
const firstPoint = (page: Page): Promise<number[]> =>
  page.locator('wb-whiteboard-app wb-ink-surface').evaluate((surface) => {
    const strokes: unknown =
      'strokes' in surface && typeof surface.strokes === 'function' ? surface.strokes() : undefined;
    return Array.isArray(strokes) ? [...(strokes[0]?.points[0] ?? [])] : [];
  });
