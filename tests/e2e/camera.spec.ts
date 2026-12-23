import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

import {
  actionsOf,
  barButton,
  cameraMissing,
  chooseInStrip,
  DOCUMENT_CAMERA,
  drawStroke,
  expectBarInNarrowPane,
  expectBarWithinReach,
  fakeCameras,
  MAC_CAMERA,
  NARROWEST_PANE,
  setCameraGround,
  splitAt,
  strokeCounts,
  tapAction,
} from './support';

import type { Download, Locator, Page } from '@playwright/test';
import type { Picture, PngReading, Rgb, SheetWait, Spot } from '../types/camera.spec.types';

/** The ground of the next sheet put under the document camera: a dark green, far from the first one's cream. */
const NEXT_GROUND = '#166534';

/** The ink's red, as the dock names it. */
const RED = 'Rouge';

const MIDDLE: Spot = [0.5, 0.5];

/** The bottom right corner, where the sheet's ground shows: the word is at the top left. */
const CORNER: Spot = [0.97, 0.95];

/** A colour of the page as red, green and blue, from its `#rrggbb`. */
const rgbOf = (hex: string): Rgb => {
  const channel = (start: number): number => Number.parseInt(hex.slice(start, start + 2), 16);
  return [channel(1), channel(3), channel(5)];
};

/** Whether two colours are the same, give or take what video compression changes. */
const isNear = (actual: Rgb | undefined, expected: Rgb): boolean =>
  actual?.every((value, index) => Math.abs(value - (expected[index] ?? 0)) < 40) === true;

const isRed = (color: Rgb | undefined): boolean =>
  color !== undefined && color[0] > 170 && color[1] < 100 && color[2] < 100;

