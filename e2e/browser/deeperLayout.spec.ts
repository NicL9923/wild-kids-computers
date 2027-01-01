import { expect, test, type Page } from '@playwright/test';
import { ACTIVITY_PATH } from '../../src/activityShell/paths.ts';
import type { SavedGridMazesState } from '../../src/core/activityKit/deeper/gridMaze.ts';
import type { Band } from '../../src/core/bands.ts';
import { documentNames } from '../../src/core/platform/names.ts';
import { settingsDocument } from '../../src/core/storage/schemas.ts';
import type { RobotWork } from '../../src/features/robot-painter/savedWork.ts';
import { savedProfiles } from '../shell/shellSupport.ts';
import { layoutProblems } from '../support/phoneLayout.ts';
import { databaseWith, expectNoPageScroll, openTouchApp } from '../support/touchApp.ts';

const CHILD_ID = 'e2e-child';

const VIEWPORTS = [
  { name: '667x375', width: 667, height: 375, isMobile: true, hasTouch: true },
  { name: '844x390', width: 844, height: 390, isMobile: true, hasTouch: true },
  { name: '1024x640', width: 1024, height: 640, isMobile: false, hasTouch: false },
  { name: '1280x800', width: 1280, height: 800, isMobile: false, hasTouch: false },
] as const;

const COUNTS = [0, 1, 3, 6, 12] as const;

function mazeStateWith(count: number): SavedGridMazesState {
  return {
    puzzles: Array.from({ length: count }, (_, i) => ({
      id: `maze-${String(i + 1)}`,
      createdAt: 1_700_000_000_000 + i,
      puzzle: {
        columns: 5,
        rows: 4,
        walls: ['1,0', '2,2'],
        critter: 'rabbit',
        snack: 'carrot',
      },
    })),
  };
}

function robotWorkWith(count: number): RobotWork {
  return {
    programs: {},
    walks: {},
    customPuzzles: {
      puzzles: Array.from({ length: count }, (_, i) => ({
        id: `robot-${String(i + 1)}`,
        createdAt: 1_700_000_000_000 + i,
        puzzle: {
          steps: ['up', 'right', 'down'],
        },
      })),
    },
  };
}

async function expectMakeModeFits(page: Page, label: string, shotPath?: string): Promise<void> {
  await expectNoPageScroll(page);
  const problems = await layoutProblems(page);
  // Also ensure nothing inside the stage overlaps the shell top bar (instruction / exit / mute).
  const barOverlap = await page.evaluate(() => {
    const bar = document.querySelector('.wk-screen-bar');
    const stage = document.querySelector('.wk-activity-stage');
    if (bar === null || stage === null) return ['missing bar or stage'];
    const barRect = bar.getBoundingClientRect();
    const hits: string[] = [];
    for (const el of stage.querySelectorAll('button, output, section')) {
      if (el.closest('[data-off="true"]') !== null) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.top < barRect.bottom - 1) {
        hits.push(
          `${el.className || el.tagName} overlaps top bar (${Math.round(r.top)} < ${Math.round(barRect.bottom)})`,
        );
      }
    }
    return hits;
  });
  if (shotPath !== undefined) {
    await page.screenshot({ path: shotPath });
  }
  expect([...problems, ...barOverlap], label).toEqual([]);
}

async function openMakeMode(
  context: Parameters<typeof openTouchApp>[0],
  page: Page,
  activityId: 'mazes' | 'robot-free-draw',
  count: number,
  textSize: 'standard' | 'larger',
  band: Band = 'band-6-8',
) {
  const child = { id: CHILD_ID, avatarId: 'fox', colorId: 'sky', band } as const;
  const settings = {
    ...settingsDocument.defaults(),
    textSize,
  };
  const activityDoc =
    activityId === 'mazes' ? { version: 1, state: mazeStateWith(count) } : { version: 1, state: robotWorkWith(count) };
  await openTouchApp(
    context,
    page,
    databaseWith({
      ...savedProfiles([child], child.id),
      [documentNames.settings(child.id)]: JSON.stringify(settings),
      [documentNames.activity(child.id, activityId)]: JSON.stringify(activityDoc),
    }),
    `#${ACTIVITY_PATH(activityId)}`,
  );
  await page.locator('[data-deeper-mode="make"]').click();
  await expect(page.locator('[data-make-phase="build"]')).toBeVisible();
  if (count > 0) {
    await expect(page.locator('.dp-saved-panel')).toBeVisible();
  }
}

for (const vp of VIEWPORTS) {
  test.describe(`Make-one-for-someone layout at ${vp.name}`, () => {
    test.use({
      viewport: { width: vp.width, height: vp.height },
      screen: { width: vp.width, height: vp.height },
      isMobile: vp.isMobile,
      hasTouch: vp.hasTouch,
    });

    for (const textSize of ['standard', 'larger'] as const) {
      test(`mazes make mode fits with 0, 1, 3, 6, 12 saved puzzles at ${textSize} text`, async ({ context, page }) => {
        test.slow();
        const shotsDir = process.env['WKC_SAVE_SHOTS_DIR'];
        for (const count of COUNTS) {
          await openMakeMode(context, page, 'mazes', count, textSize);
          const shot =
            shotsDir !== undefined && (count === 1 || count === 12)
              ? `${shotsDir}/mazes-make-${vp.name}-${textSize}-${String(count)}.png`
              : undefined;
          await expectMakeModeFits(page, `mazes ${vp.name} ${textSize} count=${String(count)}`, shot);
        }
      });

      test(`robot-free-draw make mode fits with 0, 1, 3, 6, 12 saved puzzles at ${textSize} text`, async ({
        context,
        page,
      }) => {
        test.slow();
        const shotsDir = process.env['WKC_SAVE_SHOTS_DIR'];
        for (const count of COUNTS) {
          await openMakeMode(context, page, 'robot-free-draw', count, textSize);
          const shot =
            shotsDir !== undefined && (count === 0 || count === 12)
              ? `${shotsDir}/robot-make-${vp.name}-${textSize}-${String(count)}.png`
              : undefined;
          await expectMakeModeFits(page, `robot-free-draw ${vp.name} ${textSize} count=${String(count)}`, shot);
        }
      });
    }
  });
}
