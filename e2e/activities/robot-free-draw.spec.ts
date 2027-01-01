import { expect, test, type Page } from '@playwright/test';
import type { Band } from '../../src/core/bands.ts';
import activity from '../../src/features/robot-painter/activities/robot-free-draw/activity.ts';
import { generateLevel } from '../../src/features/robot-painter/activities/robot-free-draw/level.ts';
import { PEN_COLOR_VALUES } from '../../src/features/robot-painter/engine/colors.ts';
import { toPaintPicture } from '../../src/features/robot-painter/engine/drawing.ts';
import { runProgram } from '../../src/features/robot-painter/engine/interpreter.ts';
import { draft as d, type BlockDraft } from '../../src/features/robot-painter/engine/program.ts';
import { buildProgram } from '../../src/features/robot-painter/engine/validate.ts';
import { strings } from '../../src/features/robot-painter/strings.ts';
import { stepPause } from '../../src/features/robot-painter/timing.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { BETWEEN_ROUNDS_MS, IDLE_CHECK_MS } from '../../src/activityShell/timing.ts';
import { strings as closingStrings } from '../../src/app/closing/strings.ts';
import { advanceClock } from '../support/clock.ts';
import {
  expectInstructionSpoken,
  forEachBand,
  kitTime,
  REVIEW_SIZES,
  saveBandScreenshot,
} from '../support/activity.ts';
import type { LaunchedApp } from '../support/launchApp.ts';
import { enterBlocks, expectTargetsFit, openRobot, playRun, settleRobot } from '../support/robotPainter.ts';

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

/** What each band draws: a corner in two colors, with blocks that band's toolbox has. */
function drawingFor(band: Band): BlockDraft[] {
  if (band === 'band-9-12') return [d.forward(3), d.turnRight(90), d.color('red'), d.forward(4)];
  // The middle band starts in the bottom left corner, so the corner goes up.
  if (band === 'band-6-8') return [d.right(), d.right(), d.color('red'), d.up()];
  return [d.right(), d.right(), d.color('red'), d.down()];
}

/** Draws with real clicks: arrows and colors at once for the youngest, a program and go for the rest. */
async function draw(page: Page, band: Band, blocks: readonly BlockDraft[]): Promise<void> {
  const mode = generateLevel(0, band);
  if (mode.style === 'direct') {
    for (const block of blocks) {
      if (block.kind === 'move') await page.locator(`[data-arrow="${block.direction}"]`).click();
      else if (block.kind === 'color') await page.locator(`[data-color="${block.color}"]`).click();
      else throw new Error('The youngest children draw with arrows and colors');
    }
    await settleRobot(page);
    return;
  }
  await enterBlocks(page, mode.toolbox, buildProgram([]), 'main', blocks);
  await page.locator('[data-control="go"]').click();
  await playRun(page, buildProgram(blocks), mode.world, band);
}

/** The RGB of a document pixel on the paint studio's canvas. */
async function studioPixel(page: Page, x: number, y: number): Promise<number[]> {
  return page.evaluate(
    ({ px, py }) => {
      const canvas = document.querySelector<HTMLCanvasElement>('canvas[data-layer="paint"]');
      const data = canvas?.getContext('2d')?.getImageData(px, py, 1, 1).data;
      return data === undefined ? [] : [...data].slice(0, 3);
    },
    { px: Math.round(x), py: Math.round(y) },
  );
}

