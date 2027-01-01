import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { ACTIVITY_PATH, AREA_PATH } from '../../src/activityShell/paths.ts';
import type { ActivityDefinition } from '../../src/core/activityKit/defineActivity.ts';
import { strings as stories } from '../../src/features/early-learning/activities/read-and-find-out/strings.ts';
import { asContentBand, asLookBand, BANDS, type Band } from '../../src/core/bands.ts';
import { roundSeed } from '../../src/core/activityKit/random.ts';
import { documentNames } from '../../src/core/platform/names.ts';
import type { ActivityProgress, Settings } from '../../src/core/storage/schemas.ts';
import type { Locale } from '../../src/core/strings/locale.ts';
import { homeMap, savedProfiles } from '../shell/shellSupport.ts';
import { goTo, openBrowserApp, testQuery } from '../support/browserProfile.ts';
import { firstPage, ON_PAGE, turnTo } from '../support/pages.ts';
import {
  COUNTING_POINTS,
  expectFittedPage,
  layoutProblems,
  midWordBreaks,
  playToAnswer,
  smallestPoints,
  type Allowed,
} from '../support/phoneLayout.ts';
import { databaseWith, DEVICES, openTouchApp } from '../support/touchApp.ts';

/**
 * Every early-learning and computer-skills activity on the tightest screens the app has: the
 * iPhone and iPad build on two iPhones held sideways and a narrow iPad split, and the desktop build
 * in its smallest window. A child sees and reaches everything, at 44 points or more, without
 * scrolling. Each activity plays the fullest round of each layout it can show, at whichever
 * difficulty makes it, picked by the level generator.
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
  // All 36 squares of a 6 by 6 grid and its 6 animal buttons must show at once on a phone.
  'picture-sudoku': { targetPoints: 43 },
  // Five rows of keys leave room for what to type only with keys under 44 points.
  'any-key-party': { keyPoints: 34 },
  'big-letters': { keyPoints: 34 },
};

/** "Show the words" takes a sixth of the phone's height, and the keys give some of it up. */
const KEY_POINTS_WITH_WORDS = 27;

/** What else shrinks with the words shown: boards whose rows cannot move elsewhere. */
const ALLOWED_WITH_WORDS: Readonly<Record<string, Allowed>> = {
  // Ten rows of squares share the height the words leave.
  'mirror-symmetry': { targetPoints: 20 },
  // Six rows of squares and six animals share the height the words leave.
  'picture-sudoku': { targetPoints: 35 },
  // Six rows of squares and both axes share the height the words leave beside the prompt.
  'find-the-spot': { targetPoints: 34 },
  // The child is drawn twice as wide as tall, as tall as the stage, and its places shrink with it.
  'find-the-part': { targetPoints: 36 },
};

/** Activities with a number sentence or a box for the missing number. */
const WITH_EQUATIONS = ['add-and-subtract', 'make-ten', 'share-it-out', 'skip-counting', 'times-tables'];

/** Fixed, so every run asks the same questions. */
const SEED = 7;

/** Session seeds tried to find each activity's fullest first round. */
const SEEDS_SEARCHED = 1000;

/** Level fields that change which parts are on screen, so each of their values gets its own round. */
const LAYOUT_FIELDS = ['mode', 'operation', 'show', 'arrangement', 'view', 'ask'];

type Level = Readonly<Record<string, unknown>>;
/** How full a round's screen is: the higher, the fuller. */
type Measure = (level: Level) => number;

/** Parts that change with something other than one of those fields, by activity. */
const LAYOUTS: Readonly<Record<string, (level: Level) => unknown>> = {
  // The number sentence stands beside the frame.
  'make-ten': (level) => level.sentence,
  // Things left over make the answers pairs of words.
  'share-it-out': (level) => Number(level.left) > 0,
  // Quick look changes layout by dot pattern and choice kind.
  'quick-look': (level) => `${String(level.pattern)} ${String(level.choiceMode)}`,
};

/** By default, everything the round holds: the longest text and the most things. */
const everything: Measure = (level) => JSON.stringify(level).length;

