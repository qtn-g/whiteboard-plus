import { expect } from '@playwright/test';

import type { Page } from '@playwright/test';
import type { BarCheck, Place, ReadStroke, ScreenBox, StandInCamera, StrokeBox } from '../types/support.types';

/** The name the stand-in's `getDisplayMedia` carries, so a test can tell it from the browser's own. */
const STAND_IN_NAME = 'standInGetDisplayMedia';

/**
 * A stand-in for the Mac's screen: headless browsers cannot capture a real window, so `getDisplayMedia` gives a
 * canvas drawn as a slide. It replaces the method on `MediaDevices.prototype`, where every browser declares it, rather
 * than on `navigator.mediaDevices`: WebKit kept its own there, which waits for a picker a headless browser never
 * shows. The real capture is on the manual checklist.
 */
export const fakeScreenCapture = async (page: Page): Promise<void> => {
  await page.addInitScript((name) => {
    if (typeof MediaDevices === 'undefined') {
      return;
    }
    const standIn = async (): Promise<MediaStream> => {
      const canvas = document.createElement('canvas');
      canvas.width = 1600;
      canvas.height = 900;
      const draw = (): void => {
        const context = canvas.getContext('2d');
        if (!context) {
          return;
        }
        context.fillStyle = '#e0f2fe';
        context.fillRect(0, 0, 1600, 900);
        context.fillStyle = '#0c4a6e';
        context.font = 'bold 110px sans-serif';
        context.fillText('Les fractions', 380, 300);
      };
      draw();
      setInterval(draw, 100);
      return canvas.captureStream(10);
    };
    Object.defineProperty(standIn, 'name', { value: name });
    Object.defineProperty(MediaDevices.prototype, 'getDisplayMedia', {
      configurable: true,
      value: standIn,
      writable: true,
    });
  }, STAND_IN_NAME);
};

/** Why the stand-in cannot share a screen in this browser; undefined when it can. */
export const screenCaptureMissing = (page: Page): Promise<string | undefined> =>
  page.evaluate((name) => {
    if (navigator.mediaDevices?.getDisplayMedia?.name !== name) {
      return 'the stand-in for getDisplayMedia is not in place in this browser';
    }
    return typeof HTMLCanvasElement.prototype.captureStream === 'function'
      ? undefined
      : 'this browser has no canvas.captureStream for the stand-in';
  }, STAND_IN_NAME);

/** The document camera over USB, as Chrome labels it with its USB ids. */
export const DOCUMENT_CAMERA: StandInCamera = {
  deviceId: 'ipevo-v4k',
  ground: '#fef3c7',
  height: 720,
  label: 'IPEVO V4K (1778:d002)',
  width: 1280,
  word: 'Fiche 1',
};

/** The Mac's own camera. */
export const MAC_CAMERA: StandInCamera = {
  deviceId: 'facetime-hd',
  ground: '#e0f2fe',
  height: 480,
  label: 'FaceTime HD Camera',
  width: 640,
  word: 'Fiche 2',
};

/** The names the stand-in cameras carry in the page: their `getUserMedia`, and what changes a camera's ground. */
const CAMERA_STAND_IN = { ground: 'standInCameraGround', name: 'standInGetUserMedia' } as const;

/**
 * A stand-in for the Mac's cameras: headless browsers have none, so `getUserMedia` gives a canvas of the camera asked
 * for (or the first), drawn as a sheet with its word, and `enumerateDevices` lists them. Both replace the methods on
 * `MediaDevices.prototype`, as for the screen. `setCameraGround` changes a camera's ground, as a new sheet would.
 */