forEachBand(activity.bands, (band) => {
  test('draws a picture, and "paint it" opens the paint studio with those lines', async () => {
    const mode = generateLevel(0, band);
    const blocks = drawingFor(band);
    launched = await openRobot({ activity: activity.id, band });
    const { page } = launched;
    await expectInstructionSpoken(page, mode.style === 'direct' ? strings.doFreeDirect : strings.doFreeBuild);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);

    await draw(page, band, blocks);
    const run = runProgram(buildProgram(blocks), mode.world);
    await expect(page.locator('.rp-paper')).toHaveAttribute('data-lines', String(run.segments.length));
    await saveBandScreenshot(page, band, activity.id, 'drawn');
    await expectAccessible(page);

    await page.locator('[data-control="paint-it"]').click();
    await expect(page.locator('canvas[data-layer="paint"]')).toBeVisible();
    // Each line lands on the studio's paper in its own pen color, at the middle of where it belongs.
    const picture = toPaintPicture(run.segments, mode.world.canvas);
    for (const line of picture.lines) {
      const middle = { x: (line.from.x + line.to.x) / 2, y: (line.from.y + line.to.y) / 2 };
      await expect
        .poll(() => studioPixel(page, middle.x, middle.y))
        .toEqual([line.color.r, line.color.g, line.color.b]);
    }
    expect(new Set(picture.lines.map((line) => line.color))).toEqual(
      new Set([PEN_COLOR_VALUES.blue, PEN_COLOR_VALUES.red]),
    );
  });

  test('fits the screen at every review size', async () => {
    for (const size of REVIEW_SIZES) {
      launched = await openRobot({ activity: activity.id, band, size });
      await expectTargetsFit(launched.page, band, size);
      await saveBandScreenshot(launched.page, band, activity.id, `${String(size.width)}x${String(size.height)}`);
      await launched.close();
      launched = undefined;
    }
  });
});

test.describe('band-6-8', () => {
  test('@click-to-place moves the up arrow first, and the robot draws the other corner', async () => {
    const band = 'band-6-8';
    const mode = generateLevel(0, band);
    launched = await openRobot({ activity: activity.id, band });
    const { page } = launched;
    await enterBlocks(page, mode.toolbox, buildProgram([]), 'main', [d.right(), d.up()]);
    const placed = page.locator('[data-list="main"] > li > .rp-block');
    const up = String(await placed.last().getAttribute('data-block-id'));
    await page.locator(`[data-block-id="${up}"] .rp-block-button`).click();
    await page.locator('[data-gap="main:0"]').click();
    await expect(placed.first()).toHaveAttribute('data-block-id', up);

    const reordered = buildProgram([d.up(), d.right()]);
    await page.locator('[data-control="go"]').click();
    await playRun(page, reordered, mode.world, band);
    // The first line now goes up from the start.
    const first = page.locator('.rp-drawing line').first();
    await expect(first).toHaveAttribute('x1', String(mode.world.start.x));
    await expect(first).toHaveAttribute('x2', String(mode.world.start.x));
    await expect(first).toHaveAttribute('y2', String(mode.world.start.y - 1));
  });
});

test.describe('band-9-12 new blocks and event trigger', () => {
  test('uses repeat-until, if-else, and the press event trigger in free drawing', async () => {
    const band = 'band-9-12';
    const mode = generateLevel(0, band);
    launched = await openRobot({ activity: activity.id, band });
    const { page } = launched;

    // Build a repeat-until-edge loop with if-else inside main (1-step moves stop cleanly at the top edge).
    const prog = [d.repeatUntil('edge-ahead', [d.ifElse('edge-ahead', [d.turnRight(90)], [d.forward(1)])])];
    await enterBlocks(page, mode.toolbox, buildProgram([]), 'main', prog);

    // Add an event trigger and place a red turn + forward in it.
    const eventBlocks = [d.color('red'), d.turnRight(90), d.forward(3)];
    await page.locator('[data-tool="event-trigger"]').click();
    await expect(page.locator('[data-event-section]')).toBeVisible();
    await enterBlocks(page, mode.toolbox, buildProgram([]), 'event', eventBlocks);
    await saveBandScreenshot(page, band, activity.id, 'new-blocks');
    await expectAccessible(page);

    await page.locator('[data-control="go"]').click();
    await playRun(page, buildProgram(prog), mode.world, band);
    const linesAfterGo = Number(await page.locator('.rp-paper').getAttribute('data-lines'));
    expect(linesAfterGo).toBe(7);

    await page.locator('[data-control="fire-event"]').click();
    const afterGoRobot = runProgram(buildProgram(prog), mode.world).robot;
    await playRun(page, buildProgram(eventBlocks), { ...mode.world, start: afterGoRobot }, band);
    const linesAfterEvent = Number(await page.locator('.rp-paper').getAttribute('data-lines'));
    expect(linesAfterEvent).toBe(linesAfterGo + 1);
  });
});

