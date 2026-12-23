import { expect, test } from '@playwright/test';

import {
  actionsOf,
  barButton,
  boxOf,
  drawStroke,
  expectMessage,
  holdOfflineMessage,
  openOverlay,
  releaseOfflineMessage,
  strokeCounts,
} from './support';

import type { Page } from '@playwright/test';

// A message that arrives while something is open above the bar stays under it, and takes none of its taps.

const openBoard = async (page: Page): Promise<void> => {
  await page.locator('jl-card').filter({ hasText: 'Tableau blanc' }).click();
  await expect(page.locator('wb-whiteboard-app')).toHaveClass(/\bready\b/u);
};

/** The choices and actions of what is open that something else covers in their middle, by name; a greyed one takes no tap. */
const coveredIn = (page: Page): Promise<string[]> =>
  openOverlay(page).evaluate((overlay) => {
    const root = overlay.getRootNode();
    return [...overlay.querySelectorAll('button')]
      .filter((button) => button.checkVisibility() && !button.disabled)
      .filter((button) => {
        const { height, left, top, width } = button.getBoundingClientRect();
        const [x, y] = [left + width / 2, top + height / 2];
        return !(root instanceof ShadowRoot && button.contains(root.elementFromPoint(x, y)));
      })
      .map((button) => button.querySelector('.name')?.textContent ?? '');
  });

/** The message comes, over whatever shows then, and finds all of it still free. */
const receiveMessage = async (page: Page): Promise<void> => {
  await releaseOfflineMessage(page);
  await expectMessage(page);
  expect(await coveredIn(page)).toEqual([]);
};

test.beforeEach(async ({ page }) => {
  await holdOfflineMessage(page);
  await page.goto('/');
});

for (const { height, width } of [
  { height: 1080, width: 1920 },
  { height: 800, width: 1440 },
  { height: 768, width: 1024 },
  { height: 1024, width: 768 },
]) {
  test(`does the action tapped in "Plus" when a message has just arrived, ${width} pixels wide`, async ({ page }) => {
    await page.setViewportSize({ height, width });
    await openBoard(page);
    await barButton(page, 'more').click();
    await receiveMessage(page);

    await actionsOf(page).getByRole('button', { exact: true, name: 'Diviser' }).click();
    await expect(actionsOf(page)).toBeHidden();
    await expect(page.locator('wb-pane')).toHaveCount(2);
  });

  test(`takes the choice tapped in a strip when a message has just arrived, ${width} pixels wide`, async ({ page }) => {
    await page.setViewportSize({ height, width });
    await openBoard(page);
    await barButton(page, 'pen').click();
    await receiveMessage(page);

    await openOverlay(page).getByRole('button', { exact: true, name: 'Épais' }).click();
    await expect(openOverlay(page)).toHaveCount(0);
    await barButton(page, 'pen').click();
    await expect(openOverlay(page).getByRole('button', { exact: true, name: 'Épais' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
}

test('goes home from "Plus" with one tap when a message has just arrived', async ({ page }) => {
  await openBoard(page);
  await barButton(page, 'more').click();
  await receiveMessage(page);

  await actionsOf(page).getByRole('button', { exact: true, name: 'Accueil' }).click();
  await expect(page.locator('wb-launcher-app')).toBeVisible();
});

test('keeps the focus where it was in "Plus", which does not rise again, when a message arrives', async ({ page }) => {
  await openBoard(page);
  await barButton(page, 'more').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowRight');
  const background = actionsOf(page).getByRole('button', { exact: true, name: 'Fond' });
  await expect(background).toBeFocused();
  await openOverlay(page).evaluate((overlay) => Promise.all(overlay.getAnimations().map(({ finished }) => finished)));
  const { y } = await boxOf(openOverlay(page));
  await openOverlay(page).evaluate((overlay) => {
    overlay.addEventListener('animationstart', () => overlay.setAttribute('data-rose', ''));
  });

  await receiveMessage(page);

  await expect(background).toBeFocused();
  expect((await boxOf(openOverlay(page))).y).toBe(y);
  await expect(openOverlay(page)).not.toHaveAttribute('data-rose');
});

test('keeps the zoom of "Déplacer" over a message that arrives, in a narrow window', async ({ page }) => {
  await page.setViewportSize({ height: 1024, width: 768 });
  await openBoard(page);
  await barButton(page, 'move').click();
  await releaseOfflineMessage(page);
  await expectMessage(page);

  await page.getByRole('button', { name: 'Zoom avant' }).click();
  await expect(page.locator('wb-dock .zoom-level')).not.toHaveText(/^100/u);
});

test('leaves no dot, and the message whole, when the press beside what is open lands on it', async ({ page }) => {
  await openBoard(page);
  await barButton(page, 'pen').click();
  await receiveMessage(page);

  const message = await boxOf(page.locator('jl-toast').first());
  await drawStroke(page, [[message.x + message.width / 2, message.y + 4]]);
  await expect(openOverlay(page)).toHaveCount(0);
  await expect(page.locator('jl-toast')).toBeVisible();
  expect(await strokeCounts(page)).toEqual([0]);
});