export const fakeCameras = async (page: Page, cameras: readonly StandInCamera[]): Promise<void> => {
  await page.addInitScript(
    ({ names, standIns }) => {
      if (typeof MediaDevices === 'undefined' || typeof HTMLCanvasElement.prototype.captureStream !== 'function') {
        return;
      }
      const grounds = new Map(standIns.map((camera) => [camera.deviceId, camera.ground]));
      /** A canvas of its own for each picture asked for, drawn as the camera's sheet until its track stops. */
      const capture = (camera: (typeof standIns)[number]): MediaStream => {
        const canvas = document.createElement('canvas');
        canvas.width = camera.width;
        canvas.height = camera.height;
        const draw = (): void => {
          const context = canvas.getContext('2d');
          if (!context) {
            return;
          }
          context.fillStyle = grounds.get(camera.deviceId) ?? camera.ground;
          context.fillRect(0, 0, camera.width, camera.height);
          context.fillStyle = '#1e293b';
          context.font = `bold ${Math.round(camera.height / 8)}px sans-serif`;
          context.fillText(camera.word, camera.width / 10, camera.height / 4);
        };
        draw();
        const drawing = setInterval(draw, 50);
        const stream = canvas.captureStream(20);
        stream.getTracks().forEach((track) => {
          const settings = track.getSettings.bind(track);
          const stop = track.stop.bind(track);
          Object.defineProperty(track, 'label', { value: camera.label });
          Object.defineProperty(track, 'getSettings', { value: () => ({ ...settings(), deviceId: camera.deviceId }) });
          Object.defineProperty(track, 'stop', {
            value: () => {
              clearInterval(drawing);
              stop();
            },
          });
        });
        return stream;
      };
      const asked = (constraints: MediaStreamConstraints | undefined): { id?: string; isExact: boolean } => {
        const video = constraints?.video;
        const deviceId = typeof video === 'object' ? video.deviceId : undefined;
        if (typeof deviceId === 'object' && !Array.isArray(deviceId)) {
          const exact = typeof deviceId.exact === 'string' ? deviceId.exact : undefined;
          const ideal = typeof deviceId.ideal === 'string' ? deviceId.ideal : undefined;
          return { id: exact ?? ideal, isExact: exact !== undefined };
        }
        return { isExact: false };
      };
      const getUserMedia = async (constraints?: MediaStreamConstraints): Promise<MediaStream> => {
        const { id, isExact } = asked(constraints);
        const camera = standIns.find((each) => each.deviceId === id) ?? (isExact ? undefined : standIns[0]);
        if (!camera) {
          throw new DOMException('No such camera', 'OverconstrainedError');
        }
        return capture(camera);
      };
      Object.defineProperty(getUserMedia, 'name', { value: names.name });
      const enumerateDevices = (): Promise<MediaDeviceInfo[]> =>
        Promise.resolve(
          standIns.map(
            (camera): MediaDeviceInfo => ({
              deviceId: camera.deviceId,
              groupId: camera.deviceId,
              kind: 'videoinput',
              label: camera.label,
              toJSON: () => camera,
            }),
          ),
        );
      (
        [
          ['getUserMedia', getUserMedia],
          ['enumerateDevices', enumerateDevices],
        ] as const
      ).forEach(([name, value]) => {
        Object.defineProperty(MediaDevices.prototype, name, { configurable: true, value, writable: true });
      });
      Object.defineProperty(window, names.ground, {
        value: (deviceId: string, ground: string) => grounds.set(deviceId, ground),
      });
    },
    { names: CAMERA_STAND_IN, standIns: cameras },
  );
};

/** Why the stand-in cameras cannot show in this browser; undefined when they can. */
export const cameraMissing = (page: Page): Promise<string | undefined> =>
  page.evaluate((name) => {
    if (navigator.mediaDevices?.getUserMedia?.name !== name) {
      return 'the stand-in cameras are not in place in this browser: it has no canvas.captureStream';
    }
    return undefined;
  }, CAMERA_STAND_IN.name);

/** Puts another sheet under a stand-in camera: its ground turns to this colour. */
export const setCameraGround = (
  page: Page,
  { deviceId, ground }: { deviceId: string; ground: string },
): Promise<void> =>
  page.evaluate(
    ({ name, change }) => {
      const set: unknown = Reflect.get(window, name);
      if (typeof set !== 'function') {
        return;
      }
      set(change.deviceId, change.ground);
    },
    { change: { deviceId, ground }, name: CAMERA_STAND_IN.ground },
  );

/** Draws a stroke with the board's one pointer, as macOS reports a touch. */
export const drawStroke = async (page: Page, points: readonly (readonly [number, number])[]): Promise<void> => {
  const [first, ...rest] = points;
  if (!first) {
    return;
  }
  await page.mouse.move(first[0], first[1]);
  await page.mouse.down();
  for (const [x, y] of rest) {
    await page.mouse.move(x, y, { steps: 5 });
  }
  await page.mouse.up();
};

/** The smallest share of the board's width a pane takes: the divider pulled farther closes it. */
export const NARROWEST_PANE = 0.15;