/** A PNG's size, and its colours at the spots asked for, read by the browser. */
const readPng = async (page: Page, { download, spots }: PngReading): Promise<Picture> => {
  const bytes = await readFile(await download.path());
  return page.evaluate(
    async ({ base64, at }): Promise<Picture> => {
      const image = new Image();
      image.src = `data:image/png;base64,${base64}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext('2d');
      context?.drawImage(image, 0, 0);
      const colors = at.map(([x, y]) => {
        const data = context?.getImageData(Math.floor(x * canvas.width), Math.floor(y * canvas.height), 1, 1).data;
        return [data?.[0] ?? 0, data?.[1] ?? 0, data?.[2] ?? 0] as const;
      });
      return { colors, height: canvas.height, width: canvas.width };
    },
    { at: spots, base64: bytes.toString('base64') },
  );
};

/** The live picture's colour at a spot, as the video shows it now. */
const videoColor = (page: Page, [x, y]: Spot): Promise<Rgb> =>
  page.locator('wb-camera-app video').evaluate(
    (video: HTMLVideoElement, spot) => {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext('2d');
      context?.drawImage(video, 0, 0);
      const data = context?.getImageData(
        Math.floor(spot.x * canvas.width),
        Math.floor(spot.y * canvas.height),
        1,
        1,
      ).data;
      return [data?.[0] ?? 0, data?.[1] ?? 0, data?.[2] ?? 0] as const;
    },
    { x, y },
  );

/**
 * Loaded with the other tests, Playwright's WebKit on Linux may stop taking the stand-in's new frames for good, where
 * Safari takes a real camera's: there, the sheet changed under the camera is on the manual checklist.
 */
const followsSheets = (browserName: string): boolean => browserName === 'chromium';

/** Waits until the camera's video shows the sheet now under it, where the browser follows the stand-in's sheets. */
const waitForSheet = async (page: Page, { browserName, ground }: SheetWait): Promise<void> => {
  if (!followsSheets(browserName)) {
    return;
  }
  await expect.poll(async () => isNear(await videoColor(page, CORNER), rgbOf(ground))).toBe(true);
};

const save = async (page: Page): Promise<Download> => {
  const download = page.waitForEvent('download');
  await tapAction(page, 'Enregistrer');
  return download;
};

/** A red stroke across the middle of the picture, which is centred in the video's box. */
const drawRedAcross = async (page: Page): Promise<void> => {
  await chooseInStrip(page, RED);
  const box = await page.locator('wb-camera-app video').boundingBox();
  if (!box) {
    throw new Error('No video.');
  }
  const middle = box.y + box.height / 2;
  await drawStroke(page, [
    [box.x + box.width * 0.3, middle],
    [box.x + box.width * 0.7, middle],
  ]);
  await expect.poll(() => strokeCounts(page)).toContain(1);
};

const openCamera = async (page: Page): Promise<void> => {
  await page.locator('jl-card').filter({ hasText: 'Visualiseur' }).click();
  await expect(page.getByText('Caméra éteinte')).toBeVisible();
};

const turnOn = async (page: Page, camera = DOCUMENT_CAMERA): Promise<void> => {
  await page.getByRole('button', { name: 'Allumer la caméra' }).click();
  await expect(page.locator('wb-camera-app video')).toHaveJSProperty('videoWidth', camera.width);
};

/** The name the pane's header gives the camera shown. */
const subjectOf = (page: Page): Locator => page.locator('wb-pane').first().locator('.subject');

/** The app's name as the board downloads it: WebKit on Linux turns its spaces into underscores. */
const FILE_NAME = /^Whiteboard\+[ _]\d{4}-\d{2}-\d{2}[ _]\d{2}\.\d{2}\.png$/u;

test.beforeEach(async ({ page }) => {
  await fakeCameras(page, [DOCUMENT_CAMERA, MAC_CAMERA]);
  await page.goto('/');
  // Playwright's WebKit may have no canvas.captureStream, where Safari on the Mac has it: the real cameras, in Chrome
  // and Safari, are on the manual checklist.
  const missing = await cameraMissing(page);
  test.skip(missing !== undefined, missing);
});

test('shows the sheet under the camera, goes to the other camera, writes, freezes and saves, all on the Mac', async ({
  browserName,
  page,
}) => {
  // The whole lesson in one test: WebKit draws the stand-in cameras slowly when the other tests run beside it.
  test.slow();
  await openCamera(page);
  const requests: string[] = [];
  page.on('request', (request) => {
    requests.push(request.url());
  });

  await turnOn(page);

  const video = page.locator('wb-camera-app video');
  await expect(subjectOf(page)).toHaveText('IPEVO V4K');
  expect(await video.evaluate((element) => getComputedStyle(element).transform)).toBe('none');
  const dock = page.getByRole('toolbar', { name: 'Actions' });
  await expect(dock.getByRole('button', { name: 'Figer' })).toBeVisible();
  await expect(barButton(page, 'move')).toBeHidden();
  await barButton(page, 'more').click();
  await expect(actionsOf(page).locator('.board-group').getByRole('button')).toHaveText([
    'Sélection',
    'Enregistrer',
    'Tout effacer',
  ]);
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Autre caméra' }).click();
  await expect(subjectOf(page)).toHaveText('FaceTime HD Camera');
  await expect(video).toHaveJSProperty('videoWidth', MAC_CAMERA.width);
  await page.getByRole('button', { name: 'Autre caméra' }).click();
  await expect(subjectOf(page)).toHaveText('IPEVO V4K');
  await expect(video).toHaveJSProperty('videoWidth', DOCUMENT_CAMERA.width);

  await drawRedAcross(page);
  // The pane narrower, then the divider moved: the stroke stays on the picture's middle.
  await tapAction(page, 'Diviser');
  await expect(page.locator('wb-dock .context-label .name')).toHaveText('Visualiseur');
  const divider = page.getByRole('separator');
  await divider.focus();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(subjectOf(page)).toHaveText('IPEVO V4K');

  await dock.getByRole('button', { name: 'Figer' }).click();
  await setCameraGround(page, { deviceId: DOCUMENT_CAMERA.deviceId, ground: NEXT_GROUND });
  await waitForSheet(page, { browserName, ground: NEXT_GROUND });
  const frozen = await save(page);

  expect(frozen.suggestedFilename()).toMatch(FILE_NAME);
  const picture = await readPng(page, { download: frozen, spots: [MIDDLE, CORNER] });
  expect([picture.width, picture.height]).toEqual([DOCUMENT_CAMERA.width, DOCUMENT_CAMERA.height]);
  expect(isRed(picture.colors[0])).toBe(true);
  expect(isNear(picture.colors[1], rgbOf(DOCUMENT_CAMERA.ground))).toBe(true);

  await dock.getByRole('button', { name: 'Reprendre' }).click();
  await expect(dock.getByRole('button', { name: 'Figer' })).toBeVisible();
  await waitForSheet(page, { browserName, ground: NEXT_GROUND });
  const live = await readPng(page, { download: await save(page), spots: [MIDDLE, CORNER] });

  expect(isRed(live.colors[0])).toBe(true);
  expect(isNear(live.colors[1], rgbOf(NEXT_GROUND)) || !followsSheets(browserName)).toBe(true);
  // Nothing left the page from the tap on "Allumer la caméra" to the saved pictures.
  expect(requests.filter((url) => url.startsWith('http'))).toEqual([]);

  await page.reload();

  await expect(page.getByRole('button', { name: 'Allumer la caméra' })).toBeVisible();
  await expect(page.locator('wb-camera-app video')).toBeHidden();
  expect((await strokeCounts(page)).every((count) => count === 0)).toBe(true);
});

test('turns the camera on, draws and saves with no network once opened online', async ({ context, page }) => {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await openCamera(page);
  await turnOn(page);
  await drawRedAcross(page);
  const download = await save(page);

  const picture = await readPng(page, { download, spots: [MIDDLE] });
  expect([picture.width, picture.height]).toEqual([DOCUMENT_CAMERA.width, DOCUMENT_CAMERA.height]);
  expect(isRed(picture.colors[0])).toBe(true);
});

test("keeps the selection's buttons clear of the header on two rows, in a narrow pane", async ({ page }) => {
  // WebKit draws the stand-in cameras slowly when the other tests run beside it.
  test.slow();
  await page.setViewportSize({ height: 800, width: 1440 });
  await openCamera(page);
  await turnOn(page);
  await splitAt(page, NARROWEST_PANE);

  await expectBarWithinReach(page, {
    app: 'wb-camera-app',
    stroke: [
      [70, 150],
      [110, 150],
    ],
  });
});

test("keeps the selection's buttons clear of the bar in a low window", async ({ page }) => {
  // WebKit draws the stand-in cameras slowly when the other tests run beside it.
  test.slow();
  await page.setViewportSize({ height: 768, width: 1024 });
  await openCamera(page);
  await turnOn(page);

  await expectBarWithinReach(page, {
    app: 'wb-camera-app',
    stroke: [
      [480, 40],
      [500, 420],
    ],
  });
});

test("keeps the selection's buttons whole in the narrowest pane, 1024 pixels wide", async ({ page }) => {
  // WebKit draws the stand-in cameras slowly when the other tests run beside it.
  test.slow();
  await page.setViewportSize({ height: 768, width: 1024 });
  await openCamera(page);
  await turnOn(page);
  await splitAt(page, NARROWEST_PANE);

  await expectBarInNarrowPane(page, 'wb-camera-app');
});
