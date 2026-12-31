import { expect, test, type Page } from '@playwright/test';
import { ACTIVITY_PATH } from '../../src/activityShell/paths.ts';
import { BETWEEN_ROUNDS_MS } from '../../src/activityShell/timing.ts';
import { BANDS, type Band } from '../../src/core/bands.ts';
import { documentNames } from '../../src/core/platform/names.ts';
import type { Puzzle } from '../../src/features/robot-painter/engine/puzzle.ts';
import { TIER_BANDS } from '../../src/features/robot-painter/engine/puzzle.ts';
import { FREE_MODES } from '../../src/features/robot-painter/engine/freeMode.ts';
import {
  DEFINITION_NAMES,
  draft as d,
  toDraft,
  type BlockDraft,
} from '../../src/features/robot-painter/engine/program.ts';
import { buildProgram } from '../../src/features/robot-painter/engine/validate.ts';
import { steps as tier1 } from '../../src/features/robot-painter/activities/robot-first-steps/level.ts';
import { steps as tier2 } from '../../src/features/robot-painter/activities/robot-patterns/level.ts';
import { steps as tier3 } from '../../src/features/robot-painter/activities/robot-inventor/level.ts';
import eventActivity from '../../src/features/robot-painter/activities/robot-events/activity.ts';
import { steps as eventSteps } from '../../src/features/robot-painter/activities/robot-events/level.ts';
import eventLoopsActivity from '../../src/features/robot-painter/activities/robot-event-loops/activity.ts';
import { steps as eventLoopSteps } from '../../src/features/robot-painter/activities/robot-event-loops/level.ts';
import firstIfActivity from '../../src/features/robot-painter/activities/robot-first-if/activity.ts';
import { steps as firstIfSteps } from '../../src/features/robot-painter/activities/robot-first-if/level.ts';
import choiceActivity from '../../src/features/robot-painter/activities/robot-choices/activity.ts';
import { steps as choiceSteps } from '../../src/features/robot-painter/activities/robot-choices/level.ts';
import { settingsDocument } from '../../src/core/storage/schemas.ts';
import { savedProfiles } from '../shell/shellSupport.ts';
import { enterBlocks, type Press } from '../support/robotPainter.ts';
import { databaseWith, expectNoPageScroll, openTouchApp, swipe } from '../support/touchApp.ts';

/**
 * Every robot puzzle, solved by a finger on the touch build at a tablet's size and at a phone
 * held sideways. A tap that lands on something else, or a control that cannot be reached, fails.
 */

const SIZES = { 'a tablet': { width: 1180, height: 820 }, 'a phone held sideways': { width: 844, height: 390 } };

const TIERS = [
  { activity: 'robot-first-steps', puzzles: tier1, band: TIER_BANDS['tier-1'] },
  { activity: 'robot-patterns', puzzles: tier2, band: TIER_BANDS['tier-2'] },
  { activity: 'robot-inventor', puzzles: tier3, band: TIER_BANDS['tier-3'] },
] as const;

const tap: Press = (target) => target.tap();

/** Long enough for any reference solution to run to its end. */
const RUN_MS = 20_000;

/** Puzzles one test solves. Small enough that a busy machine finishes them well inside the time limit. */
const PUZZLES_PER_TEST = 6;

/** Opens the activity. With a `furthestStep` the child has already reached it, so the puzzle picker shows first. */
async function open(
  page: Page,
  context: Parameters<typeof openTouchApp>[0],
  activity: string,
  band: Band,
  furthestStep = 0,
  extraDocs: Record<string, string> = {},
) {
  await page.clock.install();
  const child = { id: 'e2e-child', avatarId: 'fox', colorId: 'sky', band } as const;
  const progress = {
    version: 2,
    activities: furthestStep === 0 ? {} : { [activity]: { recentRounds: [], daysPracticed: [], furthestStep } },
  };
  const app = await openTouchApp(
    context,
    page,
    databaseWith({
      ...savedProfiles([child], child.id),
      [documentNames.progress(child.id)]: JSON.stringify(progress),
      ...extraDocs,
    }),
  );
  await page.evaluate(
    (hash) => {
      window.location.hash = hash;
    },
    `#${ACTIVITY_PATH(activity)}`,
  );
  return app;
}

/** Presses the arrows of a list of moves. */
async function tapArrows(page: Page, blocks: readonly BlockDraft[]): Promise<void> {
  for (const block of blocks) {
    if (block.kind !== 'move') throw new Error(`The arrow pad has no ${block.kind}.`);
    await tap(page.locator(`[data-arrow="${block.direction}"]`));
  }
}