const numberAt = (level: Level, field: string) => Number(level[field]);
const listAt = (level: Level, field: string): unknown[] => {
  const list = level[field];
  return Array.isArray(list) ? list : [];
};

/**
 * Activities whose fullness is in their numbers, not in the length of what they hold. Each measure
 * gets its own round, so a screen that can fill two ways is checked both ways.
 */
const MEASURES: Readonly<Record<string, readonly Measure[]>> = {
  // A round holds only the story's name, so each part is measured by what it says. Each takes its
  // own room on screen.
  'read-and-find-out': [
    ['1', '2', '3', '4', '5', '6'],
    ['q', 'q2'],
    ['why', 'why2'],
    ['a', 'x', 'y', 'a2', 'x2', 'y2'],
  ].map(
    (parts) => (level: Level) =>
      Object.entries(stories)
        .filter(([key]) => parts.some((part) => key === `${String(level.passage)}-${part}`))
        .reduce((sum, [, sentence]) => sum + sentence.text.length, 0),
  ),
  // The largest card sets the rows and columns of things, and the sum sets the sentence.
  'add-and-subtract': [
    (level) => {
      const first = numberAt(level, 'first');
      const second = level.operation === 'add' ? numberAt(level, 'second') : 0;
      return Math.max(first, second) * 1000 + first + second;
    },
  ],
  // The tallest plates, and the most of them.
  'share-it-out': [
    (level) => numberAt(level, 'answer') * 100 + numberAt(level, 'groups'),
    (level) => numberAt(level, 'groups') * 100 + numberAt(level, 'answer'),
  ],
  'times-tables': [(level) => numberAt(level, 'answer') * 100 + numberAt(level, 'rows')],
  'skip-counting': [(level) => listAt(level, 'numbers').reduce<number>((sum, each) => sum + Number(each), 0)],
  'match-numeral-to-quantity': [
    (level) =>
      listAt(level, 'groups').reduce<number>((sum, each) => sum + Number(Reflect.get(Object(each), 'count')), 0),
  ],
  // The most tens and the most ones on the mat.
  'tens-and-ones': [
    (level) => numberAt(level, 'startTens') * 100 + numberAt(level, 'startOnes'),
    (level) => numberAt(level, 'startOnes') * 100 + numberAt(level, 'startTens'),
  ],
};

/** Activities in one test, which keeps each test well under its time limit on a small runner. */
const PER_TEST = 6;

interface Child {
  readonly band: Band;
  readonly language?: Locale;
  readonly progress: Readonly<Record<string, ActivityProgress>>;
  readonly settings?: Partial<Settings>;
  /** The session seed of each activity, ahead of SEED. */
  readonly seeds?: Readonly<Record<string, number>>;
}

async function openTouch(context: BrowserContext, page: Page, child: Child): Promise<void> {
  const { band, language = 'en', progress, settings, seeds } = child;
  const profile = { id: 'e2e-child', avatarId: 'fox', colorId: 'sky', band } as const;
  const saved = databaseWith({
    ...savedProfiles([profile], profile.id, settings, language),
    [documentNames.progress(profile.id)]: JSON.stringify({ version: 2, activities: progress }),
  });
  await openTouchApp(context, page, saved, `?${testQuery({ seed: SEED, ...(seeds && { seeds }) })}`);
  await expect(language === 'es' ? page.locator('.wk-home') : homeMap(page)).toBeVisible();
}

async function openPhone(context: BrowserContext, page: Page, child: Child): Promise<void> {
  await openTouch(context, page, child);
  await expectFittedPage(page);
}

async function openWindow(_context: BrowserContext, page: Page, child: Child): Promise<void> {
  await openBrowserApp(page, { ...child, seed: SEED });
}

