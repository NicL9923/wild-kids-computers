import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { strings as activityShellStrings } from '../../src/activityShell/strings.ts';
import { ACTIVITY_PATH } from '../../src/activityShell/paths.ts';
import { ACTIVITY_LOAD_DEADLINE_MS } from '../../src/activityShell/timing.ts';
import { strings as homeStrings } from '../../src/app/home/strings.ts';
import { strings as gateStrings } from '../../src/app/parent-gate/strings.ts';
import { strings as choiceStrings } from '../../src/app/profile-choice/strings.ts';
import { SCREEN_LOAD_DEADLINE_MS } from '../../src/app/lazyScreen.ts';
import { strings as shellStrings } from '../../src/app/shell/strings.ts';
import { strings as startStrings } from '../../src/app/start/strings.ts';
import { BANDS, DEFAULT_BAND, visualBand, type Band, type VisualBand } from '../../src/core/bands.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { readAudioLog } from '../support/audioLog.ts';
import { FIXTURE_PROFILE, launchApp, type LaunchedApp } from '../support/launchApp.ts';
import { resizeWindow, saveScreen, WINDOW_SIZES } from '../support/screens.ts';
import { homeMap, waitForHome } from './shellSupport.ts';
import { strings as controls } from '../../src/core/strings/shared/controls.ts';

/** The smallest target per band, from src/styles/tokens.css. */
const TARGET_MIN: Record<VisualBand, number> = { 'band-3-5': 72, 'band-6-8': 56, 'band-9-12': 44 };

let launched: LaunchedApp;

test.afterEach(async () => {
  await launched.close();
});

type Failure = 'deadline' | 'rejection';

/**
 * Vite waits for a chunk's stylesheet before it imports the module. Hold just that file at
 * the DOM boundary so the rest of the app, including the loader and its deadline, runs normally.
 */
async function holdStylesheet(page: Page, fragment: string, band: Band, failure: Failure) {
  const advanceClock = failure === 'deadline' && band !== DEFAULT_BAND;
  if (advanceClock) await page.clock.install();

  const held = await page.evaluateHandle((match) => {
    const head = document.head;
    const appendNow = head.appendChild.bind(head);
    let stylesheet: HTMLLinkElement | undefined;
    Object.defineProperty(head, 'appendChild', {
      configurable: true,
      value: (node: Node): Node => {
        if (node instanceof HTMLLinkElement && node.rel === 'stylesheet' && node.href.includes(match)) {
          stylesheet = node;
          Reflect.deleteProperty(head, 'appendChild');
          return node;
        }
        return appendNow(node);
      },
    });
    return () => stylesheet;
  }, fragment);

  return {
    async expectFailure(heading: Locator, deadline: number) {
      // Navigation starts asynchronously. Only advance time after this particular import began.
      await page.waitForFunction((read) => !!read(), held, { timeout: 5_000 });
      await expect(heading).toBeHidden();
      if (failure === 'rejection') {
        await held.evaluate((read) => read()?.dispatchEvent(new Event('error')));
      } else if (advanceClock) {
        await page.clock.fastForward(deadline);
      } else {
        // Exercise each loader's real deadline once, in the youngest band.
        await expect(heading).toBeVisible({ timeout: deadline + 5_000 });
        return;
      }
      await expect(heading).toBeVisible();
    },
    async release() {
      await held.evaluate(async (read) => {
        const link = read();
        if (!link) throw new Error('No stylesheet was held.');
        await new Promise<void>((resolve, reject) => {
          link.addEventListener('load', () => resolve(), { once: true });
          link.addEventListener('error', () => reject(new Error(`Failed to load ${link.href}`)), { once: true });
          document.head.appendChild(link);
        });
      });
      await held.dispose();
    },
  };
}

/** Every visible control is at least the band's smallest target. */
async function expectTargets(page: Page, band: Band): Promise<void> {
  for (const control of await page.getByRole('button').all()) {
    const box = await control.boundingBox();
    if (box === null) continue;
    expect(Math.min(box.width, box.height), (await control.getAttribute('aria-label')) ?? '').toBeGreaterThanOrEqual(
      TARGET_MIN[visualBand(band)],
    );
  }
}

async function expectSpoken(page: Page, id: string): Promise<void> {
  await expect.poll(async () => (await readAudioLog(page)).map((entry) => entry.name)).toContain(id);
}

async function openHash(page: Page, hash: string): Promise<void> {
  await page.evaluate((target) => {
    window.location.hash = target;
  }, hash);
}