/** Takes every block and every defined block out of the program, so the answer goes in fresh. */
async function emptyProgram(page: Page): Promise<void> {
  const definitions = page.locator('[data-remove-definition]');
  while ((await definitions.count()) > 0) await tap(definitions.first());
  const blocks = page.locator('[data-list="main"] > li > .rp-block > .rp-block-row > .rp-block-button');
  while ((await blocks.count()) > 0) {
    await tap(blocks.first());
    await tap(page.locator('.rp-take-out'));
  }
}

async function enterProgram(page: Page, puzzle: Puzzle): Promise<void> {
  const answer = toDraft(puzzle.solution);
  if ((await page.locator('.rp-screen[data-layout="plan"]').count()) > 0) {
    const placed = page.locator('.rp-plan-block');
    while ((await placed.count()) > 0) await tap(placed.first());
    await tapArrows(page, answer.blocks);
    return;
  }
  await emptyProgram(page);
  const listOf = new Map<string, string>();
  for (const { name } of answer.definitions) {
    await tap(page.locator('[data-tool="define"]'));
    await tap(page.locator(`[data-name="${name}"]`));
    const list = await page.locator(`[data-definition="${name}"] [data-list]`).first().getAttribute('data-list');
    if (list === null) throw new Error(`No list for ${name}.`);
    listOf.set(name, list);
  }
  for (const { name, body } of answer.definitions) {
    await enterBlocks(page, puzzle.toolbox, puzzle.solution, listOf.get(name) ?? '', body, tap);
  }
  await enterBlocks(page, puzzle.toolbox, puzzle.solution, 'main', answer.blocks, tap);
}

async function reorderOrderPuzzle(page: Page, puzzle: Puzzle): Promise<void> {
  const layout = await page.locator('.rp-screen').getAttribute('data-layout');
  const wanted = toDraft(puzzle.solution).blocks.map((block) => JSON.stringify(block));
  const current = toDraft(puzzle.startingProgram ?? buildProgram([])).blocks.map((block) => JSON.stringify(block));
  if (layout === 'plan') {
    for (let i = 0; i < wanted.length; i++) {
      if (current[i] === wanted[i]) continue;
      const j = current.indexOf(wanted[i] ?? '', i + 1);
      if (j < 0) throw new Error(`Cannot find wanted block ${String(wanted[i])} in ${puzzle.id}`);
      await tap(page.locator(`[data-order-slot="${String(j)}"] .rp-plan-block`));
      await tap(page.locator(`[data-order-slot="${String(i)}"]`));
      const tmp = current[i];
      current[i] = current[j] ?? '';
      current[j] = tmp ?? '';
    }
    return;
  }
  const blockIds = await page
    .locator('[data-list="main"] > li > .rp-block')
    .evaluateAll((els) => els.map((el) => el.getAttribute('data-block-id') ?? ''));
  const entries = blockIds.map((id, idx) => ({ id, sig: current[idx] ?? '' }));
  for (let i = 0; i < wanted.length; i++) {
    if (entries[i]?.sig === wanted[i]) continue;
    const j = entries.findIndex((entry, idx) => idx > i && entry.sig === wanted[i]);
    if (j < 0) throw new Error(`Cannot find block ${String(wanted[i])} in ${puzzle.id}`);
    const moving = entries.splice(j, 1)[0];
    if (moving === undefined) continue;
    await tap(page.locator(`[data-block-id="${moving.id}"] > .rp-block-row > .rp-block-button`));
    await tap(page.locator(`[data-gap="main:${String(i)}"]`));
    entries.splice(i, 0, moving);
  }
}

async function solve(page: Page, puzzle: Puzzle): Promise<void> {
  const screen = page.locator(`.rp-screen[data-puzzle="${puzzle.id}"]`);
  await expect(screen).toBeVisible();
  if ((await screen.getAttribute('data-layout')) === 'direct') {
    await tapArrows(page, toDraft(puzzle.solution).blocks);
  } else if (puzzle.kind === 'predict') {
    await tap(page.locator('[data-predict-correct="true"]'));
    await tap(page.locator('[data-control="go"]'));
    await page.clock.runFor(RUN_MS);
  } else if (puzzle.kind === 'order') {
    await reorderOrderPuzzle(page, puzzle);
    await tap(page.locator('[data-control="go"]'));
    await page.clock.runFor(RUN_MS);
  } else {
    await enterProgram(page, puzzle);
    await tap(page.locator('[data-control="go"]'));
    await page.clock.runFor(RUN_MS);
  }
  await expect(screen).toHaveAttribute('data-solved', 'true');
  await expectNoPageScroll(page);
}

