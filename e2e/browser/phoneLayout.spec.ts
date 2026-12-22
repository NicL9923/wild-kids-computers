import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { ACTIVITY_PATH, AREA_PATH } from '../../src/activityShell/paths.ts';
import type { ActivityDefinition } from '../../src/core/activityKit/defineActivity.ts';
import { BANDS, type Band } from '../../src/core/bands.ts';
import { documentNames } from '../../src/core/platform/names.ts';
import type { ActivityProgress, Settings } from '../../src/core/storage/schemas.ts';
import { homeMap, savedProfiles } from '../shell/shellSupport.ts';
import { goTo, openBrowserApp } from '../support/browserProfile.ts';
import { firstPage, ON_PAGE, turnTo } from '../support/pages.ts';
import { expectFittedPage, layoutProblems, playToAnswer, type Allowed } from '../support/phoneLayout.ts';
import { databaseWith, DEVICES, openTouchApp } from '../support/touchApp.ts';

/**
 * Every early-learning and computer-skills activity on the tightest screens the app has: the
 * iPhone and iPad build on two iPhones held sideways, and the desktop build in its smallest window.
 * A child sees and reaches everything, at 44 points or more, without scrolling.
 */

const FEATURES = path.join(import.meta.dirname, '../../src/features');

/** Areas whose things stay put. Windows on the toy desktop cover each other by design. */
const AREAS = ['early-learning', 'computer-skills'] as const;

/** The only exceptions, each by activity, with its reason. */
const ALLOWED: Readonly<Record<string, Allowed>> = {
  // The child scrolls up the tall tree to find an animal.
  'climb-the-tall-tree': { scene: '.tree-scroller' },
  // The child swipes the window to find a thing that is out of view.
  'trackpad-moves': { scene: '.trackpad-window' },
  // Things are tiny until the child zooms in, which is the lesson.
  'zoom-explorer': { scene: '.zoom-viewport' },
  // The mark is drawn on a hidden copy of the text, exactly behind the field's own text.
  'fix-the-sentence': { underlay: '.fix-backdrop' },
  // Both halves of a 10 by 10 grid must show at once, and ten 44 point squares are taller than
  // the phone. A wrong square only gets a nudge.
  'mirror-symmetry': { targetPoints: 24 },
  // Five rows of keys leave room for what to type only with keys under 44 points.
  'any-key-party': { keyPoints: 34 },
  'big-letters': { keyPoints: 34 },
};

/** "Show the words" takes a sixth of the phone's height, and the keys give some of it up. */
const KEY_POINTS_WITH_WORDS = 27;

/** Fixed, so every run asks the same questions. */
const SEED = 7;

/** Activities in one test, which keeps each test well under its time limit on a small runner. */
const PER_TEST = 6;

interface Child {
  readonly band: Band;
  readonly progress: Readonly<Record<string, ActivityProgress>>;
  readonly settings?: Partial<Settings>;
}

async function openPhone(context: BrowserContext, page: Page, { band, progress, settings }: Child): Promise<void> {
  const child = { id: 'e2e-child', avatarId: 'fox', colorId: 'sky', band } as const;
  const saved = databaseWith({
    ...savedProfiles([child], child.id, settings),
    [documentNames.progress(child.id)]: JSON.stringify({ version: 1, activities: progress }),
  });
  await openTouchApp(context, page, saved, `?wkc-test&wkc-seed=${String(SEED)}`);
  await expect(homeMap(page)).toBeVisible();
  await expectFittedPage(page);
}

async function openWindow(_context: BrowserContext, page: Page, child: Child): Promise<void> {
  await openBrowserApp(page, { ...child, seed: SEED });
}

const SCREENS = [
  {
    name: 'iPhone',
    use: { ...DEVICES['iPhone landscape'], hasTouch: true, isMobile: true },
    ends: ['min', 'max'],
    open: openPhone,
  },
  // The narrowest and lowest phone the app runs on.
  {
    name: 'small iPhone',
    use: {
      viewport: { width: 667, height: 375 },
      screen: { width: 667, height: 375 },
      deviceScaleFactor: 2,
      hasTouch: true,
      isMobile: true,
    },
    ends: ['max'],
    open: openPhone,
  },
  // The desktop window is never smaller. The hardest level has the most on screen.
  { name: 'smallest window', use: { viewport: { width: 1024, height: 640 } }, ends: ['max'], open: openWindow },
] as const;

const chunks = <T>(items: readonly T[]): T[][] =>
  Array.from({ length: Math.ceil(items.length / PER_TEST) }, (_, index) =>
    items.slice(index * PER_TEST, (index + 1) * PER_TEST),
  );

async function definitionsOf(area: string): Promise<ActivityDefinition[]> {
  const directory = path.join(FEATURES, area, 'activities');
  const files = readdirSync(directory)
    .map((id) => path.join(directory, id, 'activity.ts'))
    .filter((file) => existsSync(file));
  return Promise.all(
    files.map(async (file) => {
      const found: { default: ActivityDefinition } = await import(file);
      return found.default;
    }),
  );
}

const definitions = (await Promise.all(AREAS.map(definitionsOf))).flat();

/** The rounds activities of a band, each at one end of its difficulty range. */
function roundsOf(area: string, band: Band, end: 'min' | 'max'): { id: string; difficulty: number }[] {
  return definitions.flatMap((definition) => {
    if (definition.area !== area || definition.kind !== 'rounds') return [];
    const range = definition.difficulty[band];
    return range === undefined ? [] : [{ id: definition.id, difficulty: range[end] }];
  });
}

const shownIn = (id: string) => `[data-activity="${id}"] .wk-activity-stage :is(button, input, svg, img):visible`;

