import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

import {
  actionsOf,
  barButton,
  chooseBackground,
  chooseInStrip,
  dragDivider,
  drawStroke,
  expectBarInNarrowPane,
  expectBarWithinReach,
  fakeScreenCapture,
  keptBoardCount,
  keptEraser,
  keptStrokeCounts,
  NARROWEST_PANE,
  SAVED_TEXT,
  SHARE_STOPPED_TEXT,
  screenCaptureMissing,
  splitAt,
  strokeBounds,
  strokeColors,
  strokeCounts,
  tapAction,
  withAction,
} from './support';

import type { Download, Page } from '@playwright/test';
import type { StrokeBox } from '../types/support.types';

/** A colour as a picture's pixel holds it: red, green, blue and opacity, each from 0 to 255. */
type Pixel = readonly [number, number, number, number];

/** The board's paper, the grey of its plain lines, and the pen's red, as the PNG should hold them. */
const PAPER: Pixel = [0xf6, 0xf4, 0xef, 255];
const LINE_GREY: Pixel = [0xc2, 0xbe, 0xb4, 255];
const RED: Pixel = [0xdc, 0x26, 0x26, 255];

/** How far a pixel read back may stray from the colour drawn: a browser may round as it decodes. */
const PIXEL_TOLERANCE = 4;

/** Plain lines on the board, 40 board pixels apart, from its top: the picture has 2 pixels for each. */
const LINE_STEP = 40;
const PICTURE_SCALE = 2;

const expectPixel = (pixel: Pixel | undefined, expected: Pixel): void => {
  expect(pixel?.every((channel, index) => Math.abs(channel - (expected[index] ?? 0)) <= PIXEL_TOLERANCE)).toBe(true);
};

/** The language, in the menu of the cog at the top right of the apps: with two panes on the apps, either one's. */
const chooseLanguage = async (page: Page, language: string): Promise<void> => {
  await page.getByRole('button', { name: 'Réglages' }).first().click();
  await page.locator('wb-settings-menu .language select').first().selectOption({ label: language });
  await page.keyboard.press('Escape');
  await expect(page.locator('wb-settings-menu .panel').first()).toBeHidden();
};

/** A downloaded PNG read back in the page: its size, and its pixels at the places asked. */
const readPicture = async (
  page: Page,
  { download, at }: { readonly download: Download; readonly at: readonly (readonly [number, number])[] },
): Promise<{ width: number; height: number; pixels: Pixel[] }> => {
  const bytes = await readFile(await download.path());
  return page.evaluate(
    async ({ base64, places }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${base64}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext('2d');
      context?.drawImage(image, 0, 0);
      const pixels = places.map(([x, y]) => {
        const data = context?.getImageData(x, y, 1, 1).data ?? [];
        return [data[0] ?? 0, data[1] ?? 0, data[2] ?? 0, data[3] ?? 0] as const;
      });
      return { height: canvas.height, pixels, width: canvas.width };
    },
    { base64: bytes.toString('base64'), places: at },
  );
};

/** Every request the page makes from now on, but those to its own data: and blob: addresses. */
const recordRequests = (page: Page): string[] => {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (!/^(?:data|blob):/u.test(request.url())) {
      requests.push(request.url());
    }
  });
  return requests;
};

/** The bar whole on the screen, on one row. */
const expectDockOnScreen = async (page: Page): Promise<void> => {
  const box = await page.locator('wb-dock .dock').boundingBox();
  const button = await page.locator('wb-dock .undo').boundingBox();
  const width = page.viewportSize()?.width ?? 0;
  expect(box && box.x >= 0 && box.x + box.width <= width).toBe(true);
  expect(box && button && box.height < 2 * button.height).toBe(true);
};

/** One tap on "Plus", one on "Géométrie", one on an instrument: it is laid, or taken off, and the menu closes. */
const tapInstrument = async (page: Page, name: 'Règle' | 'Équerre' | 'Compas'): Promise<void> => {
  await tapAction(page, 'Géométrie');
  const menu = page.locator('wb-dock .instrument-choices');
  await menu.getByRole('button', { exact: true, name }).click();
  await expect(menu).toBeHidden();
};

