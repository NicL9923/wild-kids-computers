import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { strings as cornerStrings } from '../../src/app/parent-corner/strings.ts';
import { GUIDE_LESSON_PATH } from '../../src/features/field-guide/paths.ts';
import { strings } from '../../src/features/field-guide/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { readAudioLog } from '../support/audioLog.ts';
import { FIXTURE_PROFILE, launchApp } from '../support/launchApp.ts';
import { openParentCorner, openCornerTab, savedProfiles, waitForHome } from './shellSupport.ts';

const SCREENSHOT_DIR = path.resolve(import.meta.dirname, '../../reports/screens/field-guide-c5');

async function snap(page: Page, name: string): Promise<void> {
  mkdirSync(SCREENSHOT_DIR, { recursive: true });
  await page.evaluate(async () => {
    const imgs = [...document.querySelectorAll('img')];
    await Promise.all(
      imgs.map((img) =>
        img.complete
          ? img.decode().catch(() => undefined)
          : new Promise<void>((resolve) => {
              img.addEventListener('load', () => resolve(), { once: true });
              img.addEventListener('error', () => resolve(), { once: true });
            }),
      ),
    );
  });
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${name}.png`) });
}

test('world map geography lesson renders original SVG maps, places regions, and asks what to wear', async () => {
  const app = await launchApp({ band: 'band-6-8', seed: 13 });
  try {
    const { page } = app;
    await waitForHome(page);
    await page.getByRole('button', { name: strings.title.text, exact: true }).click();
    await page.locator('[data-key="geography"] button').click();
    await page.getByRole('button', { name: 'What to wear on the map', exact: true }).click();

    await expect(page.locator('[data-step-kind="show"]')).toBeVisible();
    await expect(page.locator('.fg-visual-card img')).toHaveCount(2);
    const showMapWidth = await page
      .locator('.fg-visual-card img')
      .first()
      .evaluate((el) => el.getBoundingClientRect().width);
    expect(showMapWidth).toBeGreaterThan(280);
    await expect
      .poll(async () => (await readAudioLog(page)).map((e) => e.name))
      .toContain('curriculum-geography.world-map-climate-band-6-8_s0_text');
    await snap(page, 'world-map-6-8-show');
    await expectAccessible(page);
    await page.getByRole('button', { name: strings.next.text, exact: true }).click();

    await expect(page.locator('[data-step-kind="place"]')).toBeVisible();
    await expect(page.locator('.fg-doit-board[data-board-icon="world-map"]')).toBeVisible();
    const boardWidth = await page.locator('.fg-doit-board').evaluate((el) => el.getBoundingClientRect().width);
    expect(boardWidth).toBeGreaterThan(420);
    await snap(page, 'world-map-6-8-place');
    const place = async (itemId: string, targetId: string) => {
      await page.locator(`[data-item-id="${itemId}"]`).click();
      await page.locator(`[data-target-id="${targetId}"]`).click();
    };
    await place('antarctica', 'south-pole');
    await place('arctic', 'north-pole');
    await place('amazon', 'equator');
    await place('coral-sea', 'equator');
    await expect(page.locator('[data-step-solved="true"]')).toBeVisible();
    await page.getByRole('button', { name: strings.next.text, exact: true }).click();

    await expect(page.locator('[data-step-kind="choose"]')).toBeVisible();
    await page.getByRole('button', { name: 'Light shirt and sun hat', exact: true }).click();
    await expect(page.locator('[data-step-solved="true"]')).toBeVisible();
    await page.getByRole('button', { name: strings.next.text, exact: true }).click();
    await expect(page.getByText(/Find the equator and both poles on a world map/i)).toBeVisible();
    await expectAccessible(page);
  } finally {
    await app.close();
  }
});

test('fire safety lesson teaches smoke alarm sound, crawling low, and trapped-door steps', async () => {
  const app = await launchApp({ band: 'band-6-8', seed: 19 });
  try {
    const { page } = app;
    await waitForHome(page);
    await page.getByRole('button', { name: strings.title.text, exact: true }).click();
    await page.locator('[data-key="life-skills"] button').click();
    await page.getByRole('button', { name: 'Our fire meeting place', exact: true }).click();

    await expect(page.getByText(/beep, beep, beep/i)).toBeVisible();
    await expect(page.getByText(/crawl low/i)).toBeVisible();
    await page.getByRole('button', { name: strings.next.text, exact: true }).click();

    await expect(page.locator('[data-step-kind="choose"]')).toBeVisible();
    await page.getByRole('button', { name: 'Crawl low and get out', exact: true }).click();
    await expect(page.locator('[data-step-solved="true"]')).toBeVisible();
    await page.getByRole('button', { name: strings.next.text, exact: true }).click();

    await expect(page.getByText(/Smoke blocks your door/i)).toBeVisible();
    await snap(page, 'fire-safety-6-8-trapped');
    await page.getByRole('button', { name: 'Shut door, call, signal', exact: true }).click();
    await expect(page.locator('[data-step-solved="true"]')).toBeVisible();
    await page.getByRole('button', { name: strings.next.text, exact: true }).click();
    await expect(page.getByText(/test your smoke alarm with a grown-up/i)).toBeVisible();
    await expectAccessible(page);
  } finally {
    await app.close();
  }
});

test('body changes lessons stay hidden until parent-opened at 9-12 while body safety stays ungated for 3-5', async () => {
  // Ungated ordinary body safety works at band-3-5 with no parent switch.
  const app35 = await launchApp({ band: 'band-3-5', seed: 29 });
  try {
    const { page } = app35;
    await waitForHome(page);
    await page.getByRole('button', { name: strings.title.text, exact: true }).click();
    await page.locator('[data-key="life-skills"] button').click();
    await page.getByRole('button', { name: 'My body belongs to me', exact: true }).click();
    await expect(page.locator('.fg-lesson-text')).toContainText(/If a touch feels yucky/i);
    await snap(page, 'body-safety-3-5');
    await expectAccessible(page);
  } finally {
    await app35.close();
  }

  // Body changes stays blocked at band-9-12 until parentOpens is enabled in settings.
  const closed912 = await launchApp({ band: 'band-9-12', seed: 37 });
  try {
    const { page } = closed912;
    await waitForHome(page);
    await page.evaluate(
      (hash) => {
        window.location.hash = hash;
      },
      `#${GUIDE_LESSON_PATH('health', 'growing-at-your-own-pace-band-9-12')}`,
    );
    await expect(page.locator('[data-view="topic"]')).toBeVisible();
    await expect(page.getByText('Growing at your own pace')).toHaveCount(0);
  } finally {
    await closed912.close();
  }

  // Once parent opens the lesson for a band-9-12 child, it opens cleanly.
  const profile = { ...FIXTURE_PROFILE, band: 'band-9-12' } as const;
  const open912 = await launchApp(
    { band: profile.band, seed: 43 },
    {
      documents: savedProfiles([profile], profile.id, {
        openedRestricted: ['growing-at-your-own-pace-band-9-12'],
      }),
    },
  );
  try {
    const { page } = open912;
    await waitForHome(page);
    await page.getByRole('button', { name: strings.title.text, exact: true }).click();
    await page.locator('[data-key="health"] button').click();
    await page.getByRole('button', { name: 'Growing at your own pace', exact: true }).click();
    await expect(page.getByText(/different timeline/i)).toBeVisible();
    await snap(page, 'body-changes-9-12-opened');
    await expectAccessible(page);
  } finally {
    await open912.close();
  }
});