const SCREENS = [
  {
    name: 'iPhone',
    use: { ...DEVICES['iPhone landscape'], hasTouch: true, isMobile: true },
    open: openPhone,
    allow: {},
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
    open: openPhone,
    allow: {},
  },
  // An iPad beside another app, which shrinks the page the most. The floor stops at 96 px there,
  // which is 35 points (src/platform/viewportFit.ts), and a picture shrinks by the same. Keyboards,
  // puzzle trays, and long number lines cannot fit 375 points at any size a finger wants, so this
  // checks the number sentences, whose layouts change with the width.
  {
    name: 'narrow iPad split',
    use: {
      viewport: { width: 375, height: 820 },
      screen: { width: 820, height: 1180 },
      deviceScaleFactor: 2,
      hasTouch: true,
      isMobile: true,
    },
    open: openPhone,
    allow: { targetPoints: 35, picturePoints: 11 },
    only: WITH_EQUATIONS,
  },
  // The desktop window is never smaller.
  {
    name: 'smallest window',
    use: { viewport: { width: 1024, height: 640 } },
    open: openWindow,
    allow: {},
  },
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
      // oxlint-disable-next-line typescript/no-unsafe-assignment -- dynamic import of activity.ts modules discovered from disk
      const found: { default: ActivityDefinition } = await import(file);
      return found.default;
    }),
  );
}

const definitions = (await Promise.all(AREAS.map(definitionsOf))).flat();

interface Round {
  readonly id: string;
  readonly band: Band;
  /** Every difficulty the band plays. */
  readonly difficulties: readonly number[];
  readonly generate: (seed: number, difficulty: number) => unknown;
}

/** One round to play: the difficulty and session seed that show it. */
interface Pick {
  readonly difficulty: number;
  readonly seed: number;
}

/** The rounds activities of a band, over their whole difficulty range. */
function roundsOf(area: string, band: Band): Round[] {
  return definitions.flatMap((definition) => {
    if (definition.area !== area || definition.kind !== 'rounds') return [];
    const range = definition.difficulty[band];
    if (range === undefined) return [];
    const difficulties = Array.from({ length: range.max - range.min + 1 }, (_, index) => range.min + index);
    const generate = (seed: number, difficulty: number) =>
      definition.generateLevel(seed, difficulty, asContentBand(band), asLookBand(band));
    return [{ id: definition.id, band, difficulties, generate }];
  });
}

const found = new Map<string, Pick[]>();

function toLevel(value: unknown): Level {
  if (typeof value !== 'object' || value === null) return {};
  const record: Record<string, unknown> = {};
  for (const key of Object.keys(value)) {
    const field: unknown = Reflect.get(value, key);
    record[key] = field;
  }
  return record;
}

/** The fullest first round of each layout the activity can show at this band. */
function fullestRounds({ id, band, difficulties, generate }: Round): Pick[] {
  const key = `${id} ${band}`;
  let picks = found.get(key);
  if (picks !== undefined) return picks;
  const best = new Map<string, Pick & { readonly size: number }>();
  for (const difficulty of difficulties) {
    for (let seed = 0; seed < SEEDS_SEARCHED; seed++) {
      // The level the child's first round shows for this session seed (roundDraw.ts).
      const level = toLevel(generate(roundSeed(seed, 0), difficulty));
      const layout = [...LAYOUT_FIELDS.map((field) => level[field]), LAYOUTS[id]?.(level)].map(String).join(' ');
      for (const [index, measure] of (MEASURES[id] ?? [everything]).entries()) {
        const slot = `${layout} ${String(index)}`;
        const size = measure(level);
        // Of rounds as full, the hardest.
        if (size >= (best.get(slot)?.size ?? -Infinity)) best.set(slot, { difficulty, seed, size });
      }
    }
  }
  picks = [
    ...new Map([...best.values()].map((pick) => [`${String(pick.difficulty)} ${String(pick.seed)}`, pick])).values(),
  ];
  found.set(key, picks);
  return picks;
}

const progressFor = (visits: readonly (Pick & { readonly id: string })[]) =>
  Object.fromEntries(visits.map(({ id, difficulty }) => [id, { difficulty, recentRounds: [], daysPracticed: [] }]));

const shownIn = (id: string) => `[data-activity="${id}"] .wk-activity-stage :is(button, input, svg, img):visible`;

type Visit = Pick & { readonly id: string };

/**
 * Opens each activity in turn, at the fullest round of each of its layouts, and calls `look` with
 * it asked, and again after each step to the answer.
 */