/** Whether one of the rare actions is on, as "Rideau" is while the cover is laid. */
const expectPressed = (
  page: Page,
  { isPressed, name }: { readonly name: string; readonly isPressed: boolean },
): Promise<void> =>
  withAction(page, {
    check: (action) => expect(action).toHaveAttribute('aria-pressed', String(isPressed)),
    name,
  });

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
  await expect(page.getByText(SAVED_TEXT)).toBeHidden();
  const dock = page.getByRole('toolbar', { name: 'Actions' });
  await expect(dock.getByRole('button', { name: 'Stylo' })).toHaveAttribute('aria-pressed', 'true');
  await expectDockOnScreen(page);

  await dock.getByRole('button', { name: 'Gomme' }).click();
  await expect(page.locator('wb-dock').getByRole('button', { name: 'Rouge' })).toHaveCount(0);
  await dock.getByRole('button', { name: 'Stylo' }).click();
  // Green from the pen's strip, which closes, its button filled with the colour chosen.
  await chooseInStrip(page, 'Vert');
  await expect(dock.getByRole('button', { name: 'Stylo' })).toHaveAccessibleDescription(/Couleur : Vert/u);
  await expect(dock.getByRole('button', { name: 'Stylo' })).toHaveCSS('background-color', 'rgb(21, 128, 61)');
  await drawStroke(page, [
    [300, 300],
    [500, 260],
  ]);
  await expect.poll(() => strokeCounts(page)).toEqual([1]);
  await expect(page.getByText(SAVED_TEXT)).toBeVisible();

  await dock.getByRole('button', { name: 'Annuler' }).click();

  await expect.poll(() => strokeCounts(page)).toEqual([0]);
});

test('goes back to the apps from "Accueil" at the top of the pane, in place of the app', async ({ page }) => {
  await page.locator('jl-card').filter({ hasText: 'Tableau blanc' }).click();

  await page.locator('wb-pane').getByRole('button', { name: 'Accueil' }).click();

  await expect(page.getByText('Touchez une application pour l’ouvrir dans ce panneau.')).toBeVisible();
  await expect(
    page.getByRole('toolbar', { name: 'Actions' }).getByRole('button', { name: 'Applications' }),
  ).toHaveCount(0);
});

test('zooms the whiteboard with a trackpad pinch, and goes back to 100 % from the dock', async ({ page }) => {
  await page.locator('jl-card').filter({ hasText: 'Tableau blanc' }).click();
  const level = page.locator('wb-dock .zoom-level');
  // The zoom shows with "Déplacer" alone: the trackpad zooms with any tool.
  await expect(barButton(page, 'pen')).toHaveAttribute('aria-pressed', 'true');
  await expect(level).toBeHidden();

  // Chrome sends a trackpad's pinch as the wheel with Ctrl.
  await page.mouse.move(600, 400);
  await page.keyboard.down('Control');
  for (const _ of [1, 2, 3, 4, 5]) {
    await page.mouse.wheel(0, -20);
  }
  await page.keyboard.up('Control');

  await expect(level).toBeHidden();
  await barButton(page, 'move').click();
  await expect(level).not.toHaveText(/^100\s%$/u);
  await level.click();
  await expect(level).toHaveText(/^100\s%$/u);
});

