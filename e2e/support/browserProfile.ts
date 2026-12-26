import { expect, type Page } from '@playwright/test';
import type { Band } from '../../src/core/bands.ts';
import { documentNames } from '../../src/core/platform/names.ts';
import { appDocument, settingsDocument, type ActivityProgress, type Settings } from '../../src/core/storage/schemas.ts';
import { DEFAULT_LOCALE, type Locale } from '../../src/core/strings/locale.ts';
import { settle } from './screens.ts';

const PROFILE_ID = 'layout-child';

export interface BrowserProfile {
  readonly band: Band;
  readonly language?: Locale;
  readonly settings?: Partial<Settings>;
  readonly progress?: Readonly<Record<string, ActivityProgress>>;
  /** Pins the round seed, so every run of a test asks the same questions. */
  readonly seed?: number;
  /** A seed for one activity, ahead of `seed`, by activity id. Needs `seed`. */
  readonly seeds?: Readonly<Record<string, number>>;
}

/** The query that opens the app for a test, with its round seeds pinned. */
export function testQuery({ seed, seeds }: Pick<BrowserProfile, 'seed' | 'seeds'>): string {
  if (seed === undefined) return 'wkc-test';
  const each = Object.entries(seeds ?? {}).map(([id, value]) => `${id}:${String(value)}`);
  return `wkc-test&wkc-seed=${String(seed)}${each.length === 0 ? '' : `&wkc-seeds=${each.join(',')}`}`;
}

/**
 * Opens the static browser build on the home map with a ready profile, written through the bridge
 * the `wkc-test` query exposes. Call it again to change the band or settings.
 */
export async function openBrowserApp(page: Page, profile: BrowserProfile): Promise<void> {
  const query = testQuery(profile);
  await page.goto(`/?${query}`);
  await page.waitForFunction(() => 'wkcTest' in window);
  const documents = {
    app: {
      ...appDocument.defaults(),
      firstLaunchDone: true,
      lastActiveProfileId: PROFILE_ID,
      language: profile.language ?? DEFAULT_LOCALE,
    },
    profiles: { version: 1, profiles: [{ id: PROFILE_ID, avatarId: 'fox', colorId: 'sky', band: profile.band }] },
    [documentNames.settings(PROFILE_ID)]: { ...settingsDocument.defaults(), ...profile.settings },
    [documentNames.progress(PROFILE_ID)]: { version: 2, activities: profile.progress ?? {} },
  };
  await page.evaluate(async (entries) => {
    const hook: unknown = Reflect.get(window, 'wkcTest');
    const bridge: unknown = Reflect.get(Object(hook), 'bridge');
    const store: unknown = Reflect.get(Object(bridge), 'documents');
    const write: unknown = Reflect.get(Object(store), 'write');
    if (typeof write !== 'function') throw new Error('The test bridge is missing.');
    for (const [name, value] of entries) await Reflect.apply(write, store, [name, JSON.stringify(value)]);
  }, Object.entries(documents));
  await page.goto(`/?${query}#/`);
  await page.reload();
  await expect(page.locator('[data-place]').first()).toBeVisible();
}

/** Goes to a route of the running app and waits for `shown`, then for fonts and pictures. */
export async function goTo(page: Page, path: string, shown: string): Promise<void> {
  await page.evaluate((hash) => {
    window.location.hash = hash;
  }, `#${path}`);
  await expect(page.locator(shown).first()).toBeVisible();
  await settle(page);
}