test('a private parts lesson stays out of sight until a grown-up reads it and turns it on', async () => {
  const app = await launchApp({ band: 'band-3-5', seed: 67 });
  try {
    const { page } = app;
    const lessonButton = page.getByRole('button', { name: 'Private parts', exact: true });
    const openLifeSkills = async () => {
      await page.getByRole('button', { name: strings.title.text, exact: true }).click();
      await page.locator('[data-key="life-skills"] button').click();
      await expect(page.locator('[data-view="topic"]')).toBeVisible();
    };
    await waitForHome(page);
    await openLifeSkills();
    await expect(page.getByRole('button', { name: 'My body belongs to me', exact: true })).toBeVisible();
    await expect(lessonButton).toHaveCount(0);

    await page.evaluate(() => {
      window.location.hash = '#/';
    });
    await waitForHome(page);
    await openParentCorner(page);
    await openCornerTab(page, 'settings');
    const section = page.locator('[data-section="growing-up-lessons"]');
    await section.scrollIntoViewIfNeeded();
    const lessonSwitch = section.getByRole('switch', { name: 'Private parts', exact: true });
    await expect(lessonSwitch).not.toBeChecked();
    await snap(page, 'parent-corner-body-lessons-3-5');
    await expectAccessible(page);

    await lessonSwitch.click();
    const dialog = page.getByRole('dialog', { name: 'Private parts', exact: true });
    await expect(dialog.getByText('A boy has a penis', { exact: true })).toBeVisible();
    const turnOn = dialog.getByRole('button', { name: cornerStrings.growingUpTurnOn.text });
    await expect(turnOn).toBeDisabled();
    await dialog.getByLabel(cornerStrings.growingUpReadConfirm.text).check();
    await snap(page, 'parent-corner-read-first-3-5');
    await expectAccessible(page);
    await turnOn.click();
    await expect(lessonSwitch).toBeChecked();

    await page.evaluate(() => {
      window.location.hash = '#/';
    });
    await waitForHome(page);
    await openLifeSkills();
    await lessonButton.click();
    await expect(page.locator('.fg-lesson-text')).toContainText('A swimsuit covers private parts.');
    await snap(page, 'private-parts-3-5');
    await expectAccessible(page);
  } finally {
    await app.close();
  }
});