/** Opens each activity in turn and collects what is wrong with it, before and after an answer. */
async function checkRounds(
  page: Page,
  rounds: readonly { id: string; difficulty: number }[],
  open: (progress: Child['progress']) => Promise<void>,
  allow: Allowed = {},
): Promise<void> {
  await open(
    Object.fromEntries(rounds.map(({ id, difficulty }) => [id, { difficulty, recentRounds: [], daysPracticed: [] }])),
  );
  const problems: Record<string, string[]> = {};
  for (const { id, difficulty } of rounds) {
    await goTo(page, ACTIVITY_PATH(id), shownIn(id));
    const check = async (state: string) => {
      const found = await layoutProblems(page, { ...ALLOWED[id], ...allow });
      if (found.length > 0) problems[`${id} at level ${String(difficulty)}, ${state}`] = found;
    };
    await check('asked');
    await playToAnswer(page, id, check);
  }
  expect(problems).toEqual({});
}

// Every test opens its own app, so they share nothing and can run side by side.
test.describe.configure({ mode: 'parallel' });
// A hint pulses without end, and a click waits for its button to stop moving.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

for (const screen of SCREENS) {
  test.describe(screen.name, () => {
    test.use(screen.use);

    for (const area of AREAS) {
      for (const band of BANDS) {
        for (const end of screen.ends) {
          for (const [index, rounds] of chunks(roundsOf(area, band, end)).entries()) {
            test(`${area} fits at ${band}, ${end} level, part ${String(index + 1)}`, async ({ context, page }) => {
              await checkRounds(page, rounds, (progress) => screen.open(context, page, { band, progress }));
            });
          }
        }
      }
    }

    for (const definition of definitions) {
      if (definition.kind !== 'sequence') continue;
      for (const band of definition.bands) {
        test(`every step of ${definition.id} fits at ${band}`, async ({ context, page }) => {
          const { id, steps } = definition;
          await screen.open(context, page, {
            band,
            progress: { [id]: { recentRounds: [], daysPracticed: [], furthestStep: steps.length - 1 } },
          });
          const problems: Record<string, string[]> = {};
          for (const step of steps.keys()) {
            // The picker opens on the page with the furthest step, so the first step may be out of view.
            await goTo(page, ACTIVITY_PATH(id), `[data-activity="${id}"][data-screen="steps"] [data-step]:visible`);
            const tile = page.locator(`[data-step="${String(step)}"]`);
            await firstPage(page);
            await turnTo(page, tile);
            await tile.click();
            await expect(page.locator(shownIn(id)).first()).toBeVisible();
            const found = await layoutProblems(page, ALLOWED[id]);
            if (found.length > 0) problems[`step ${String(step + 1)}`] = found;
            // Leaving and coming back shows the step picker again.
            await goTo(page, AREA_PATH(definition.area), `[data-area="${definition.area}"] ${ON_PAGE}`);
          }
          expect(problems).toEqual({});
        });
      }
    }
  });
}

// "Show the words" takes two lines off the bottom of every screen, where the youngest answer.
test.describe('iPhone with captions', () => {
  const [phone] = SCREENS;
  test.use(phone.use);

  for (const area of AREAS) {
    for (const [index, rounds] of chunks(roundsOf(area, 'band-3-5', 'max')).entries()) {
      test(`${area} fits at band-3-5 with the words shown, part ${String(index + 1)}`, async ({ context, page }) => {
        await checkRounds(
          page,
          rounds,
          (progress) => phone.open(context, page, { band: 'band-3-5', progress, settings: { captions: true } }),
          { keyPoints: KEY_POINTS_WITH_WORDS },
        );
      });
    }
  }
});

/** The smallest text to read, in points on the glass, from Apple's guidance. */
const READING_POINTS = 11;
/** The narrowest a thing in an array may be drawn and still be counted, in points on the glass. */
const COUNTING_POINTS = 14;

/** The smallest font size or width among the matches, in points on the glass. */
const smallestPoints = (page: Page, selector: string, size: 'font' | 'width') =>
  page.locator(selector).evaluateAll((elements, measure) => {
    const scale = window.visualViewport?.scale ?? 1;
    return Math.min(
      ...elements.map(
        (element) =>
          scale *
          (measure === 'font' ? parseFloat(getComputedStyle(element).fontSize) : element.getBoundingClientRect().width),
      ),
    );
  }, size);

// What fits can still be too small to use.
test.describe('iPhone reading and counting', () => {
  const [phone] = SCREENS;
  test.use(phone.use);

  const openAt = async (context: BrowserContext, page: Page, id: string) => {
    const difficulty = roundsOf('early-learning', 'band-9-12', 'max').find((round) => round.id === id)?.difficulty ?? 1;
    await phone.open(context, page, {
      band: 'band-9-12',
      progress: { [id]: { difficulty, recentRounds: [], daysPracticed: [] } },
    });
    await goTo(page, ACTIVITY_PATH(id), shownIn(id));
  };

  test('a story for ages 9 to 12 and its answers are big enough to read', async ({ context, page }) => {
    await openAt(context, page, 'read-and-find-out');
    await expect(page.locator('.rf-story p').first()).toBeVisible();
    expect(await smallestPoints(page, '.rf-story p', 'font')).toBeGreaterThanOrEqual(READING_POINTS);
    expect(await smallestPoints(page, '.el-choice', 'font')).toBeGreaterThanOrEqual(READING_POINTS);
  });

  test('the rows of things shown after a times table are big enough to count', async ({ context, page }) => {
    await openAt(context, page, 'times-tables');
    await playToAnswer(page, 'times-tables', async () => {
      expect(await smallestPoints(page, '.times-array .math-object', 'width')).toBeGreaterThanOrEqual(COUNTING_POINTS);
    });
  });
});