test.describe('the session length', () => {
  const LIMIT_MINUTES = 15;

  test('keeps drawing before the limit, and closes calmly after the next move once it is reached', async () => {
    const band = 'band-3-5';
    launched = await openRobot({ activity: activity.id, band, sessionMinutes: LIMIT_MINUTES });
    const { page } = launched;
    const closing = page.getByRole('heading', { level: 1, name: closingStrings.heading.text });
    const right = page.locator('[data-arrow="right"]');
    // A minute short of the limit, a move leaves the child drawing.
    await advanceClock(page, (LIMIT_MINUTES - 1) * 60_000);
    await right.click();
    await settleRobot(page);
    await kitTime(page).advance(BETWEEN_ROUNDS_MS);
    await expect(page.locator('.rp-paper')).toHaveAttribute('data-lines', '1');
    await expect(closing).toBeHidden();

    // Past the limit, the next move still shows, and then the closing screen comes.
    await advanceClock(page, 60_000);
    await right.click();
    await expect(page.locator('.rp-paper')).toHaveAttribute('data-lines', '2');
    await kitTime(page).advance(BETWEEN_ROUNDS_MS);
    await expect(closing).toBeVisible();
  });

  test('never closes part way through a run; the closing screen waits for the program to end', async () => {
    const band = 'band-6-8';
    const mode = generateLevel(0, band);
    launched = await openRobot({ activity: activity.id, band, sessionMinutes: LIMIT_MINUTES });
    const { page } = launched;
    const closing = page.getByRole('heading', { level: 1, name: closingStrings.heading.text });
    const blocks = [d.right(), d.right(), d.up()];
    await enterBlocks(page, mode.toolbox, buildProgram([]), 'main', blocks);
    await advanceClock(page, LIMIT_MINUTES * 60_000);
    // "One step" leaves the run part way. The child then stops, long past the shell's own wait
    // for a quiet moment, and the run is still theirs to finish.
    await page.locator('[data-control="step"]').click();
    await kitTime(page).advance(IDLE_CHECK_MS * 2 + BETWEEN_ROUNDS_MS);
    await expect(page.locator('.rp-paper')).toHaveAttribute('data-lines', '1');
    await expect(closing).toBeHidden();

    await page.locator('[data-control="go"]').click();
    await expect(page.locator('.rp-paper')).toHaveAttribute('data-lines', '2');
    await expect(closing).toBeHidden();
    // Step exactly the rest of the run: "one step" took the first step, "go" shows the second at
    // once, and each later step, the end among them, comes after a pause.
    const program = buildProgram(blocks);
    const { steps } = runProgram(program, mode.world);
    for (let step = 1; step < steps; step++) await kitTime(page).advance(stepPause(steps, band));
    // The run's hold lets go after the screen shows the end, at a time the test does not control.
    // The stage resting says the shell has started its pause, so the clock can step through it.
    await expect(page.locator('.wk-activity-stage')).toHaveAttribute('data-resting', 'true');
    await expect(closing).toBeHidden();
    await kitTime(page).advance(BETWEEN_ROUNDS_MS);
    await expect(closing).toBeVisible();
  });
});

test('Make one for someone in Robot drawing checks, saves, and lets someone match the picture', async () => {
  launched = await openRobot({ activity: activity.id, band: 'band-6-8' });
  const { page } = launched;
  await page.locator('[data-deeper-mode="make"]').click();
  await expect(page.locator('[data-make-phase="build"]')).toBeVisible();

  await page.locator('[data-maker-dir="up"]').click();
  await page.locator('[data-maker-dir="right"]').click();
  await page.locator('[data-make-check="true"]').click();
  await expect(page.locator('[data-make-phase="handoff"]')).toBeVisible();
  await saveBandScreenshot(page, 'band-6-8', `${activity.id}-make`);
  await expectAccessible(page);

  await page.locator('[data-make-play="true"]').click();
  await page.locator('[data-play-dir="up"]').click();
  await page.locator('[data-play-dir="right"]').click();
  await page.locator('[data-play-check="true"]').click();
  await expect(page.locator('[data-make-solved="true"]')).toBeVisible();
});
