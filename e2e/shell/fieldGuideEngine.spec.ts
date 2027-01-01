import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { documentNames } from '../../src/core/platform/names.ts';
import { localDateKey } from '../../src/core/storage/progress.ts';
import { settingsDocument } from '../../src/core/storage/schemas.ts';
import { GUIDE_LESSON_PATH } from '../../src/features/field-guide/paths.ts';
import { strings } from '../../src/features/field-guide/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { readAudioLog } from '../support/audioLog.ts';
import { loadE2eCatalog } from '../support/fieldGuideCatalog.ts';
import { FIXTURE_PROFILE, launchApp } from '../support/launchApp.ts';
import { savedProfiles, waitForHome } from './shellSupport.ts';

const SCREENSHOT_DIR = path.resolve(import.meta.dirname, '../../reports/screens/field-guide-f2');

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

test('growing stepped lessons complete cleanly at band-3-5, band-6-8, and band-9-12', async () => {
  // ---- band-3-5: Land and water (show -> sort -> try) ----
  const app35 = await launchApp({ band: 'band-3-5', seed: 11 });
  try {
    const { page } = app35;
    await waitForHome(page);
    await page.getByRole('button', { name: strings.title.text, exact: true }).click();
    await page.locator('[data-key="geography"] button').click();
    await page.getByRole('button', { name: 'Land and water', exact: true }).click();

    // Step 0: show two side-by-side pictures
    await expect(page.locator('[data-step-kind="show"]')).toBeVisible();
    await expect
      .poll(async () => (await readAudioLog(page)).map((e) => e.name))
      .toContain('curriculum-geography.land-and-water-band-3-5_s0_text');
    await snap(page, 'stepped-3-5-show');
    await expectAccessible(page);
    await page.getByRole('button', { name: strings.next.text, exact: true }).click();

    // Step 1: sort with click-to-pick-up and click-to-place
    await expect(page.locator('[data-step-kind="sort"]')).toBeVisible();
    await snap(page, 'stepped-3-5-sort');
    const place = async (itemId: string, groupId: string) => {
      await page.locator(`[data-item-id="${itemId}"]`).click();
      await page.locator(`[data-target-id="${groupId}"]`).click();
    };
    await place('tree', 'land');
    await place('house', 'land');
    await place('whale', 'water');
    await place('sailboat', 'water');

    // The last step says its reason before the practice.
    await expect(page.locator('[data-step-solved="true"]')).toBeVisible();
    await page.getByRole('button', { name: strings.next.text, exact: true }).click();

    // Step 2: try it for real
    await expect(page.getByText('With a grown-up, find an ocean and some land on a globe.')).toBeVisible();
    await expectAccessible(page);
  } finally {
    await app35.close();
  }

  // ---- band-6-8: Muscles that pull (say -> predict -> choose -> try) ----
  const app68 = await launchApp({ band: 'band-6-8', seed: 17 });
  try {
    const { page } = app68;
    await waitForHome(page);
    await page.getByRole('button', { name: strings.title.text, exact: true }).click();
    await page.locator('[data-key="anatomy"] button').click();
    await page.getByRole('button', { name: 'Muscles that pull', exact: true }).click();

    // Step 0: say
    await expect(page.locator('[data-step-kind="say"]')).toBeVisible();
    await page.getByRole('button', { name: strings.next.text, exact: true }).click();

    // Step 1: predict then see
    await expect(page.locator('[data-step-kind="predict"][data-revealed="false"]')).toBeVisible();
    await snap(page, 'stepped-6-8-predict');
    await page.getByRole('button', { name: 'It gets longer', exact: true }).click();
    await expect(page.locator('[data-step-kind="predict"][data-revealed="true"]')).toBeVisible();
    await snap(page, 'stepped-6-8-reveal');
    await page.getByRole('button', { name: strings.next.text, exact: true }).click();

    // Step 2: choose (first miss says whyWrong, right answer completes)
    await expect(page.locator('[data-step-kind="choose"]')).toBeVisible();
    await page.getByRole('button', { name: 'By pushing it', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Muscles only pull.');
    await expect
      .poll(async () => (await readAudioLog(page)).map((e) => e.name))
      .toContain('curriculum-anatomy.muscles-band-6-8_s2_w1');
    await page.getByRole('button', { name: 'By pulling it', exact: true }).click();

    // Step 3: try. This step's reason is the lesson's own, so it is said once, with the practice.
    await expect(page.getByText(/rest a hand on your upper arm/i)).toBeVisible();
    await expectAccessible(page);
  } finally {
    await app68.close();
  }

  // ---- band-9-12: Branches of government (say -> match -> say[why] -> choose[apply] -> try) ----
  const app912 = await launchApp({ band: 'band-9-12', seed: 23 });
  try {
    const { page } = app912;
    await waitForHome(page);
    await page.getByRole('button', { name: strings.title.text, exact: true }).click();
    await page.locator('[data-key="government"] button').click();
    await page.getByRole('button', { name: 'Branches of government', exact: true }).click();

    // Step 0: say
    await page.getByRole('button', { name: strings.next.text, exact: true }).click();

    // Step 1: match via click-to-place
    await expect(page.locator('[data-step-kind="match"]')).toBeVisible();
    await snap(page, 'stepped-9-12-match');
    const matchPair = async (id: string) => {
      await page.locator(`[data-item-id="${id}"]`).click();
      await page.locator(`[data-target-id="${id}"]`).click();
    };
    await matchPair('lawmakers');
    await matchPair('leaders');
    await matchPair('courts');
    await expect(page.locator('[data-step-solved="true"]')).toBeVisible();
    await page.getByRole('button', { name: strings.next.text, exact: true }).click();

    // Step 2: say (why)
    await expect(page.getByText(/Sharing power stops one person/i)).toBeVisible();
    await page.getByRole('button', { name: strings.next.text, exact: true }).click();

    // Step 3: choose (new situation)
    await expect(page.getByText(/Two neighbors disagree/i)).toBeVisible();
    await snap(page, 'stepped-9-12-apply');
    await page.getByRole('button', { name: 'The courts', exact: true }).click();

    await expect(page.locator('[data-step-solved="true"]')).toBeVisible();
    await page.getByRole('button', { name: strings.next.text, exact: true }).click();

    // Step 4: try
    await expect(page.getByText(/Draw three columns for lawmakers/i)).toBeVisible();
    await expectAccessible(page);
  } finally {
    await app912.close();
  }
});

test('the right answer lights up after the second miss in choice checks and Do it steps', async () => {
  const modules = await loadE2eCatalog();
  const anatomy = modules.find((topic) => topic.id === 'anatomy');
  const senses = anatomy?.lessons.find((lesson) => lesson.id === 'five-senses-band-3-5');
  if (!anatomy || !senses || senses.doIt !== undefined || senses.steps !== undefined) {
    throw new Error('Missing five-senses-band-3-5');
  }
  const answer = senses.choices[senses.answer];
  const wrong = senses.choices.find((choice) => choice !== answer);
  if (!answer || !wrong) throw new Error('Missing choices');

  const app = await launchApp({ band: 'band-3-5', seed: 31 });
  try {
    const { page } = app;
    await waitForHome(page);
    await page.getByRole('button', { name: strings.title.text, exact: true }).click();
    await page.locator('[data-key="anatomy"] button').click();
    await page.getByRole('button', { name: senses.title.text, exact: true }).click();
    await page.getByRole('button', { name: strings.check.text, exact: true }).click();

    const answerBtn = page.getByRole('button', { name: answer.label.text, exact: true });
    await page.getByRole('button', { name: wrong.label.text, exact: true }).click();
    await expect(answerBtn).not.toHaveAttribute('data-hint', 'true');

    await page.getByRole('button', { name: wrong.label.text, exact: true }).click();
    await expect(answerBtn).toHaveAttribute('data-hint', 'true');
    await snap(page, 'lit-answer-choice');
    await expectAccessible(page);

    // Now verify lit answer in a Do it step (laptop-care-band-3-5).
    await page.evaluate(
      (hash) => {
        window.location.hash = hash;
      },
      `#${GUIDE_LESSON_PATH('practical-life', 'laptop-care-band-3-5')}`,
    );
    await page.getByRole('button', { name: strings.check.text, exact: true }).click();
    await page.locator('[data-item-id="laptop"]').click();
    await page.locator('[data-target-id="snack-table"]').click();
    await expect(page.locator('[data-hint="true"]')).toHaveCount(0);
    await page.locator('[data-item-id="laptop"]').click();
    await page.locator('[data-target-id="snack-table"]').click();
    await expect(page.locator('.fg-doit-item[data-hint="true"]')).toHaveCount(1);
    await expect(page.locator('.fg-doit-target[data-hint="true"]')).toHaveCount(1);
    await snap(page, 'lit-answer-doit');
    await expectAccessible(page);
  } finally {
    await app.close();
  }
});

test('a warm-up opens once for age 6+ after a week, is skippable, and never says due', async () => {
  const twoWeeksAgo = localDateKey(new Date(Date.now() - 14 * 86_400_000));
  const profile = { ...FIXTURE_PROFILE, band: 'band-6-8' } as const;
  const app = await launchApp(
    { band: profile.band, seed: 41 },
    {
      documents: {
        ...savedProfiles([profile], profile.id),
        [documentNames.activity(profile.id, 'field-guide')]: JSON.stringify({
          version: 1,
          state: {
            completed: ['skeleton-band-6-8'],
            confirmed: [],
            days: { 'skeleton-band-6-8': twoWeeksAgo },
            pages: {},
          },
        }),
      },
    },
  );
  try {
    const { page } = app;
    await waitForHome(page);
    await page.getByRole('button', { name: strings.title.text, exact: true }).click();

    await expect(page.locator('[data-warmup="active"]')).toBeVisible();
    await expect(page.getByRole('button', { name: strings.skipWarmup.text, exact: true })).toBeVisible();
    await expect(page.locator('.fg')).not.toContainText(/\bdue\b/i);
    await snap(page, 'warmup-active');
    await expectAccessible(page);

    await page.getByRole('button', { name: 'Ribs', exact: true }).click();
    await expect(page.locator('[data-warmup="solved"]')).toBeVisible();
    await page.getByRole('button', { name: strings.toTopics.text, exact: true }).click();
    await expect(page.locator('[data-view="shelf"]')).toBeVisible();
  } finally {
    await app.close();
  }
});

test('a restricted lesson stays locked by direct address for younger bands', async () => {
  const profile = { ...FIXTURE_PROFILE, band: 'band-6-8' } as const;
  const app = await launchApp(
    { band: profile.band, seed: 53 },
    {
      documents: {
        ...savedProfiles([profile], profile.id),
        [documentNames.activity(profile.id, 'field-guide')]: JSON.stringify({
          version: 2,
          state: {
            completed: [
              'fire-safety-band-6-8',
              'emergency-call-band-6-8',
              'stranger-awareness-band-6-8',
              'pet-care-band-6-8',
            ],
            confirmed: [],
            days: {},
            hard: [],
            reviewed: {},
            projects: {},
            pages: {},
          },
        }),
      },
    },
  );
  try {
    const { page } = app;
    await waitForHome(page);
    await page.evaluate(
      (hash) => {
        window.location.hash = hash;
      },
      `#${GUIDE_LESSON_PATH('life-skills', 'emergency-numbers-band-9-12')}`,
    );

    // Lands quietly on the topic screen, never opening or naming the restricted lesson.
    await expect(page.locator('[data-view="topic"]')).toBeVisible();
    await expect(page.getByText('Emergency numbers')).toHaveCount(0);
    const spokenNames = (await readAudioLog(page)).map((entry) => entry.name);
    expect(spokenNames.some((name) => name.includes('emergency-numbers-band-9-12'))).toBe(false);
    await snap(page, 'restricted-direct-address-blocked');
    await expectAccessible(page);
  } finally {
    await app.close();
  }
});

test('offers "Paint it" only while the paint studio is open to the child', async () => {
  const profile = { ...FIXTURE_PROFILE, band: 'band-3-5' as const };
  const reachPractice = async (hiddenPlaces: 'paint-studio'[]) => {
    const app = await launchApp(
      { band: profile.band, seed: 61 },
      {
        documents: {
          ...savedProfiles([profile], profile.id),
          [documentNames.settings(profile.id)]: JSON.stringify({
            ...settingsDocument.defaults(),
            hiddenModules: { places: hiddenPlaces, groups: [], topics: [] },
          }),
        },
      },
    );
    const { page } = app;
    await waitForHome(page);
    await page.evaluate(
      (hash) => {
        window.location.hash = hash;
      },
      `#${GUIDE_LESSON_PATH('drawing', 'thick-and-thin-band-3-5')}`,
    );
    await page.getByRole('button', { name: strings.check.text, exact: true }).click();
    await page.getByRole('button', { name: 'Thick line', exact: true }).click();
    await expect(page.locator('[data-view="practice"]')).toBeVisible();
    return app;
  };

  const open = await reachPractice([]);
  try {
    await expect(open.page.getByRole('button', { name: strings.paintIt.text, exact: true })).toBeVisible();
  } finally {
    await open.close();
  }
  const closed = await reachPractice(['paint-studio']);
  try {
    await expect(closed.page.getByText('Paint a thick trunk and thin leaves.')).toBeVisible();
    await expect(closed.page.getByRole('button', { name: strings.paintIt.text, exact: true })).toHaveCount(0);
  } finally {
    await closed.close();
  }
});