/** Drags the divider between two panes to a share of the board's width. */
export const dragDivider = async (page: Page, share: number): Promise<void> => {
  const divider = await page.getByRole('separator').boundingBox();
  if (!divider) {
    throw new Error('No divider.');
  }
  const y = divider.y + divider.height / 2;
  await drawStroke(page, [
    [divider.x + divider.width / 2, y],
    [(page.viewportSize()?.width ?? 0) * share, y],
  ]);
};

/** Splits the board in two and drags the divider to a share of its width. */
export const splitAt = async (page: Page, share: number): Promise<void> => {
  await page.getByRole('button', { name: 'Diviser' }).click();
  await dragDivider(page, share);
};

/** The number of strokes on all the ink of the page. */
const totalStrokes = async (page: Page): Promise<number> =>
  (await strokeCounts(page)).reduce((total, count) => total + count, 0);

/** A place on the screen, from its place on an app's ink. */
const onScreen = (ink: ScreenBox, [x, y]: Place): Place => [ink.x + x, ink.y + y];

/**
 * Draws a line on an app's ink, placed from its top left corner, selects it with a tap half way along it, and checks
 * the selection's bar: whole on the ink, under the pane's header, over the dock, and its two buttons taking the finger:
 * a copy more, then the copy gone.
 */
export const expectBarWithinReach = async (page: Page, { app, stroke }: BarCheck): Promise<void> => {
  const pane = page.locator('wb-pane').filter({ has: page.locator(app) });
  const ink = await pane.locator('wb-ink-surface').boundingBox();
  if (!ink) {
    throw new Error('No ink in the pane.');
  }
  const [from, to] = stroke;
  const middle = onScreen(ink, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]);
  await drawStroke(page, [onScreen(ink, from), onScreen(ink, to)]);
  await expect.poll(() => totalStrokes(page)).toBe(1);
  const dock = page.getByRole('toolbar', { name: 'Actions' });
  await dock.getByRole('button', { exact: true, name: 'Sélection' }).click();
  await drawStroke(page, [middle, middle]);
  const bar = page.getByRole('toolbar', { name: 'Sélection' });
  await expect(bar).toBeVisible();
  const box = await bar.boundingBox();
  const header = await pane.locator('.header').boundingBox();
  const dockBox = await page.locator('wb-dock .dock').boundingBox();
  if (!(box && dockBox)) {
    throw new Error('No bar, or no dock.');
  }

  expect(box.x).toBeGreaterThanOrEqual(ink.x);
  expect(box.x + box.width).toBeLessThanOrEqual(ink.x + ink.width);
  // The shared window has a bar of its own, over its ink, in place of the pane's header.
  expect(box.y).toBeGreaterThanOrEqual(Math.max(ink.y, header ? header.y + header.height : 0));
  expect(box.y + box.height).toBeLessThanOrEqual(Math.min(ink.y + ink.height, dockBox.y));
  await bar.getByRole('button', { name: 'Dupliquer' }).click();
  await expect.poll(() => totalStrokes(page)).toBe(2);
  await bar.getByRole('button', { name: 'Supprimer' }).click();
  await expect.poll(() => totalStrokes(page)).toBe(1);
};

/** The selection's bar within reach round a short line in the middle of an app's ink, in a narrow pane. */
export const expectBarInNarrowPane = async (page: Page, app: string): Promise<void> => {
  const ink = await page.locator(app).locator('wb-ink-surface').boundingBox();
  if (!ink) {
    throw new Error('No ink in the pane.');
  }
  const [x, y] = [ink.width / 2, ink.height / 2];
  await expectBarWithinReach(page, {
    app,
    stroke: [
      [x - 20, y],
      [x + 20, y],
    ],
  });
};

/**
 * The strokes of every ink surface of the page, shadow roots included: each one's colour and points; undefined for a
 * surface that gives none.
 */
const readStrokes = (page: Page): Promise<(ReadStroke[] | undefined)[]> =>
  page.evaluate(() => {
    const surfaces: Element[] = [];
    const walk = (root: Document | ShadowRoot): void => {
      root.querySelectorAll('*').forEach((element) => {
        if (element.tagName === 'WB-INK-SURFACE') {
          surfaces.push(element);
        }
        if (element.shadowRoot) {
          walk(element.shadowRoot);
        }
      });
    };
    walk(document);
    return surfaces.map((surface) => {
      const strokes: unknown =
        'strokes' in surface && typeof surface.strokes === 'function' ? surface.strokes() : undefined;
      return Array.isArray(strokes)
        ? strokes.map((stroke: { color: string; points: [number, number][] }) => ({
            color: stroke.color,
            points: stroke.points,
          }))
        : undefined;
    });
  });