async function playRounds(
  rounds: readonly Round[],
  page: Page,
  open: (progress: Child['progress'], seeds: Readonly<Record<string, number>>) => Promise<void>,
  look: (visit: Visit, state: string) => Promise<void>,
): Promise<void> {
  const planned = rounds.map((round) => ({ id: round.id, picks: fullestRounds(round) }));
  // The app reads its test seeds as it starts, so an activity with more than one layout needs the
  // app opened again for each more.
  for (let pass = 0; planned.some(({ picks }) => pass < picks.length); pass++) {
    const visits = planned.flatMap(({ id, picks }) => {
      const pick = picks[pass];
      return pick === undefined ? [] : [{ ...pick, id }];
    });
    await open(progressFor(visits), Object.fromEntries(visits.map(({ id, seed }) => [id, seed])));
    for (const visit of visits) {
      await goTo(page, ACTIVITY_PATH(visit.id), shownIn(visit.id));
      await look(visit, 'asked');
      await playToAnswer(page, visit.id, (state) => look(visit, state));
    }
  }
}

/** Collects what is wrong with each activity's layout, before and after an answer. */
async function checkRounds(
  page: Page,
  rounds: readonly Round[],
  open: Parameters<typeof playRounds>[2],
  allow: Allowed = {},
  allowById: Readonly<Record<string, Allowed>> = {},
): Promise<void> {
  const problems: Record<string, string[]> = {};
  await playRounds(rounds, page, open, async ({ id, difficulty, seed }, state) => {
    const wrong = await layoutProblems(page, { ...ALLOWED[id], ...allow, ...allowById[id] });
    if (wrong.length > 0) problems[`${id} at level ${String(difficulty)}, seed ${String(seed)}, ${state}`] = wrong;
  });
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
        const only = 'only' in screen ? screen.only : null;
        const played = roundsOf(area, band).filter(({ id }) => only === null || only.includes(id));
        for (const [index, rounds] of chunks(played).entries()) {
          test(`${area} fits at ${band}, part ${String(index + 1)}`, async ({ context, page }) => {
            await checkRounds(
              page,
              rounds,
              (progress, seeds) => screen.open(context, page, { band, progress, seeds }),
              screen.allow,
            );
          });
        }
      }
    }

    for (const definition of definitions) {
      if (definition.kind !== 'sequence' || 'only' in screen) continue;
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
            const wrong = await layoutProblems(page, { ...ALLOWED[id], ...screen.allow });
            if (wrong.length > 0) problems[`step ${String(step + 1)}`] = wrong;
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
    for (const band of ['band-3-5', 'band-6-8'] as const) {
      for (const [index, rounds] of chunks(roundsOf(area, band)).entries()) {
        test(`${area} fits at ${band} with the words shown, part ${String(index + 1)}`, async ({ context, page }) => {
          await checkRounds(
            page,
            rounds,
            (progress, seeds) => phone.open(context, page, { band, progress, seeds, settings: { captions: true } }),
            { keyPoints: KEY_POINTS_WITH_WORDS },
            ALLOWED_WITH_WORDS,
          );
        });
      }
    }
  }
});

// The oldest with the words shown and the largest text: the least room there is for the rest.
test.describe('iPhone with captions and larger text', () => {
  const [phone] = SCREENS;
  test.use(phone.use);

  for (const area of AREAS) {
    for (const [index, rounds] of chunks(roundsOf(area, 'band-9-12')).entries()) {
      test(`${area} fits at band-9-12 with larger words, part ${String(index + 1)}`, async ({ context, page }) => {
        const settings = { captions: true, textSize: 'larger' } as const;
        await checkRounds(
          page,
          rounds,
          (progress, seeds) => phone.open(context, page, { band: 'band-9-12', progress, seeds, settings }),
          { keyPoints: KEY_POINTS_WITH_WORDS },
          ALLOWED_WITH_WORDS,
        );
      });
    }
  }
});