for (const band of BANDS) {
  for (const failure of ['deadline', 'rejection'] as const) {
    test(`at ${band}, a game opens on try again after a load ${failure}`, async () => {
      launched = await launchApp({ band });
      const { page } = launched;
      await waitForHome(page);
      const held = await holdStylesheet(page, 'MemoryPairsActivity-', band, failure);
      await openHash(page, `#${ACTIVITY_PATH('memory-pairs')}`);

      const heading = page.getByRole('heading', { level: 1, name: activityShellStrings.notOpened.text });
      await held.expectFailure(heading, ACTIVITY_LOAD_DEADLINE_MS);
      await expectSpoken(page, activityShellStrings.notOpened.id);
      await expect(page.getByRole('button', { name: controls.goBack.text })).toBeVisible();
      await expect(page.getByRole('button', { name: controls.soundOff.text })).toBeVisible();
      await expectTargets(page, band);
      await expectAccessible(page);
      if (failure === 'deadline') {
        for (const size of WINDOW_SIZES) {
          await resizeWindow(launched, size);
          await saveScreen(page, band, 'shell-activity-not-opened');
        }
      }

      // A late response must leave the choice to retry with the child.
      await held.release();
      await expect(heading).toBeVisible();
      await page.getByRole('button', { name: shellStrings.tryAgain.text }).click();
      await expect(heading).toBeHidden();
      await expect(
        page
          .locator(
            '[data-activity="memory-pairs"] [data-carry-item], [data-activity="memory-pairs"] .wk-activity-stage button',
          )
          .first(),
      ).toBeVisible();
    });

    test(`at ${band}, a place opens on try again after a load ${failure}`, async () => {
      launched = await launchApp({ band });
      const { page } = launched;
      await waitForHome(page);
      const held = await holdStylesheet(page, 'paintStudio-', band, failure);
      await page.getByRole('button', { name: homeStrings['place-paint-studio'].text }).click();

      const heading = page.getByRole('heading', { level: 1, name: shellStrings.notOpened.text });
      await held.expectFailure(heading, SCREEN_LOAD_DEADLINE_MS);
      await expectSpoken(page, shellStrings.notOpened.id);
      await expect(page.getByRole('button', { name: controls.backToMeadow.text })).toBeVisible();
      await expectTargets(page, band);
      await expectAccessible(page);
      if (failure === 'deadline') {
        for (const size of WINDOW_SIZES) {
          await resizeWindow(launched, size);
          await saveScreen(page, band, 'shell-place-not-opened');
        }
      }

      // A late response must leave the choice to retry with the child.
      await held.release();
      await expect(heading).toBeVisible();
      await page.getByRole('button', { name: shellStrings.tryAgain.text }).click();
      await expect(heading).toBeHidden();
      await expect(page.locator('.wk-paint-screen canvas').first()).toBeVisible();
    });
  }
}

const profilesFile = (dataDir: string) => path.join(dataDir, 'profiles.json');
const settingsFile = (dataDir: string) => path.join(dataDir, 'profile', FIXTURE_PROFILE.id, 'settings.json');

test('when the saved profiles cannot be read, the app says so calmly, keeps them, and opens them on try again', async () => {
  launched = await launchApp(
    { band: 'band-9-12' },
    {
      // A folder where the file should be: the main process refuses to read it, as a broken disk would.
      prepare: async (dataDir) => {
        await rm(profilesFile(dataDir));
        await mkdir(profilesFile(dataDir));
      },
    },
  );
  const { page, dataDir } = launched;
  const heading = page.getByRole('heading', { level: 1, name: startStrings.unavailable.text });
  await expect(heading).toBeVisible();
  await expectSpoken(page, startStrings.unavailable.id);
  // Before a child is known, the youngest band's look and targets.
  await expect(page.locator('[data-band="band-3-5"]').first()).toBeAttached();
  await expectTargets(page, 'band-3-5');
  await expectAccessible(page);
  for (const size of WINDOW_SIZES) {
    await resizeWindow(launched, size);
    await saveScreen(page, 'band-3-5', 'shell-saved-things-unavailable');
  }

  await rm(profilesFile(dataDir), { recursive: true });
  await writeFile(
    profilesFile(dataDir),
    JSON.stringify({ version: 1, profiles: [{ ...FIXTURE_PROFILE, band: 'band-9-12' }] }),
  );
  await page.getByRole('button', { name: shellStrings.tryAgain.text }).click();
  await expect(homeMap(page)).toBeVisible();
});

test('when one child cannot be opened, the profile choice says so and a grown-up reaches the parent corner by keyboard', async () => {
  launched = await launchApp(
    { band: 'band-6-8' },
    {
      // A folder where the child's settings should be: the main process refuses to read it.
      prepare: async (dataDir) => {
        await rm(settingsFile(dataDir));
        await mkdir(settingsFile(dataDir));
      },
    },
  );
  const { page } = launched;
  await expect(page.getByRole('heading', { level: 1, name: choiceStrings.heading.text })).toBeVisible();
  await expect(page.getByText(startStrings.unavailable.text)).toBeVisible();
  await expectSpoken(page, startStrings.unavailable.id);
  await expectTargets(page, 'band-3-5');
  await expectAccessible(page);
  for (const size of WINDOW_SIZES) {
    await resizeWindow(launched, size);
    await saveScreen(page, 'band-3-5', 'shell-profile-not-opened');
  }

  const grownUps = page.getByRole('button', { name: shellStrings.grownUps.text });
  for (let presses = 0; presses < 5 && !(await grownUps.evaluate((el) => el === document.activeElement)); presses++) {
    await page.keyboard.press('Tab');
  }
  await expect(grownUps).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: gateStrings['title-parent-corner'].text })).toBeVisible();
});