/** The number of strokes on every ink surface of the page: -1 for a surface that gives none. */
export const strokeCounts = async (page: Page): Promise<number[]> =>
  (await readStrokes(page)).map((strokes) => strokes?.length ?? -1);

/** The box round each stroke's points on every ink surface of the page, in the ink's own units. */
export const strokeBounds = async (page: Page): Promise<StrokeBox[][]> =>
  (await readStrokes(page)).map((strokes = []) =>
    strokes.map(({ points }) => ({
      bottom: Math.max(...points.map(([, y]) => y)),
      left: Math.min(...points.map(([x]) => x)),
      right: Math.max(...points.map(([x]) => x)),
      top: Math.min(...points.map(([, y]) => y)),
    })),
  );

/** The colour of each stroke on every ink surface of the page, as a CSS colour. */
export const strokeColors = async (page: Page): Promise<string[][]> =>
  (await readStrokes(page)).map((strokes = []) => strokes.map(({ color }) => color));

/** The number of boards the browser keeps, read from the app's database. */
export const keptBoardCount = (page: Page): Promise<number> =>
  page.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const opening = indexedDB.open('whiteboard-plus');
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const database = opening.result;
          const counting = database.transaction('boards').objectStore('boards').count();
          counting.onsuccess = () => {
            resolve(counting.result);
            database.close();
          };
          counting.onerror = () => reject(counting.error);
        };
      }),
  );

/** What the app's database keeps under a settings key, read straight from IndexedDB. */
const keptSetting = (page: Page, key: string): Promise<unknown> =>
  page.evaluate(
    (settingKey) =>
      new Promise<unknown>((resolve, reject) => {
        const opening = indexedDB.open('whiteboard-plus');
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const database = opening.result;
          const reading = database.transaction('settings').objectStore('settings').get(settingKey);
          reading.onsuccess = () => {
            const record: unknown = reading.result;
            resolve(typeof record === 'object' && record !== null && 'value' in record ? record.value : undefined);
            database.close();
          };
          reading.onerror = () => reject(reading.error);
        };
      }),
    key,
  );

/** The eraser's way the app keeps with the ink's settings, once written. */
export const keptEraser = async (page: Page): Promise<unknown> => {
  const ink = await keptSetting(page, 'ink');
  return typeof ink === 'object' && ink !== null && 'eraser' in ink ? ink.eraser : undefined;
};

/** The number of strokes of each board the browser keeps, read from the app's database. */
export const keptStrokeCounts = (page: Page): Promise<number[]> =>
  page.evaluate(
    () =>
      new Promise<number[]>((resolve, reject) => {
        const opening = indexedDB.open('whiteboard-plus');
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const database = opening.result;
          const reading = database.transaction('boards').objectStore('boards').getAll();
          reading.onsuccess = () => {
            const boards: unknown[] = reading.result;
            resolve(
              boards.map((board) =>
                typeof board === 'object' && board !== null && 'strokes' in board && Array.isArray(board.strokes)
                  ? board.strokes.length
                  : -1,
              ),
            );
            database.close();
          };
          reading.onerror = () => reject(reading.error);
        };
      }),
  );

/**
 * This computer as the texts name it in each browser the tests run: Playwright's Chrome says it runs on Windows, its
 * Safari on the Mac, and either may run on Linux elsewhere.
 */
const DEVICE = '(?:ce Mac|ce PC|cet ordinateur)';

/** The pane's header once its drawing is kept, whatever the system says the computer is. */
export const SAVED_TEXT = new RegExp(`^Enregistré sur ${DEVICE}$`, 'u');

/** The toast once the shared window is closed. */
export const SHARE_STOPPED_TEXT = new RegExp(`^La fenêtre de ${DEVICE} n’est plus capturée\\.$`, 'u');

/** The apps' backup band on a computer that keeps nothing. */
export const KEEPS_NOTHING_TEXT = new RegExp(`^Aucun tableau ni fiche sur ${DEVICE} pour l’instant\\.$`, 'u');

/** The apps' backup band, once it keeps two boards and one worksheet. */
export const KEEPS_TWO_BOARDS_AND_A_WORKSHEET_TEXT = new RegExp(`^Sur ${DEVICE} : 2 tableaux et 1 fiche\\. `, 'u');

/** The service worker controls the page: what it precached answers with no network. */
export const controlBySw = async (page: Page): Promise<void> => {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
};
