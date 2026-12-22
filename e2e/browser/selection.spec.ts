import { expect, test, type Page } from '@playwright/test';
import { strings as parentStrings } from '../../src/app/parent-corner/strings.ts';
import { ACTIVITY_PATH, AREA_PATH } from '../../src/activityShell/paths.ts';
import { HOME_PATH, PARENT_CORNER_PATH } from '../../src/app/paths.ts';
import { call, waitForBridge } from '../bridge/contract.ts';
import { homeMap, savedProfiles } from '../shell/shellSupport.ts';
import { FIXTURE_PROFILE } from '../support/launchApp.ts';

const profile = { ...FIXTURE_PROFILE, band: 'band-6-8' } as const;

async function start(page: Page): Promise<void> {
  await page.goto('/?wkc-test=1');
  await waitForBridge(page);
  for (const [name, text] of Object.entries(savedProfiles([profile], profile.id))) {
    expect(await call(page, 'documents.write', name, text)).toMatchObject({ ok: true });
  }
  await page.reload();
  await expect(homeMap(page)).toBeVisible();
}

const selected = (page: Page) => page.evaluate(() => window.getSelection()?.toString() ?? '');

/** A clumsy drag from one corner to the other, then a double click in the middle. */
async function scribble(page: Page): Promise<void> {
  const size = page.viewportSize();
  if (size === null) throw new Error('The page has no viewport.');
  await page.mouse.move(2, 2);
  await page.mouse.down();
  await page.mouse.move(size.width / 2, size.height / 2, { steps: 5 });
  await page.mouse.move(size.width - 2, size.height - 2, { steps: 5 });
  await page.mouse.up();
  await page.mouse.dblclick(size.width / 2, 40);
}

test('dragging and double clicking select nothing on a child screen', async ({ page }) => {
  await start(page);
  for (const route of [HOME_PATH, AREA_PATH('early-learning'), ACTIVITY_PATH('count-the-flowers')]) {
    await page.goto(`/?wkc-test=1#${route}`);
    await expect(page.getByRole('button').first()).toBeVisible();
    await scribble(page);
    expect(await selected(page), route).toBe('');
  }
});

test('a grown-up can still select text in the parent corner', async ({ page }) => {
  await start(page);
  await page.goto(`/?wkc-test=1#${PARENT_CORNER_PATH}`);
  const words = await page.getByTestId('gate-words').innerText();
  const digits = 'zero one two three four five six seven eight nine'.split(' ');
  await page.getByRole('textbox').fill(
    words
      .trim()
      .split(/\s+/)
      .map((word) => digits.indexOf(word))
      .join(''),
  );
  await page.getByRole('textbox').press('Enter');
  const heading = page.getByRole('heading', { level: 1, name: parentStrings.title.text });
  await heading.dblclick();
  expect(await selected(page)).not.toBe('');
});