// Half of an iPad is wide enough to set two cards side by side, and too narrow for a sum over ten.
test.describe('half iPad split with captions', () => {
  test.use({
    viewport: { width: 560, height: 744 },
    screen: { width: 1180, height: 820 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
  });

  test('both cards of the largest sum fit', async ({ context, page }) => {
    const band = 'band-6-8';
    const rounds = roundsOf('early-learning', band).filter(({ id }) => id === 'add-and-subtract');
    const settings = { captions: true };
    await checkRounds(
      page,
      rounds,
      (progress, seeds) => openPhone(context, page, { band, progress, seeds, settings }),
      { targetPoints: 35, picturePoints: 11 },
    );
  });
});

/** Each equation smaller than body text, by what it says and its size in CSS pixels. */
const smallEquations = (page: Page) =>
  page.locator('.wk-activity-stage').evaluate((stage) => {
    const probe = stage.appendChild(document.createElement('span'));
    probe.style.fontSize = 'var(--wk-text-body)';
    const body = parseFloat(getComputedStyle(probe).fontSize);
    probe.remove();
    const equations = [...stage.querySelectorAll('.math-sentence, .math-blank')];
    return {
      seen: equations.length,
      small: equations.flatMap((each) => {
        const size = parseFloat(getComputedStyle(each).fontSize);
        const box = each.getBoundingClientRect();
        const least = Math.min(size, box.height);
        return least < body - 0.1
          ? [`${each.textContent?.trim() ?? ''}: ${least.toFixed(1)} px of ${String(body)}`]
          : [];
      }),
    };
  });

// "Show the words" takes room from the board, and larger text takes more of it. An equation is what
// the child reads to answer, so it never gives up so much that it is smaller than the rest, and
// what is left of the board still fits.
const ROOMY = [
  { name: 'smallest window', use: { viewport: { width: 1024, height: 640 } }, open: openWindow },
  { name: 'iPad', use: { ...DEVICES['iPad landscape'], hasTouch: true, isMobile: true }, open: openTouch },
] as const;

for (const screen of ROOMY) {
  test.describe(`${screen.name} equations with larger words`, () => {
    test.use(screen.use);

    for (const band of ['band-6-8', 'band-9-12'] as const) {
      test(`equations stay at least body size and the board fits at ${band}`, async ({ context, page }) => {
        const settings = { captions: true, textSize: 'larger' } as const;
        const rounds = roundsOf('early-learning', band).filter(({ id }) => WITH_EQUATIONS.includes(id));
        const problems: Record<string, string[]> = {};
        const seen = new Set<string>();
        await playRounds(
          rounds,
          page,
          (progress, seeds) => screen.open(context, page, { band, progress, seeds, settings }),
          async ({ id }, state) => {
            const equations = await smallEquations(page);
            if (equations.seen > 0) seen.add(id);
            const wrong = [...equations.small, ...(await layoutProblems(page, ALLOWED[id]))];
            if (wrong.length > 0) problems[`${id}, ${state}`] = wrong;
          },
        );
        expect([...seen].toSorted()).toEqual(rounds.map(({ id }) => id).toSorted());
        expect(problems).toEqual({});
      });
    }

    test('the longest story and its answers fit', async ({ context, page }) => {
      const band = 'band-9-12';
      const rounds = roundsOf('early-learning', band).filter(({ id }) => id === 'read-and-find-out');
      const settings = { captions: true, textSize: 'larger' } as const;
      await checkRounds(page, rounds, (progress, seeds) =>
        screen.open(context, page, { band, progress, seeds, settings }),
      );
    });
  });
}

/** The smallest text to read, in points on the glass, from Apple's guidance. */
const READING_POINTS = 11;

// What fits can still be too small to use.
test.describe('iPhone reading and counting', () => {
  const [phone] = SCREENS;
  test.use(phone.use);

  const openAt = async (context: BrowserContext, page: Page, id: string) => {
    const round = roundsOf('early-learning', 'band-9-12').find((each) => each.id === id);
    const pick = round && fullestRounds(round)[0];
    if (round === undefined || pick === undefined) throw new Error(`${id} has no rounds at band-9-12.`);
    const { difficulty, seed } = pick;
    const progress = progressFor([{ id, difficulty, seed }]);
    await phone.open(context, page, { band: 'band-9-12', progress, seeds: { [id]: seed } });
    await goTo(page, ACTIVITY_PATH(id), shownIn(id));
    return toLevel(round.generate(roundSeed(seed, 0), difficulty));
  };

  test('a story for ages 9 to 12 and its answers are big enough to read', async ({ context, page }) => {
    await openAt(context, page, 'read-and-find-out');
    await expect(page.locator('.rf-story p').first()).toBeVisible();
    expect(await smallestPoints(page, '.rf-story p', 'font')).toBeGreaterThanOrEqual(READING_POINTS);
    expect(await smallestPoints(page, '.el-choice', 'font')).toBeGreaterThanOrEqual(READING_POINTS);
  });

  test('the rows of things shown after a times table are big enough to count', async ({ context, page }) => {
    const level = await openAt(context, page, 'times-tables');
    let looked = 0;
    await playToAnswer(page, 'times-tables', async () => {
      looked++;
      // The round on screen is the one the seed picked, so every check here plays what it chose.
      await expect(page.locator('.times-array .math-object')).toHaveCount(numberAt(level, 'answer'));
      expect(await smallestPoints(page, '.times-array .math-object', 'width')).toBeGreaterThanOrEqual(COUNTING_POINTS);
    });
    expect(looked).toBeGreaterThan(0);
  });
});

// Spanish Computer skills: one band per activity, hardest level, across fitted phone, iPad,
// 1024x640, and 1920x1080, both plain and with captions plus largest, widest text.
const ES_CS_ACTIVITIES: readonly { readonly id: string; readonly band: Band; readonly difficulty: number }[] =
  definitions
    .filter((definition) => definition.area === 'computer-skills')
    .map((definition) => {
      const band = definition.bands.at(-1) ?? 'band-9-12';
      const difficulty = definition.kind === 'rounds' ? (definition.difficulty[band]?.max ?? 1) : 1;
      return { id: definition.id, band, difficulty };
    });

const ES_SCREENS = [
  { name: 'fitted phone', use: { ...DEVICES['iPhone landscape'], hasTouch: true, isMobile: true }, open: openPhone },
  { name: 'iPad', use: { ...DEVICES['iPad landscape'], hasTouch: true, isMobile: true }, open: openTouch },
  { name: '1024x640', use: { viewport: { width: 1024, height: 640 } }, open: openWindow },
  { name: '1920x1080', use: { viewport: { width: 1920, height: 1080 } }, open: openWindow },
] as const;

for (const screen of ES_SCREENS) {
  test.describe(`Spanish computer-skills on ${screen.name}`, () => {
    test.use(screen.use);

    for (const mode of [
      { name: 'plain', settings: {} },
      {
        name: 'captions and larger wider text',
        settings: { captions: true, textSize: 'larger', letterSpacing: 'wider' },
      },
    ] as const) {
      test(`every computer-skills activity fits (${mode.name})`, async ({ context, page }) => {
        test.setTimeout(120_000);
        const problems: Record<string, string[]> = {};
        for (const band of BANDS) {
          const items = ES_CS_ACTIVITIES.filter((each) => each.band === band);
          if (items.length === 0) continue;
          const progress = Object.fromEntries(
            items.map(({ id, difficulty }) => [
              id,
              { difficulty, recentRounds: [], daysPracticed: [], furthestStep: 0 },
            ]),
          );
          await screen.open(context, page, { band, language: 'es', progress, settings: mode.settings });
          for (const { id } of items) {
            await goTo(page, ACTIVITY_PATH(id), `[data-activity="${id}"]`);
            const steps = page.locator('[data-step]');
            if ((await steps.count()) > 0) await steps.first().click();
            await expect(page.locator(shownIn(id)).first()).toBeVisible();
            const allow: Allowed = {
              ...ALLOWED[id],
              ...(mode.name === 'plain' ? {} : { keyPoints: KEY_POINTS_WITH_WORDS, ...ALLOWED_WITH_WORDS[id] }),
            };
            const wrong = [
              ...(await layoutProblems(page, allow)),
              ...(await midWordBreaks(page, '.wk-activity-stage button, .wk-activity-stage label')).map(
                (word) => `mid-word break: ${word}`,
              ),
            ];
            if (wrong.length > 0) problems[id] = wrong;
          }
        }
        expect(problems).toEqual({});
      });
    }
  });
}