test('teen band-13-17 lessons complete cleanly in an adult voice', async () => {
  const app = await launchApp({ band: 'band-13-17', seed: 59 });
  try {
    const { page } = app;
    await waitForHome(page);
    await page.getByRole('button', { name: strings.title.text, exact: true }).click();
    await page.locator('[data-key="money"] button').click();
    await page.getByRole('button', { name: 'Building credit history', exact: true }).click();

    await expect(page.getByText(/credit report tracks/i)).toBeVisible();
    await snap(page, 'teen-money-13-17-say');
    await page.getByRole('button', { name: strings.next.text, exact: true }).click();

    await expect(page.locator('[data-step-kind="sort"]')).toBeVisible();
    const sort = async (itemId: string, groupId: string) => {
      await page.locator(`[data-item-id="${itemId}"]`).click();
      await page.locator(`[data-target-id="${groupId}"]`).click();
    };
    await sort('on-time-card', 'builds');
    await sort('secured-card', 'builds');
    await sort('cash-buy', 'none');
    await sort('debit-buy', 'none');
    await expect(page.locator('[data-step-solved="true"]')).toBeVisible();
    await page.getByRole('button', { name: strings.next.text, exact: true }).click();

    await expect(page.getByText(/Paying every bill on time/i)).toBeVisible();
    await page.getByRole('button', { name: strings.next.text, exact: true }).click();

    await expect(page.locator('[data-step-kind="choose"]')).toBeVisible();
    await snap(page, 'teen-money-13-17-apply');
    await page.getByRole('button', { name: 'Spend $40, pay it all on time', exact: true }).click();
    await expect(page.locator('[data-step-solved="true"]')).toBeVisible();
    await page.getByRole('button', { name: strings.next.text, exact: true }).click();

    await expect(page.getByText(/credit rules vary by country and age/i)).toBeVisible();
    await expectAccessible(page);
  } finally {
    await app.close();
  }
});