/** The middle of an element, in the coordinates a touch is sent in. */
async function middleOf(page: Page, selector: string) {
  const box = await page.locator(selector).boundingBox();
  if (box === null) throw new Error(`${selector} is not on screen.`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test.describe('a phone held sideways', () => {
  const size = SIZES['a phone held sideways'];
  test.use({ viewport: size, screen: size, hasTouch: true, isMobile: true });

  const SCREENS = [
    ...BANDS.map((band) => ({ activity: 'robot-free-draw', band })),
    { activity: 'robot-first-steps', band: 'band-3-5' },
    { activity: 'robot-first-steps', band: 'band-6-8' },
    { activity: 'robot-patterns', band: 'band-6-8' },
    { activity: 'robot-inventor', band: 'band-9-12' },
    { activity: 'robot-first-if', band: 'band-6-8' },
    { activity: 'robot-event-loops', band: 'band-9-12' },
  ] as const;
  for (const { activity, band } of SCREENS) {
    test(`the paper has room and every control shows in ${activity} at ${band}`, async ({ context, page }) => {
      await open(page, context, activity, band);
      const paper = page.locator('.rp-paper-sheet').first();
      await expect(paper.or(page.locator('[data-step]').first())).toBeVisible();
      if ((await paper.count()) === 0) await tap(page.locator('[data-step]:not([disabled])').first());
      await expect(paper).toBeVisible();
      const box = await paper.boundingBox();
      expect((box?.height ?? 0) / (await page.evaluate(() => innerHeight))).toBeGreaterThan(0.35);
      const controls = page.locator('.rp-controls button');
      for (const control of await controls.all()) await expect(control).toBeInViewport({ ratio: 1 });
    });
  }

  test('shows every block of a puzzle, and a finger drags one any way', async ({ context, page }) => {
    const app = await open(page, context, 'robot-free-draw', 'band-6-8');
    const toolbox = page.locator('.rp-toolbox');
    await expect(toolbox).toBeVisible();
    expect(await toolbox.evaluate((element) => element.scrollHeight - element.clientHeight)).toBeLessThanOrEqual(1);
    await swipe(
      page,
      await middleOf(page, '[data-tool="color-black"]'),
      await middleOf(page, '[data-end-slot="main"]'),
    );
    await expect(page.locator('.rp-program .rp-block')).toHaveCount(1);
    expect(app).toEqual({ outside: [], errors: [] });
  });

  test('scrolls with a swipe when defined blocks no longer fit, adding none', async ({ context, page }) => {
    const app = await open(page, context, 'robot-free-draw', 'band-9-12');
    for (const name of DEFINITION_NAMES) {
      await tap(page.locator('[data-tool="define"]'));
      await tap(page.locator(`[data-name="${name}"]`));
    }
    const toolbox = page.locator('.rp-toolbox');
    // Defining blocks may have scrolled the list to show a button that was pressed.
    await toolbox.evaluate((element) => element.scrollTo(0, 0));
    const from = await middleOf(page, '[data-tool="repeat"]');
    await swipe(page, from, { x: from.x, y: from.y - 120 });
    await expect.poll(() => toolbox.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    await expect(page.locator('[data-list="main"] > li > .rp-block')).toHaveCount(0);
    expect(app).toEqual({ outside: [], errors: [] });
  });
});

test.describe('a program on a tablet', () => {
  const size = SIZES['a tablet'];
  test.use({ viewport: size, screen: size, hasTouch: true, isMobile: true });

  test('is still there after painting it and after the app starts again', async ({ context, page }) => {
    const app = await open(page, context, 'robot-free-draw', 'band-6-8');
    const blocks = page.locator('[data-list="main"] > li > .rp-block');
    await enterBlocks(page, FREE_MODES['band-6-8'].toolbox, buildProgram([]), 'main', [d.right(), d.up()], tap);
    await tap(page.locator('[data-control="go"]'));
    await page.clock.runFor(RUN_MS);
    await tap(page.locator('[data-control="paint-it"]'));
    await expect(page.locator('canvas[data-layer="paint"]')).toBeVisible();

    await page.reload();
    await page.evaluate(
      (hash) => {
        window.location.hash = hash;
      },
      `#${ACTIVITY_PATH('robot-free-draw')}`,
    );
    await expect(blocks).toHaveCount(2);
    await expect(page.locator('.rp-paper')).toHaveAttribute('data-lines', '2');
    expect(app).toEqual({ outside: [], errors: [] });
  });

  test('keeps a block dragged from the toolbox visible over the program without a horizontal scrollbar', async ({
    context,
    page,
  }) => {
    const app = await open(page, context, 'robot-free-draw', 'band-6-8');
    const toolbox = page.locator('.rp-toolbox');
    const program = page.locator('.rp-program');
    await expect(toolbox).toBeVisible();
    const from = await middleOf(page, '[data-tool="move-up"]');
    const programBox = await program.boundingBox();
    const toolboxBox = await toolbox.boundingBox();
    if (programBox === null || toolboxBox === null) throw new Error('Expected toolbox and program boxes');
    const overProgram = { x: programBox.x + programBox.width / 2, y: programBox.y + programBox.height / 2 };

    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(overProgram.x, overProgram.y, { steps: 6 });

    const ghost = page.locator('[data-carry-ghost="tool:move-up"]');
    await expect(ghost).toBeVisible();
    const ghostBox = await ghost.boundingBox();
    if (ghostBox === null) throw new Error('Expected carry ghost bounding box');
    expect(ghostBox.x + ghostBox.width / 2).toBeGreaterThan(toolboxBox.x + toolboxBox.width);
    expect(ghostBox.x).toBeGreaterThanOrEqual(0);
    expect(ghostBox.y).toBeGreaterThanOrEqual(0);
    const clipInfo = await ghost.evaluate((element) => {
      const style = getComputedStyle(element);
      let clipped = false;
      for (let node = element.parentElement; node !== null; node = node.parentElement) {
        const parentStyle = getComputedStyle(node);
        if (parentStyle.overflowX !== 'visible' || parentStyle.overflowY !== 'visible') {
          clipped = true;
          break;
        }
      }
      return { position: style.position, opacity: Number(style.opacity), zIndex: Number(style.zIndex), clipped };
    });
    expect(clipInfo.position).toBe('fixed');
    expect(clipInfo.opacity).toBeGreaterThan(0);
    expect(clipInfo.zIndex).toBeGreaterThan(0);
    expect(clipInfo.clipped).toBe(false);
    expect(await toolbox.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(1);

    await page.mouse.up();
    await expect(ghost).toHaveCount(0);
    expect(app).toEqual({ outside: [], errors: [] });
  });
});

for (const [device, size] of Object.entries(SIZES)) {
  test.describe(`on ${device}`, () => {
    test.use({ viewport: size, screen: size, hasTouch: true, isMobile: true });

    for (const { activity, puzzles, band } of TIERS) {
      for (let start = 0; start < puzzles.length; start += PUZZLES_PER_TEST) {
        const group = puzzles.slice(start, start + PUZZLES_PER_TEST);
        const range = `${String(start + 1)} to ${String(start + group.length)} of ${String(puzzles.length)}`;
        test(`a finger solves puzzles ${range} of ${activity}`, async ({ context, page }) => {
          test.slow();
          const app = await open(page, context, activity, band, start);
          if (start > 0) await tap(page.locator(`[data-step="${String(start)}"]`));
          for (const [index, puzzle] of group.entries()) {
            await solve(page, puzzle);
            if (index === group.length - 1) break;
            await tap(page.locator('[data-choice="next"]'));
            await page.clock.runFor(BETWEEN_ROUNDS_MS);
          }
          expect(app).toEqual({ outside: [], errors: [] });
        });
      }
    }
  });
}

const LARGE_TEXT_SIZES = [
  { name: '1024x640', width: 1024, height: 640, isMobile: false, hasTouch: false },
  { name: '667x375', width: 667, height: 375, isMobile: true, hasTouch: true },
] as const;

const LARGE_TEXT_SETTINGS = {
  [documentNames.settings('e2e-child')]: JSON.stringify({
    ...settingsDocument.defaults(),
    textSize: 'larger',
    letterSpacing: 'wider',
  }),
};

async function expectAllControlsAndPapersOnScreen(page: Page, label: string): Promise<void> {
  await expectNoPageScroll(page);
  const report = await page.evaluate(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const issues: string[] = [];
    const papers = [...document.querySelectorAll('.rp-paper-sheet')];
    if (papers.length === 0) issues.push('no .rp-paper-sheet rendered');
    for (const [index, paper] of papers.entries()) {
      const r = paper.getBoundingClientRect();
      if (r.width < 120 || r.height < 80) {
        issues.push(`paper[${String(index)}] too small: ${Math.round(r.width)}x${Math.round(r.height)}`);
      }
      if (r.left < -1 || r.top < -1 || r.right > vw + 1 || r.bottom > vh + 1) {
        issues.push(
          `paper[${String(index)}] clipped: (${Math.round(r.left)},${Math.round(r.top)})..(${Math.round(r.right)},${Math.round(r.bottom)}) in ${vw}x${vh}`,
        );
      }
    }
    const buttons = [...document.querySelectorAll('button')].filter((btn) => {
      const style = getComputedStyle(btn);
      if (style.display === 'none' || style.visibility === 'hidden') return false;
      const r = btn.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
    for (const btn of buttons) {
      const r = btn.getBoundingClientRect();
      // Allow buttons inside intentionally scrollable lists only if they can be reached — here check direct clipped buttons.
      const inScroll = btn.closest('.rp-toolbox, .rp-program-scroll') !== null;
      if (inScroll) continue;
      if (r.left < -1 || r.top < -1 || r.right > vw + 1 || r.bottom > vh + 1) {
        const name = btn.getAttribute('aria-label') ?? btn.getAttribute('data-control') ?? btn.textContent ?? 'button';
        issues.push(
          `button "${name.trim()}" clipped: (${Math.round(r.left)},${Math.round(r.top)})..(${Math.round(r.right)},${Math.round(r.bottom)}) in ${vw}x${vh}`,
        );
      }
    }
    return issues;
  });
  expect(report, label).toEqual([]);
}

for (const size of LARGE_TEXT_SIZES) {
  test.describe(`Events and Choices with largest text and wide spacing at ${size.name}`, () => {
    test.use({
      viewport: { width: size.width, height: size.height },
      screen: { width: size.width, height: size.height },
      hasTouch: size.hasTouch,
      isMobile: size.isMobile,
    });

    for (const band of eventActivity.bands) {
      test(`every step of robot-events fits in ${band}`, async ({ context, page }) => {
        const app = await open(page, context, eventActivity.id, band, eventSteps.length - 1, LARGE_TEXT_SETTINGS);
        for (const [index, puzzle] of eventSteps.entries()) {
          if (index > 0) {
            await expect(page).toHaveURL(/\/area\//);
            await page.evaluate(
              (hash) => {
                window.location.hash = hash;
              },
              `#${ACTIVITY_PATH(eventActivity.id)}`,
            );
          }
          const tile = page.locator(`[data-step="${String(index)}"]`);
          await expect(tile).toBeVisible();
          await tile.click();
          await expect(page.locator(`.re-screen[data-puzzle="${puzzle.id}"]`)).toBeVisible();
          await expectAllControlsAndPapersOnScreen(
            page,
            `robot-events ${band} step ${String(index + 1)} (${puzzle.id})`,
          );
          const shotsDir = process.env['WKC_SAVE_SHOTS_DIR'];
          if (shotsDir !== undefined && (index === 0 || index === 5)) {
            await page.screenshot({ path: `${shotsDir}/events-${band}-step${String(index + 1)}-${size.name}.png` });
          }
          if (index === 0 || index === 5) {
            for (const trigger of puzzle.fireOrder) {
              const missing = puzzle.solution[trigger].slice(puzzle.starting[trigger].length);
              if (missing.length > 0) {
                await page.locator(`[data-tab="${trigger}"]`).click();
                for (const block of missing) {
                  if (block.kind === 'move') await page.locator(`[data-arrow="${block.direction}"]`).click();
                  else if (block.kind === 'color') await page.locator(`[data-color="${block.color}"]`).click();
                }
              }
            }
            for (const trigger of puzzle.fireOrder) {
              await page.locator(`[data-fire="${trigger}"]`).click();
            }
            await expect(page.locator('.re-screen')).toHaveAttribute('data-solved', 'true');
            await expectAllControlsAndPapersOnScreen(
              page,
              `robot-events ${band} step ${String(index + 1)} (${puzzle.id}) solved`,
            );
            if (shotsDir !== undefined) {
              await page.screenshot({
                path: `${shotsDir}/events-${band}-step${String(index + 1)}-${size.name}-solved.png`,
              });
            }
          }
          await page.locator('[data-control="exit"], .wk-exit, button[aria-label="Go back"]').first().click();
          await expect(page.locator(`.re-screen[data-puzzle="${puzzle.id}"]`)).toHaveCount(0);
        }
        expect(app).toEqual({ outside: [], errors: [] });
      });
    }

    for (const band of choiceActivity.bands) {
      test(`every step of robot-choices fits in ${band}`, async ({ context, page }) => {
        const app = await open(page, context, choiceActivity.id, band, choiceSteps.length - 1, LARGE_TEXT_SETTINGS);
        for (const [index, puzzle] of choiceSteps.entries()) {
          if (index > 0) {
            await expect(page).toHaveURL(/\/area\//);
            await page.evaluate(
              (hash) => {
                window.location.hash = hash;
              },
              `#${ACTIVITY_PATH(choiceActivity.id)}`,
            );
          }
          const tile = page.locator(`[data-step="${String(index)}"]`);
          await expect(tile).toBeVisible();
          await tile.click();
          await expect(page.locator(`.rc-screen[data-puzzle="${puzzle.id}"]`)).toBeVisible();
          await expectAllControlsAndPapersOnScreen(
            page,
            `robot-choices ${band} step ${String(index + 1)} (${puzzle.id})`,
          );
          const shotsDir = process.env['WKC_SAVE_SHOTS_DIR'];
          if (shotsDir !== undefined && (index === 0 || index === 5)) {
            await page.screenshot({ path: `${shotsDir}/choices-${band}-step${String(index + 1)}-${size.name}.png` });
          }
          await page.locator('[data-control="exit"], .wk-exit, button[aria-label="Go back"]').first().click();
          await expect(page.locator(`.rc-screen[data-puzzle="${puzzle.id}"]`)).toHaveCount(0);
        }
        expect(app).toEqual({ outside: [], errors: [] });
      });
    }

    for (const band of firstIfActivity.bands) {
      test(`every step of robot-first-if fits in ${band}`, async ({ context, page }) => {
        const app = await open(page, context, firstIfActivity.id, band, firstIfSteps.length - 1, LARGE_TEXT_SETTINGS);
        for (const [index, puzzle] of firstIfSteps.entries()) {
          if (index > 0) {
            await expect(page).toHaveURL(/\/area\//);
            await page.evaluate(
              (hash) => {
                window.location.hash = hash;
              },
              `#${ACTIVITY_PATH(firstIfActivity.id)}`,
            );
          }
          const tile = page.locator(`[data-step="${String(index)}"]`);
          await expect(tile).toBeVisible();
          await tile.click();
          await expect(page.locator(`.rc-screen[data-puzzle="${puzzle.id}"]`)).toBeVisible();
          await expectAllControlsAndPapersOnScreen(
            page,
            `robot-first-if ${band} step ${String(index + 1)} (${puzzle.id})`,
          );
          await page.locator('[data-control="exit"], .wk-exit, button[aria-label="Go back"]').first().click();
          await expect(page.locator(`.rc-screen[data-puzzle="${puzzle.id}"]`)).toHaveCount(0);
        }
        expect(app).toEqual({ outside: [], errors: [] });
      });
    }

    for (const band of eventLoopsActivity.bands) {
      test(`every step of robot-event-loops fits in ${band}`, async ({ context, page }) => {
        const app = await open(
          page,
          context,
          eventLoopsActivity.id,
          band,
          eventLoopSteps.length - 1,
          LARGE_TEXT_SETTINGS,
        );
        for (const [index, puzzle] of eventLoopSteps.entries()) {
          if (index > 0) {
            await expect(page).toHaveURL(/\/area\//);
            await page.evaluate(
              (hash) => {
                window.location.hash = hash;
              },
              `#${ACTIVITY_PATH(eventLoopsActivity.id)}`,
            );
          }
          const tile = page.locator(`[data-step="${String(index)}"]`);
          await expect(tile).toBeVisible();
          await tile.click();
          await expect(page.locator(`.rel-screen[data-puzzle="${puzzle.id}"]`)).toBeVisible();
          await expectAllControlsAndPapersOnScreen(
            page,
            `robot-event-loops ${band} step ${String(index + 1)} (${puzzle.id})`,
          );
          await page.locator('[data-control="exit"], .wk-exit, button[aria-label="Go back"]').first().click();
          await expect(page.locator(`.rel-screen[data-puzzle="${puzzle.id}"]`)).toHaveCount(0);
        }
        expect(app).toEqual({ outside: [], errors: [] });
      });
    }
  });
}