test('saves the whole whiteboard as a PNG, sharp, on its paper and lines, without the set square', async ({ page }) => {
  await page.locator('jl-card').filter({ hasText: 'Tableau blanc' }).click();
  await expect(page.locator('wb-whiteboard-app')).toHaveClass(/\bready\b/u);
  await withAction(page, { check: (save) => expect(save).toBeDisabled(), name: 'Enregistrer' });
  await expect(barButton(page, 'freeze')).toBeHidden();
  await chooseBackground(page, 'Lignes');
  await chooseInStrip(page, 'Rouge');
  const board = await page.locator('wb-whiteboard-app wb-ink-surface').boundingBox();
  if (!board) {
    throw new Error('No board.');
  }
  // A red stroke across, between two lines; the set square over the middle of the board.
  const strokeY = 220;
  await drawStroke(page, [
    [board.x + 150, board.y + strokeY],
    [board.x + 300, board.y + strokeY],
    [board.x + 450, board.y + strokeY],
  ]);
  await tapInstrument(page, 'Équerre');
  const middle = [Math.round(board.width / 2), Math.round(board.height / 2 / LINE_STEP) * LINE_STEP + LINE_STEP / 2];
  const requests = recordRequests(page);

  const download = page.waitForEvent('download');
  await tapAction(page, 'Enregistrer');

  // The app names it with spaces; WebKit on Linux turns them into underscores as it downloads.
  expect((await download).suggestedFilename()).toMatch(/^Whiteboard\+[ _]\d{4}-\d{2}-\d{2}[ _]\d{2}\.\d{2}\.png$/u);
  const picture = await readPicture(page, {
    at: [
      [2559, 1599],
      [100, LINE_STEP * PICTURE_SCALE],
      [300 * PICTURE_SCALE, strokeY * PICTURE_SCALE],
      [(middle[0] ?? 0) * PICTURE_SCALE, (middle[1] ?? 0) * PICTURE_SCALE],
    ],
    download: await download,
  });
  expect([picture.width, picture.height]).toEqual([2560, 1600]);
  const [corner, line, stroke, underSetSquare] = picture.pixels;
  expectPixel(corner, PAPER);
  expectPixel(line, LINE_GREY);
  expectPixel(stroke, RED);
  expectPixel(underSetSquare, PAPER);
  expect(requests).toEqual([]);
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

test('rubs out the middle of a stroke, kept in two across a reload, and saved so as a PNG', async ({ page }) => {
  await page.locator('jl-card').filter({ hasText: 'Tableau blanc' }).click();
  await expect(page.locator('wb-whiteboard-app')).toHaveClass(/\bready\b/u);
  const dock = page.getByRole('toolbar', { name: 'Actions' });
  await chooseBackground(page, 'Blanc');
  await chooseInStrip(page, 'Rouge');
  const board = await page.locator('wb-whiteboard-app wb-ink-surface').boundingBox();
  if (!board) {
    throw new Error('No board.');
  }
  const strokeY = 220;
  await drawStroke(page, [
    [board.x + 150, board.y + strokeY],
    [board.x + 300, board.y + strokeY],
    [board.x + 450, board.y + strokeY],
  ]);
  await expect.poll(() => strokeCounts(page)).toEqual([1]);
  const rubRequests = recordRequests(page);

  // "Par endroits", the eraser's own way: a rub down across the middle cuts the stroke in two.
  await dock.getByRole('button', { exact: true, name: 'Gomme' }).click();
  await expect(dock.getByRole('button', { name: 'Gomme' })).toHaveAccessibleDescription('Gomme : Par endroits');
  await drawStroke(page, [
    [board.x + 300, board.y + strokeY - 70],
    [board.x + 300, board.y + strokeY + 70],
  ]);

  await expect.poll(() => strokeCounts(page)).toEqual([2]);
  await expect.poll(() => keptStrokeCounts(page)).toEqual([2]);
  expect(rubRequests).toEqual([]);
  await page.reload();
  await expect(page.locator('wb-whiteboard-app')).toHaveClass(/\bready\b/u);
  await expect.poll(() => strokeCounts(page)).toEqual([2]);
  const requests = recordRequests(page);
  const download = page.waitForEvent('download');
  await tapAction(page, 'Enregistrer');
  const picture = await readPicture(page, {
    at: [
      [200 * PICTURE_SCALE, strokeY * PICTURE_SCALE],
      [300 * PICTURE_SCALE, strokeY * PICTURE_SCALE],
      [400 * PICTURE_SCALE, strokeY * PICTURE_SCALE],
    ],
    download: await download,
  });
  const [left, rubbed, right] = picture.pixels;
  expectPixel(left, RED);
  expectPixel(rubbed, PAPER);
  expectPixel(right, RED);
  expect(requests).toEqual([]);
});

test('removes a whole stroke with one touch of "Trait entier", the way kept across a reload', async ({ page }) => {
  await page.locator('jl-card').filter({ hasText: 'Tableau blanc' }).click();
  await expect(page.locator('wb-whiteboard-app')).toHaveClass(/\bready\b/u);
  const dock = page.getByRole('toolbar', { name: 'Actions' });
  await drawStroke(page, [
    [300, 300],
    [500, 260],
    [700, 340],
  ]);
  await expect.poll(() => strokeCounts(page)).toEqual([1]);

  await dock.getByRole('button', { exact: true, name: 'Gomme' }).click();
  await chooseInStrip(page, 'Trait entier');
  await drawStroke(page, [
    [700, 340],
    [710, 345],
  ]);

  await expect.poll(() => strokeCounts(page)).toEqual([0]);
  await expect.poll(() => keptEraser(page)).toBe('stroke');
  await page.reload();
  await expect(page.locator('wb-whiteboard-app')).toHaveClass(/\bready\b/u);
  await expect(dock.getByRole('button', { name: 'Gomme' })).toHaveAccessibleDescription('Gomme : Trait entier');
});

test('draws a circle with one turn of the compass, kept across a reload, and saved without the instruments', async ({
  page,
}) => {
  await page.locator('jl-card').filter({ hasText: 'Tableau blanc' }).click();
  await expect(page.locator('wb-whiteboard-app')).toHaveClass(/\bready\b/u);
  await chooseBackground(page, 'Blanc');
  await chooseInStrip(page, 'Rouge');
  const board = await page.locator('wb-whiteboard-app wb-ink-surface').boundingBox();
  if (!board) {
    throw new Error('No board.');
  }
  const center = [board.width / 2, board.height / 2] as const;
  const around = (degrees: number, reach: number): [number, number] => [
    center[0] + reach * Math.cos((degrees * Math.PI) / 180),
    center[1] + reach * Math.sin((degrees * Math.PI) / 180),
  ];
  await tapInstrument(page, 'Compas');

  // One turn of its pencil's grip, 40 pixels beyond the pencil, by a finger that does not keep its distance.
  await drawStroke(
    page,
    Array.from({ length: 16 }, (_, index) => around(index * 24, index % 2 === 0 ? 240 : 225)).map(
      ([x, y]) => [board.x + x, board.y + y] as const,
    ),
  );

  await expect.poll(() => strokeCounts(page)).toEqual([1]);
  await expect.poll(() => keptStrokeCounts(page)).toEqual([1]);
  await page.reload();
  await expect(page.locator('wb-whiteboard-app')).toHaveClass(/\bready\b/u);
  await expect.poll(() => strokeCounts(page)).toEqual([1]);
  await expectPressed(page, { isPressed: false, name: 'Géométrie' });

  await tapInstrument(page, 'Règle');
  await tapInstrument(page, 'Compas');
  const requests = recordRequests(page);
  const download = page.waitForEvent('download');
  await tapAction(page, 'Enregistrer');
  const inPicture = ([x, y]: readonly [number, number]): [number, number] => [
    Math.round(x * PICTURE_SCALE),
    Math.round(y * PICTURE_SCALE),
  ];
  // The seam, at 0°, and on either side of it, then all round.
  const onCircle = [0, -3, -1, 1, 3, 45, 90, 135, 180, 225, 270, 315].map((degrees) => around(degrees, 200));
  // The compass's point, its arm and its pencil's grip, and the ruler's body.
  const underInstruments = [around(0, 0), around(0, 100), around(0, 240), around(180, 300)];
  const picture = await readPicture(page, {
    at: [...onCircle, ...underInstruments].map(inPicture),
    download: await download,
  });
  onCircle.forEach((_, index) => {
    expectPixel(picture.pixels[index], RED);
  });
  underInstruments.forEach((_, index) => {
    expectPixel(picture.pixels[onCircle.length + index], PAPER);
  });
  expect(requests).toEqual([]);
});

test('rules a line along the ruler, which one finger slides', async ({ page }) => {
  await page.locator('jl-card').filter({ hasText: 'Tableau blanc' }).click();
  await expect(page.locator('wb-whiteboard-app')).toHaveClass(/\bready\b/u);
  await tapInstrument(page, 'Règle');
  await expectPressed(page, { isPressed: true, name: 'Géométrie' });
  const board = await page.locator('wb-whiteboard-app').boundingBox();
  if (!board) {
    throw new Error('No board.');
  }
  const middle: [number, number] = [board.x + board.width / 2, board.y + board.height / 2];

  // A drag on its body slides it 20 pixels down, and draws nothing.
  await drawStroke(page, [middle, [middle[0] + 30, middle[1] + 20]]);
  await expect.poll(() => strokeCounts(page)).toEqual([0]);
  // Its top edge lies 50 pixels above its middle: a stroke started 10 pixels over it is ruled along it.
  const edge = middle[1] - 50 + 20;
  await drawStroke(page, [
    [middle[0] - 100, edge - 10],
    [middle[0] + 100, edge - 25],
  ]);

  await expect.poll(() => strokeCounts(page)).toEqual([1]);
  await tapInstrument(page, 'Règle');
  await expectPressed(page, { isPressed: false, name: 'Géométrie' });
});

test('selects a stroke with a loop, moves it, and removes another, kept across a reload, with no request', async ({
  page,
}) => {
  await page.locator('jl-card').filter({ hasText: 'Tableau blanc' }).click();
  await expect(page.locator('wb-whiteboard-app')).toHaveClass(/\bready\b/u);
  const dock = page.getByRole('toolbar', { name: 'Actions' });
  const board = await page.locator('wb-whiteboard-app wb-ink-surface').boundingBox();
  if (!board) {
    throw new Error('No board.');
  }
  const at = (x: number, y: number): [number, number] => [board.x + x, board.y + y];
  /** A loop round a box of the board, from its top left corner round to its bottom left one. */
  const loopRound = ({ bottom, left, right, top }: StrokeBox): Promise<void> =>
    drawStroke(page, [at(left, top), at(right, top), at(right, bottom), at(left, bottom), at(left, top + 10)]);
  await drawStroke(page, [at(150, 200), at(250, 210), at(350, 200)]);
  await drawStroke(page, [at(150, 400), at(250, 410), at(350, 400)]);
  await expect.poll(() => strokeCounts(page)).toEqual([2]);
  const [[first, second] = []] = await strokeBounds(page);
  const requests = recordRequests(page);

  await tapAction(page, 'Sélection');
  await expect(dock.getByRole('button', { exact: true, name: 'Plus : Sélection' })).toBeVisible();
  await loopRound({ bottom: 240, left: 120, right: 380, top: 170 });
  const bar = page.getByRole('toolbar', { name: 'Sélection' });
  await expect(bar.getByRole('button', { name: 'Dupliquer' })).toBeVisible();
  await drawStroke(page, [at(250, 210), at(350, 210), at(450, 210)]);

  await expect
    .poll(async () => (await strokeBounds(page))[0])
    .toEqual([{ ...first, left: (first?.left ?? 0) + 200, right: (first?.right ?? 0) + 200 }, second]);
  const moved = (await strokeBounds(page))[0];
  // Each change is written as it ends: the reload finds the board as it was left.
  await expect.poll(() => keptStrokeCounts(page)).toEqual([2]);
  expect(requests).toEqual([]);
  await page.reload();
  await expect(page.locator('wb-whiteboard-app')).toHaveClass(/\bready\b/u);
  await expect.poll(async () => (await strokeBounds(page))[0]).toEqual(moved);

  const removeRequests = recordRequests(page);
  await expect(dock.getByRole('button', { exact: true, name: 'Plus : Sélection' })).toBeVisible();
  await loopRound({ bottom: 440, left: 120, right: 380, top: 370 });
  await bar.getByRole('button', { name: 'Supprimer' }).click();

  await expect.poll(() => strokeCounts(page)).toEqual([1]);
  await expect(bar).toBeHidden();
  await expect.poll(() => keptStrokeCounts(page)).toEqual([1]);
  expect(removeRequests).toEqual([]);
  await page.reload();
  await expect(page.locator('wb-whiteboard-app')).toHaveClass(/\bready\b/u);
  await expect.poll(() => strokeCounts(page)).toEqual([1]);
});

for (const { height, name, stroke, width } of [
  {
    height: 1080,
    name: 'a line written beside the header',
    stroke: [
      [100, 135],
      [380, 145],
    ],
    width: 1920,
  },
  {
    height: 1080,
    name: 'a line written from the top of the board to the dock',
    stroke: [
      [900, 40],
      [960, 910],
    ],
    width: 1920,
  },
  {
    height: 700,
    name: 'a line down to the bar in a low window',
    stroke: [
      [380, 110],
      [420, 480],
    ],
    width: 800,
  },
] as const) {
  test(`keeps the selection's buttons within reach round ${name}`, async ({ page }) => {
    await page.setViewportSize({ height, width });
    await page.locator('jl-card').filter({ hasText: 'Tableau blanc' }).click();
    await expect(page.locator('wb-whiteboard-app')).toHaveClass(/\bready\b/u);
    await drawStroke(page, stroke);
    await expect.poll(() => strokeCounts(page)).toEqual([1]);
    await tapAction(page, 'Sélection');
    const bar = page.getByRole('toolbar', { name: 'Sélection' });

    // A tap on the line, half way along it. A click waits for its button to be the one a finger there would touch.
    const [[left, top], [right, bottom]] = stroke;
    const middle = [(left + right) / 2, (top + bottom) / 2] as const;
    await drawStroke(page, [middle, middle]);
    await bar.getByRole('button', { name: 'Dupliquer' }).click();
    await expect.poll(() => strokeCounts(page)).toEqual([2]);
    await bar.getByRole('button', { name: 'Supprimer' }).click();
    await expect.poll(() => strokeCounts(page)).toEqual([1]);
    await drawStroke(page, [middle, middle]);
    await bar.getByRole('button', { name: 'Supprimer' }).click();

    await expect.poll(() => strokeCounts(page)).toEqual([0]);
  });
}

test('gives the board a background, kept across a reload, a set square, and a cover', async ({ page }) => {
  await page.locator('jl-card').filter({ hasText: 'Tableau blanc' }).click();
  await expect(page.locator('wb-whiteboard-app')).toHaveClass(/\bready\b/u);

  // One tap opens the choices in the place of the actions, one chooses and closes them; a new board with only a
  // background is kept.
  await tapAction(page, 'Fond');
  await expect(actionsOf(page)).toBeHidden();
  const menu = page.locator('wb-dock .background-choices');
  await expect(menu.locator('.background-choice')).toHaveCount(7);
  await expect(menu.getByRole('button', { name: 'Points' })).toHaveAttribute('aria-pressed', 'true');
  await menu.getByRole('button', { name: 'Lignes 1P–2P' }).click();
  await expect(menu).toBeHidden();
  await expect.poll(() => keptBoardCount(page)).toBe(1);
  await page.reload();
  await expect(page.locator('wb-whiteboard-app')).toHaveClass(/\bready\b/u);
  await tapAction(page, 'Fond');
  await expect(menu.getByRole('button', { name: 'Lignes 1P–2P' })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');

  // The set square lies in the middle: a drag on it moves it and draws nothing; one beside its long edge draws.
  await tapInstrument(page, 'Équerre');
  await expectPressed(page, { isPressed: true, name: 'Géométrie' });
  const board = await page.locator('wb-whiteboard-app').boundingBox();
  if (!board) {
    throw new Error('No board.');
  }
  const middle: [number, number] = [board.x + board.width / 2, board.y + board.height / 2];
  await drawStroke(page, [middle, [middle[0] + 60, middle[1] + 20]]);
  await expect.poll(() => strokeCounts(page)).toEqual([0]);
  // Its long edge lies 140 pixels below its middle, moved 20 down: start a stroke 10 pixels under it.
  const edge = middle[1] + 140 + 20 + 10;
  await drawStroke(page, [
    [middle[0] - 50, edge],
    [middle[0] + 100, edge + 15],
  ]);
  await expect.poll(() => strokeCounts(page)).toEqual([1]);
  await tapInstrument(page, 'Équerre');
  await expectPressed(page, { isPressed: false, name: 'Géométrie' });

  // The cover hides the board under the header: a stroke on it draws nothing.
  await tapAction(page, 'Rideau');
  await expectPressed(page, { isPressed: true, name: 'Rideau' });
  await expect(page.getByText('Glissez vers le bas pour découvrir')).toBeVisible();
  await drawStroke(page, [
    [middle[0] - 200, middle[1] + 100],
    [middle[0] + 200, middle[1] + 150],
  ]);
  await expect.poll(() => strokeCounts(page)).toEqual([1]);
  await tapAction(page, 'Rideau');
  await expect(page.getByText('Glissez vers le bas pour découvrir')).toBeHidden();
});

for (const { height, width } of [
  { height: 1080, width: 1920 },
  { height: 800, width: 1440 },
  { height: 768, width: 1024 },
]) {
  test(`keeps the selection's buttons whole in the narrowest pane, ${width} pixels wide`, async ({ page }) => {
    await page.setViewportSize({ height, width });
    await page.locator('jl-card').filter({ hasText: 'Tableau blanc' }).click();
    await expect(page.locator('wb-whiteboard-app')).toHaveClass(/\bready\b/u);
    await splitAt(page, NARROWEST_PANE);

    await expectBarInNarrowPane(page, 'wb-whiteboard-app');
  });
}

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
  await chooseLanguage(page, 'Deutsch');
  await expect(page.getByRole('button', { name: 'Bildschirm freigeben' })).toBeVisible();

  await page.reload();

  await expect(page.locator('wb-pane')).toHaveCount(2);
  await expect(page.getByRole('button', { name: 'Bildschirm freigeben' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  const [left, right] = await Promise.all([0, 1].map((index) => page.locator('wb-pane').nth(index).boundingBox()));
  expect(left && right && left.width / (left.width + right.width)).toBeCloseTo(0.7, 1);
});

test('shares the screen beside the app in use, draws over it, freezes and saves it', async ({ page }) => {
  // Playwright's WebKit on Linux may have no screen capture at all, where Safari on the Mac has it: the real capture,
  // in Safari, is on the manual checklist.
  const missing = await screenCaptureMissing(page);
  test.skip(missing !== undefined, missing);
  await page.locator('jl-card').filter({ hasText: 'Tableau blanc' }).click();
  await tapAction(page, 'Partager l’écran');
  await page.getByRole('button', { name: 'Choisir une fenêtre' }).click();
  await expect(page.locator('wb-screen-app video')).toHaveJSProperty('videoWidth', 1600);

  await page.getByRole('button', { name: 'Dessiner' }).click();
  const layer = await page.locator('wb-ink-layer').boundingBox();
  if (!layer) {
    throw new Error('No ink layer.');
  }
  const middle: readonly [number, number] = [layer.x + layer.width / 2, layer.y + layer.height / 3];
  await drawStroke(page, [middle, [middle[0] + 120, middle[1] + 40]]);
  // Split, drawing over the screen: "Figer" in the place of "Déplacer".
  await expect(barButton(page, 'move')).toBeHidden();
  await expectDockOnScreen(page);
  await page.getByRole('button', { name: 'Figer' }).click();
  await expect(page.getByRole('button', { name: 'Reprendre' })).toBeVisible();
  const download = page.waitForEvent('download');
  await tapAction(page, 'Enregistrer');

  // The app names it with spaces; WebKit on Linux turns them into underscores as it downloads.
  expect((await download).suggestedFilename()).toMatch(/^Whiteboard\+[ _]\d{4}-\d{2}-\d{2}[ _]\d{2}\.\d{2}\.png$/);
});

/** The shared window beside the whiteboard, ready to draw over. */
const drawOverSharedWindow = async (page: Page): Promise<void> => {
  await page.locator('jl-card').filter({ hasText: 'Tableau blanc' }).click();
  await expect(page.locator('wb-whiteboard-app')).toHaveClass(/\bready\b/u);
  await tapAction(page, 'Partager l’écran');
  await page.getByRole('button', { name: 'Choisir une fenêtre' }).click();
  await expect(page.locator('wb-screen-app video')).toHaveJSProperty('videoWidth', 1600);
  await page.getByRole('button', { name: 'Dessiner' }).click();
};

test("keeps the selection's buttons clear of the bar and its label, over a shared window", async ({ page }) => {
  const missing = await screenCaptureMissing(page);
  test.skip(missing !== undefined, missing);
  await page.setViewportSize({ height: 768, width: 1024 });
  await drawOverSharedWindow(page);

  await expectBarWithinReach(page, {
    app: 'wb-screen-app',
    stroke: [
      [200, 40],
      [220, 430],
    ],
  });
});

test("keeps the selection's buttons whole over a shared window in the narrowest pane, 1024 pixels wide", async ({
  page,
}) => {
  const missing = await screenCaptureMissing(page);
  test.skip(missing !== undefined, missing);
  await page.setViewportSize({ height: 768, width: 1024 });
  await drawOverSharedWindow(page);
  await dragDivider(page, NARROWEST_PANE);

  await expectBarInNarrowPane(page, 'wb-screen-app');
});

test('shares another window without stopping, then stops from the bar once the drawing may go', async ({ page }) => {
  // Playwright's WebKit on Linux may have no screen capture at all, where Safari on the Mac has it: the real capture,
  // in Safari, is on the manual checklist.
  const missing = await screenCaptureMissing(page);
  test.skip(missing !== undefined, missing);
  await page.locator('jl-card').filter({ hasText: 'Tableau blanc' }).click();
  await tapAction(page, 'Partager l’écran');
  await page.getByRole('button', { name: 'Choisir une fenêtre' }).click();
  const bar = page.locator('wb-screen-app .bar');
  await expect(bar.getByText('En direct')).toBeVisible();
  // Sharing: the dock offers to share no more, the window's bar stops it.
  await expect(page.locator('wb-dock').getByRole('button', { name: 'Partager l’écran' })).toHaveCount(0);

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
  await expect(page.getByText(SHARE_STOPPED_TEXT)).toBeVisible();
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
  await chooseLanguage(page, 'Deutsch');
  await expect(page.getByText('Tippen Sie auf eine Anwendung, um sie in diesem Bereich zu öffnen.')).toBeVisible();
  // The bar and its icons come from the same place: a colour chosen, a stroke drawn.
  await page.locator('jl-card').filter({ hasText: 'Wandtafel' }).click();
  await expect(page.locator('wb-whiteboard-app')).toHaveClass(/\bready\b/u);
  await expect(barButton(page, 'move').locator('jl-icon svg')).toBeVisible();
  await chooseInStrip(page, 'Rot');
  await drawStroke(page, [
    [300, 300],
    [500, 260],
  ]);
  await expect.poll(() => strokeColors(page)).toEqual([['#dc2626']]);
});
