// @vitest-environment jsdom
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit, type FakeKit, type FakeKitState } from '../../../activityShell/testing/fakeKit.ts';
import { SessionContext } from '../../../app/session/sessionContext.ts';
import { createSessionStore } from '../../../app/session/sessionStore.ts';
import type { Band } from '../../../core/bands.ts';
import { createFakeBridge } from '../../../app/session/testing/fakeBridge.ts';
import { documentNames } from '../../../core/platform/names.ts';
import { appDocument, settingsDocument, type Profile } from '../../../core/storage/schemas.ts';
import { generateLevel } from '../activities/robot-free-draw/level.ts';
import { strings as freeDrawStrings } from '../activities/robot-free-draw/strings.ts';
import { runProgram } from '../engine/interpreter.ts';
import { draft as d } from '../engine/program.ts';
import type { Puzzle } from '../engine/puzzle.ts';
import { buildProgram } from '../engine/validate.ts';
import pickTheArrow from '../puzzles/tier-1/pickTheArrow.ts';
import firstStep from '../puzzles/tier-1/firstStep.ts';
import fixSwappedArrows from '../puzzles/tier-1/fixSwappedArrows.ts';
import keepGoing from '../puzzles/tier-1/keepGoing.ts';
import orderTwoArrows from '../puzzles/tier-1/orderTwoArrows.ts';
import planTwoSteps from '../puzzles/tier-1/planTwoSteps.ts';
import predictSpotTwo from '../puzzles/tier-1/predictSpotTwo.ts';
import bigStairs from '../puzzles/tier-2/bigStairs.ts';
import dashedLine from '../puzzles/tier-2/dashedLine.ts';
import fixTheSlide from '../puzzles/tier-2/fixTheSlide.ts';
import longLine from '../puzzles/tier-2/longLine.ts';
import orderColorSteps from '../puzzles/tier-2/orderColorSteps.ts';
import predictRepeatDrawing from '../puzzles/tier-2/predictRepeatDrawing.ts';
import repeatStairs from '../puzzles/tier-2/repeatStairs.ts';
import twoColorBox from '../puzzles/tier-2/twoColorBox.ts';
import fixTriangleTurn from '../puzzles/tier-3/fixTriangleTurn.ts';
import growingLines from '../puzzles/tier-3/growingLines.ts';
import rowOfSquares from '../puzzles/tier-3/rowOfSquares.ts';
import triangle from '../puzzles/tier-3/triangle.ts';
import turtleSquare from '../puzzles/tier-3/turtleSquare.ts';
import twinBoxes from '../puzzles/tier-3/twinBoxes.ts';
import { emptyRobotWork, type RobotWork } from '../savedWork.ts';
import { strings } from '../strings.ts';
import { RESULT_PAUSE_MS, stepPause } from '../timing.ts';
import { RobotPainter } from './RobotPainter.tsx';

afterEach(cleanup);

/** Saved work that lives as long as one visit. */
function memoryState(): FakeKitState<RobotWork> {
  let value = emptyRobotWork();
  return {
    get value() {
      return value;
    },
    loaded: true,
    update: (change) => {
      value = change(value);
    },
  };
}

/** Renders a puzzle or free play on a router, since "paint it" navigates. The fake kit is the shell. */
async function renderScreen(
  mode: { readonly kind: 'free' } | { readonly kind: 'puzzle'; readonly puzzle: Puzzle },
  band: Band,
  options: {
    readonly nextPuzzle?: Puzzle | null;
    readonly hiddenActivities?: readonly string[];
    readonly work?: RobotWork;
    readonly isRound?: boolean;
    readonly workKey?: string;
  } = {},
): Promise<{
  fake: FakeKit<RobotWork>;
  view: ReturnType<typeof render>;
  stepsSolved: () => number;
  currentPath: () => string;
}> {
  let saved = options.work ?? emptyRobotWork();
  const state: FakeKitState<RobotWork> =
    options.work === undefined
      ? memoryState()
      : {
          get value() {
            return saved;
          },
          loaded: true,
          update: (change) => {
            saved = change(saved);
          },
        };
  const fake = createFakeKit<RobotWork>({ state });
  const profile: Profile = { id: 'child-1', name: 'Sam', avatarId: 'fox', colorId: 'sky', band };
  const session =
    options.hiddenActivities === undefined
      ? null
      : createSessionStore({
          bridge: createFakeBridge({
            documents: {
              app: JSON.stringify({
                ...appDocument.defaults(),
                firstLaunchDone: true,
                lastActiveProfileId: profile.id,
              }),
              profiles: JSON.stringify({ version: 1, profiles: [profile] }),
              [documentNames.settings(profile.id)]: JSON.stringify({
                ...settingsDocument.defaults(),
                hiddenActivities: [...options.hiddenActivities],
              }),
            },
          }).bridge,
        });
  if (session !== null) await session.start();
  let solvedCount = 0;
  if (mode.kind === 'puzzle') {
    Object.defineProperty(fake.kit, 'stepSolved', {
      value: () => {
        solvedCount += 1;
      },
    });
  }
  const rootRoute = createRootRoute({ component: Outlet });
  const play = createRoute({
    getParentRoute: () => rootRoute,
    path: '/',
    component: () => (
      <SessionContext.Provider value={session}>
        <RobotPainter
          mode={mode.kind === 'free' ? { kind: 'free', free: generateLevel(0, band) } : mode}
          nextPuzzle={options.nextPuzzle}
          isRound={options.isRound}
          workKey={options.workKey}
          band={band}
          kit={fake.kit}
        />
      </SessionContext.Provider>
    ),
  });
  const freeDrawRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/activity/robot-free-draw',
    component: () => <div data-free-draw-opened='true' />,
  });
  const areaRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/area/robot-painter',
    component: () => <div data-area-opened='true' />,
  });
  const history = createMemoryHistory({ initialEntries: ['/'] });
  const router = createRouter({
    routeTree: rootRoute.addChildren([play, freeDrawRoute, areaRoute]),
    history,
  });
  const view = render(<RouterProvider router={router} />);
  await waitFor(() => expect(view.container.querySelector('.rp-screen')).not.toBeNull());
  return { fake, view, stepsSolved: () => solvedCount, currentPath: () => history.location.pathname };
}

async function renderFree(band: Band): Promise<{ fake: FakeKit<RobotWork>; view: ReturnType<typeof render> }> {
  return renderScreen({ kind: 'free' }, band);
}

/** The element a selector finds, or a clear failure. */
function pick(container: HTMLElement, selector: string): Element {
  const found = container.querySelector(selector);
  if (found === null) throw new Error(`nothing matches ${selector}`);
  return found;
}

const checkpoints = (fake: FakeKit<RobotWork>) => fake.calls.filter((call) => call.call === 'checkpoint').length;

describe('robot free draw and the session length', () => {
  it('reaches a calm moment after each arrow or color that moves the robot at once', async () => {
    const { fake, view } = await renderFree('band-3-5');
    fireEvent.click(pick(view.container, '[data-arrow="right"]'));
    // The move is shown before the check, so the closing screen never hides it.
    expect(fake.calls.slice(-2)).toEqual([{ call: 'play', name: 'tap' }, { call: 'checkpoint' }]);
    fireEvent.click(pick(view.container, '[data-color="red"]'));
    expect(checkpoints(fake)).toBe(2);
  });

  it('holds the check for the whole run, and reaches a calm moment only when the program ends', async () => {
    const band = 'band-6-8';
    const { fake, view } = await renderFree(band);
    const { container } = view;
    fireEvent.click(pick(container, '[data-end-slot="main"]'));
    // A toolbox block's click adds it; Enter is that click from the keyboard.
    fireEvent.keyDown(pick(container, '[data-tool="move-right"]'), { key: 'Enter' });
    fireEvent.keyDown(pick(container, '[data-tool="move-right"]'), { key: 'Enter' });
    expect(container.querySelectorAll('[data-list="main"] > li > .rp-block')).toHaveLength(2);
    // Carrying a block holds the check too, through useCarry; nothing is carried now.
    expect(fake.holds()).toBe(0);

    fireEvent.click(pick(container, '[data-control="step"]'));
    // Paused part way by "one step" is still a run.
    expect(fake.holds()).toBe(1);
    fireEvent.click(pick(container, '[data-control="go"]'));
    // The run goes on from the step shown, and the robot is still moving.
    expect([fake.holds(), checkpoints(fake)]).toEqual([1, 0]);
    const pause = stepPause(runProgram(buildProgram([d.right(), d.right()]), generateLevel(0, band).world).steps, band);
    await act(async () => {
      fake.scheduler.advance(pause);
    });
    expect([fake.holds(), checkpoints(fake)]).toEqual([0, 1]);
  });

  it('clears the robot drawing as well as the blocks when Start over is clicked in editor layout', async () => {
    const band = 'band-6-8';
    const { fake, view } = await renderFree(band);
    const { container } = view;
    fireEvent.click(pick(container, '[data-end-slot="main"]'));
    fireEvent.keyDown(pick(container, '[data-tool="move-right"]'), { key: 'Enter' });
    fireEvent.click(pick(container, '[data-control="go"]'));
    const pause = stepPause(runProgram(buildProgram([d.right()]), generateLevel(0, band).world).steps, band);
    await act(async () => {
      fake.scheduler.advance(pause);
    });
    expect(container.querySelectorAll('.rp-paper line').length).toBeGreaterThan(0);

    fireEvent.click(pick(container, '[data-control="start-over"]'));
    expect(container.querySelectorAll('[data-list="main"] > li > .rp-block')).toHaveLength(0);
    expect(container.querySelectorAll('.rp-paper line')).toHaveLength(0);
  });

  it('lands keyboard carry on a program slot first instead of take-out', async () => {
    const { view } = await renderFree('band-6-8');
    const { container } = view;
    fireEvent.click(pick(container, '[data-end-slot="main"]'));
    fireEvent.keyDown(pick(container, '[data-tool="move-right"]'), { key: 'Enter' });
    const blockButton = pick(container, '.rp-block-button');
    fireEvent.keyDown(blockButton, { key: 'Enter' });
    expect(pick(container, '.rp-take-out').getAttribute('data-carry-over')).toBe('false');
    expect(container.querySelector('[data-carry-over="true"]')?.getAttribute('data-carry-target')).toMatch(/^slot:/);
  });

  it('cycles ArrowDown through slot:main:0..slot:main:N before remove', async () => {
    const { view } = await renderFree('band-6-8');
    const { container } = view;
    fireEvent.click(pick(container, '[data-end-slot="main"]'));
    fireEvent.keyDown(pick(container, '[data-tool="move-right"]'), { key: 'Enter' });
    fireEvent.keyDown(pick(container, '[data-tool="move-right"]'), { key: 'Enter' });
    const blockButton = pick(container, '.rp-block-button');
    fireEvent.keyDown(blockButton, { key: 'Enter' });

    const visited: string[] = [];
    for (let step = 0; step < 4; step += 1) {
      fireEvent.keyDown(blockButton, { key: 'ArrowDown' });
      const target = container.querySelector('[data-carry-over="true"]')?.getAttribute('data-carry-target');
      if (target !== null && target !== undefined) visited.push(target);
    }
    const startAtZero = visited.indexOf('slot:main:0');
    const rotated = startAtZero < 0 ? visited : [...visited.slice(startAtZero), ...visited.slice(0, startAtZero)];
    expect(rotated).toEqual(['slot:main:0', 'slot:main:1', 'slot:main:2', 'remove']);
  });

  it('rejects recursive call drops inside its own definition', async () => {
    const { view } = await renderFree('band-9-12');
    const { container } = view;
    fireEvent.click(pick(container, '[data-tool="define"]'));
    const nameButton = pick(container, '[data-name]');
    const defName = nameButton.getAttribute('data-name');
    if (defName === null) throw new Error('Expected definition name');
    fireEvent.click(nameButton);

    // Add a call block to main.
    fireEvent.click(pick(container, '[data-end-slot="main"]'));
    const callTool = pick(container, `[data-tool="call-${defName}"]`);
    fireEvent.keyDown(callTool, { key: 'Enter' });

    // Pick up the placed call block by keyboard.
    const placedCallButton = pick(container, '[data-kind="call"] .rp-block-button');
    fireEvent.keyDown(placedCallButton, { key: 'Enter' });
    expect(pick(container, `[data-definition="${defName}"] [data-end-slot]`).getAttribute('data-carry-valid')).toBe(
      'false',
    );
    expect(pick(container, '[data-end-slot="main"]').getAttribute('data-carry-valid')).toBe('true');
    fireEvent.keyDown(placedCallButton, { key: 'Escape' });

    // Dragging the call tool block from the toolbox also rejects dropping into its own definition.
    fireEvent.pointerDown(callTool, { clientX: 20, clientY: 20, button: 0, buttons: 1, pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: 120, clientY: 20, buttons: 1, pointerId: 1 });
    expect(pick(container, `[data-definition="${defName}"] [data-end-slot]`).getAttribute('data-carry-valid')).toBe(
      'false',
    );
    expect(pick(container, '[data-end-slot="main"]').getAttribute('data-carry-valid')).toBe('true');
    fireEvent.pointerCancel(window, { pointerId: 1 });
  });

  it('restores a fix puzzle starting program on Start over and allows undoing it', async () => {
    const startingLength = fixTheSlide.startingProgram?.blocks.length ?? 0;
    expect(startingLength).toBeGreaterThan(0);
    const { view } = await renderScreen({ kind: 'puzzle', puzzle: fixTheSlide }, 'band-6-8');
    const { container } = view;
    expect(container.querySelectorAll('[data-list="main"] > li > .rp-block')).toHaveLength(startingLength);

    // Add a block so the program differs from startingProgram.
    fireEvent.click(pick(container, '[data-end-slot="main"]'));
    fireEvent.keyDown(pick(container, '[data-tool="move-left"]'), { key: 'Enter' });
    expect(container.querySelectorAll('[data-list="main"] > li > .rp-block')).toHaveLength(startingLength + 1);

    // Start over restores startingProgram instead of clearing to empty.
    fireEvent.click(pick(container, '[data-control="start-over"]'));
    expect(container.querySelectorAll('[data-list="main"] > li > .rp-block')).toHaveLength(startingLength);

    // Undo brings back the child's edit.
    fireEvent.click(pick(container, '[data-control="undo"]'));
    expect(container.querySelectorAll('[data-list="main"] > li > .rp-block')).toHaveLength(startingLength + 1);
  });

  it('disables Paint it while a program is running in editor layout', async () => {
    const band = 'band-6-8';
    const { fake, view } = await renderFree(band);
    const { container } = view;
    fireEvent.click(pick(container, '[data-end-slot="main"]'));
    fireEvent.keyDown(pick(container, '[data-tool="move-right"]'), { key: 'Enter' });
    fireEvent.keyDown(pick(container, '[data-tool="move-right"]'), { key: 'Enter' });

    const paintItButton = pick(container, '[data-control="paint-it"]');
    if (!(paintItButton instanceof HTMLButtonElement)) throw new Error('Expected Paint it button');
    expect(paintItButton.disabled).toBe(false);

    fireEvent.click(pick(container, '[data-control="go"]'));
    expect(paintItButton.disabled).toBe(true);

    const pause = stepPause(runProgram(buildProgram([d.right(), d.right()]), generateLevel(0, band).world).steps, band);
    await act(async () => {
      fake.scheduler.advance(pause * 2);
    });
    expect(paintItButton.disabled).toBe(false);
  });

  it('speaks the direct free-draw instruction instead of the blocks hint when Paint it is pressed with no drawing', async () => {
    const { fake, view } = await renderFree('band-3-5');
    fireEvent.click(pick(view.container, '[data-control="paint-it"]'));
    const spoken = fake.calls.filter((call) => call.call === 'say').flatMap((call) => call.ids);
    expect(spoken).not.toContain(strings.hintNothingDrawn.id);
    expect(spoken).toContain(strings.doFreeDirect.id);
  });

  it('keeps moving and drawing past 200 arrow presses in band-3-5 direct free draw without boardFull', async () => {
    const { fake, view } = await renderFree('band-3-5');
    const { container } = view;
    const right = pick(container, '[data-arrow="right"]');
    const left = pick(container, '[data-arrow="left"]');
    // Alternate right and left so the robot stays on the canvas and draws a segment every press.
    for (let i = 0; i < 205; i += 1) {
      fireEvent.click(i % 2 === 0 ? right : left);
    }
    const spoken = fake.calls.filter((call) => call.call === 'say').flatMap((call) => call.ids);
    expect(spoken).not.toContain(strings.boardFull.id);
    expect(pick(container, '.rp-paper').getAttribute('data-lines')).toBe('205');
  });

  it('recovers automatically after a dead-end move on pickTheArrow and offers Start over', async () => {
    const { fake, view, stepsSolved } = await renderScreen({ kind: 'puzzle', puzzle: pickTheArrow }, 'band-3-5');
    const { container } = view;
    // Direct puzzle layout includes a Start over button.
    const startOverButton = pick(container, '[data-control="start-over"]');
    fireEvent.click(pick(container, '[data-arrow="right"]'));
    expect(pick(container, '.rp-paper').getAttribute('data-robot-x')).toBe('3.000');
    expect(fake.calls.some((call) => call.call === 'play' && call.name === 'nudge')).toBe(true);

    // After RESULT_PAUSE_MS the robot resets to start so pressing down solves immediately.
    await act(async () => {
      fake.scheduler.advance(RESULT_PAUSE_MS);
    });
    expect(pick(container, '.rp-paper').getAttribute('data-robot-x')).toBe('2.000');
    expect(pick(container, '.rp-paper').getAttribute('data-robot-y')).toBe('1.000');
    expect(pick(container, '.rp-paper').getAttribute('data-lines')).toBe('0');

    // Manual Start over also resets immediately after a wrong move.
    fireEvent.click(pick(container, '[data-arrow="right"]'));
    expect(pick(container, '.rp-paper').getAttribute('data-robot-x')).toBe('3.000');
    fireEvent.click(startOverButton);
    expect(pick(container, '.rp-paper').getAttribute('data-robot-x')).toBe('2.000');

    // Now pressing down solves the puzzle.
    fireEvent.click(pick(container, '[data-arrow="down"]'));
    expect(pick(container, '.rp-screen').getAttribute('data-solved')).toBe('true');
    expect(stepsSolved()).toBe(1);
  });

  it('resets a direct puzzle after bumping into the edge', async () => {
    const { fake, view } = await renderScreen({ kind: 'puzzle', puzzle: keepGoing }, 'band-3-5');
    const { container } = view;
    // Move right off start first so reset is observable, then bump down at the bottom edge.
    fireEvent.click(pick(container, '[data-arrow="right"]'));
    expect(pick(container, '.rp-paper').getAttribute('data-robot-x')).toBe('2.000');
    fireEvent.click(pick(container, '[data-arrow="down"]'));
    expect(fake.calls.some((call) => call.call === 'play' && call.name === 'nudge')).toBe(true);
    await act(async () => {
      fake.scheduler.advance(RESULT_PAUSE_MS);
    });
    expect(pick(container, '.rp-paper').getAttribute('data-robot-x')).toBe('1.000');
    expect(pick(container, '.rp-paper').getAttribute('data-robot-y')).toBe('3.000');
    expect(pick(container, '.rp-paper').getAttribute('data-lines')).toBe('0');
  });

  it('hints with arrows wording instead of blocks when a plan is empty', async () => {
    const { fake, view } = await renderScreen({ kind: 'puzzle', puzzle: planTwoSteps }, 'band-3-5');
    fireEvent.click(pick(view.container, '[data-control="go"]'));
    const spoken = fake.calls.flatMap((call) =>
      call.call === 'hint' && call.say !== null ? [call.say] : call.call === 'say' ? [...call.ids] : [],
    );
    expect(spoken).not.toContain(strings.hintNothingDrawn.id);
    expect(spoken).toContain(strings.hintNoArrows.id);
  });

  it('clears the direct program on Stay so pressing an arrow again starts from the beginning', async () => {
    const { view } = await renderScreen({ kind: 'puzzle', puzzle: firstStep }, 'band-3-5');
    const { container } = view;
    fireEvent.click(pick(container, '[data-arrow="right"]'));
    expect(pick(container, '.rp-screen').getAttribute('data-solved')).toBe('true');
    expect(pick(container, '.rp-paper').getAttribute('data-robot-x')).toBe('2.000');

    fireEvent.click(pick(container, '[data-choice="stay"]'));
    expect(pick(container, '.rp-screen').getAttribute('data-solved')).toBe('false');
    expect(pick(container, '.rp-paper').getAttribute('data-robot-x')).toBe('1.000');

    fireEvent.click(pick(container, '[data-arrow="right"]'));
    expect(pick(container, '.rp-paper').getAttribute('data-robot-x')).toBe('2.000');
    expect(pick(container, '.rp-screen').getAttribute('data-solved')).toBe('true');
  });

  it('starts twinBoxes with the empty box selected and hints about the empty block on Go', async () => {
    const { fake, view } = await renderScreen({ kind: 'puzzle', puzzle: twinBoxes }, 'band-9-12');
    const { container } = view;
    expect(pick(container, '[data-definition="box"] [data-end-slot]').getAttribute('data-selected')).toBe('true');

    fireEvent.click(pick(container, '[data-control="go"]'));
    await act(async () => {
      fake.scheduler.advance(stepPause(5, 'band-9-12') * 6);
    });
    const spoken = fake.calls.flatMap((call) =>
      call.call === 'hint' && call.say !== null ? [call.say] : call.call === 'say' ? [...call.ids] : [],
    );
    expect(spoken).toContain(strings.hintEmptyDefinition.id);
    expect(spoken).not.toContain(strings.hintPenUp.id);

    // Adding a block from the toolbox without clicking the slot first puts it inside the empty box.
    fireEvent.keyDown(pick(container, '[data-tool="forward"]'), { key: 'Enter' });
    expect(container.querySelectorAll('[data-definition="box"] .rp-block')).toHaveLength(1);
    expect(container.querySelectorAll('[data-list="main"] > li > .rp-block')).toHaveLength(
      twinBoxes.startingProgram?.blocks.length ?? 0,
    );
  });

  it('speaks the repeat board-full hint only when repeat is offered', async () => {
    const withRepeat = await renderScreen({ kind: 'puzzle', puzzle: longLine }, 'band-6-8');
    // longLine starts with repeat(2, [right]) = 2 blocks; limit is 4.
    fireEvent.click(pick(withRepeat.view.container, '[data-end-slot="main"]'));
    for (let i = 0; i < 3; i++) {
      fireEvent.keyDown(pick(withRepeat.view.container, '[data-tool="move-right"]'), { key: 'Enter' });
    }
    const repeatSpoken = withRepeat.fake.calls.filter((call) => call.call === 'say').flatMap((call) => call.ids);
    expect(repeatSpoken).toContain(strings.boardFullRepeat.id);
    expect(repeatSpoken).not.toContain(strings.boardFull.id);
    cleanup();

    const withoutRepeat = await renderScreen({ kind: 'puzzle', puzzle: bigStairs }, 'band-6-8');
    for (let i = 0; i < bigStairs.blockLimit + 1; i++) {
      fireEvent.keyDown(pick(withoutRepeat.view.container, '[data-tool="move-right"]'), { key: 'Enter' });
    }
    const plainSpoken = withoutRepeat.fake.calls.filter((call) => call.call === 'say').flatMap((call) => call.ids);
    expect(plainSpoken).toContain(strings.boardFull.id);
    expect(plainSpoken).not.toContain(strings.boardFullRepeat.id);
  });

  it.each([
    [longLine, 'band-6-8', strings.introRepeat, strings.doBuild],
    [repeatStairs, 'band-6-8', strings.introRepeatPair, strings.doBuild],
    [dashedLine, 'band-6-8', strings.introPen, strings.doBuild],
    [twoColorBox, 'band-6-8', strings.introColor, strings.doBuild],
    [turtleSquare, 'band-9-12', strings.introTurtle, strings.doBuild],
    [triangle, 'band-9-12', strings.introOutsideCorner, strings.doBuild],
    [rowOfSquares, 'band-9-12', strings.introNestedRepeat, strings.doBuild],
    [fixTriangleTurn, 'band-9-12', strings.introOneStep, strings.doFix],
    [growingLines, 'band-9-12', strings.introSize, strings.doBuild],
  ] as const)(
    'speaks the block introduction then the goal on %s and leaves the goal for Replay',
    async (puzzle, band, expectedIntro, expectedGoal) => {
      const { fake } = await renderScreen({ kind: 'puzzle', puzzle }, band);
      const instructionCalls = fake.calls.filter((call) => call.call === 'instruction');
      expect(instructionCalls).toHaveLength(2);
      expect(instructionCalls[0]).toEqual({ call: 'instruction', ids: [expectedIntro.id, expectedGoal.id] });
      expect(instructionCalls[1]).toEqual({ call: 'instruction', ids: [expectedGoal.id], speak: false });
    },
  );

  it('says both problems and shows dotted lines on the first try in band-3-5', async () => {
    const { fake, view } = await renderScreen({ kind: 'puzzle', puzzle: planTwoSteps }, 'band-3-5');
    const { container } = view;
    fireEvent.click(pick(container, '[data-arrow="right"]'));
    fireEvent.click(pick(container, '[data-arrow="down"]'));
    fireEvent.click(pick(container, '[data-control="go"]'));
    const pause = stepPause(2, 'band-3-5');
    await act(async () => {
      fake.scheduler.advance(pause * 3);
    });
    const spoken = fake.calls.flatMap((call) =>
      call.call === 'hint' && call.say !== null ? [call.say] : call.call === 'say' ? [...call.ids] : [],
    );
    expect(spoken).toContain(strings.hintAnotherWay.id);
    expect(spoken).not.toContain(strings.hintMissingLine.id);
    expect(pick(container, '.rp-hints').getAttribute('data-hints')).toBe('missing-line extra-line');
  });

  it('shows the next puzzle drawing on the next button for non-last puzzles', async () => {
    const { view } = await renderScreen({ kind: 'puzzle', puzzle: firstStep }, 'band-3-5', {
      nextPuzzle: pickTheArrow,
    });
    fireEvent.click(pick(view.container, '[data-arrow="right"]'));
    const nextButton = pick(view.container, '[data-choice="next"]');
    expect(nextButton.querySelector('.rp-next-thumb line')).not.toBeNull();
    expect(nextButton.getAttribute('aria-label')).toBe(strings.nextPicture.text);
  });

  it('offers Robot drawing instead of next picture after the last puzzle', async () => {
    const { fake, view, currentPath } = await renderScreen({ kind: 'puzzle', puzzle: firstStep }, 'band-3-5', {
      nextPuzzle: null,
    });
    fireEvent.click(pick(view.container, '[data-arrow="right"]'));
    const spoken = fake.calls.filter((call) => call.call === 'say').flatMap((call) => call.ids);
    expect(spoken).toContain(strings.chooseFreeDraw.id);
    expect(spoken).not.toContain(strings.choose.id);

    const nextButton = pick(view.container, '[data-choice="next"]');
    expect(nextButton.getAttribute('aria-label')).toBe(freeDrawStrings.title.text);
    expect(nextButton.querySelector('.rp-next-free-art')).not.toBeNull();
    fireEvent.click(nextButton);
    await waitFor(() => expect(currentPath()).toBe('/activity/robot-free-draw'));
  });

  it('offers the Robot painter area instead of hidden Free Draw after the last puzzle', async () => {
    const { fake, view, currentPath } = await renderScreen({ kind: 'puzzle', puzzle: firstStep }, 'band-3-5', {
      nextPuzzle: null,
      hiddenActivities: ['robot-free-draw'],
    });
    fireEvent.click(pick(view.container, '[data-arrow="right"]'));
    const spoken = fake.calls.filter((call) => call.call === 'say').flatMap((call) => call.ids);
    expect(spoken).not.toContain(strings.chooseFreeDraw.id);
    expect(spoken).toContain(strings.chooseArea.id);

    const nextButton = pick(view.container, '[data-choice="next"]');
    expect(nextButton.getAttribute('aria-label')).toBe(strings.robotPainterTitle.text);
    expect(nextButton.querySelector('.rp-next-free-art')).toBeNull();
    fireEvent.click(nextButton);
    await waitFor(() => expect(currentPath()).toBe('/area/robot-painter'));
  });

  it('drops oversized saved programs for generated rounds', async () => {
    const oversized = buildProgram(Array.from({ length: planTwoSteps.blockLimit + 1 }, () => d.right()));
    const { view } = await renderScreen({ kind: 'puzzle', puzzle: planTwoSteps }, 'band-3-5', {
      isRound: true,
      workKey: 'round:test',
      work: {
        programs: {
          'round:test': oversized,
        },
        walks: {},
      },
    });
    expect(view.container.querySelectorAll('.rp-plan-block')).toHaveLength(0);
  });

  it('gives fixSwappedArrows its own swapped-arrows instruction instead of single-wrong-block wording', async () => {
    const { fake } = await renderScreen({ kind: 'puzzle', puzzle: fixSwappedArrows }, 'band-3-5');
    const instructions = fake.calls.flatMap((call) => (call.call === 'instruction' ? call.ids : []));
    expect(instructions).toContain(strings.introFixSwapped.id);
    expect(instructions).not.toContain(strings.doFix.id);
  });

  it('solves a band-3-5 scrambled puzzle by swapping arrows via click-to-place and hides extra arrows', async () => {
    const { fake, view } = await renderScreen({ kind: 'puzzle', puzzle: orderTwoArrows }, 'band-3-5');
    const { container } = view;
    expect(container.querySelector('.rp-pad')).toBeNull();
    expect(container.querySelectorAll('.rp-plan-block')).toHaveLength(2);

    // Pick up the first arrow by keyboard carry and drop it onto the second slot to swap them.
    const firstArrow = pick(container, '[data-order-slot="0"] .rp-plan-block');
    fireEvent.keyDown(firstArrow, { key: 'Enter' });
    fireEvent.keyDown(firstArrow, { key: 'Enter' });
    fireEvent.click(pick(container, '[data-control="go"]'));
    const pause = stepPause(2, 'band-3-5');
    await act(async () => {
      fake.scheduler.advance(pause * 4);
    });
    expect(pick(container, '.rp-screen').getAttribute('data-solved')).toBe('true');
  });

  it('hides the toolbox and take-out on an older-band scrambled puzzle', async () => {
    const { view } = await renderScreen({ kind: 'puzzle', puzzle: orderColorSteps }, 'band-6-8');
    expect(view.container.querySelector('.rp-toolbox')).toBeNull();
    expect(view.container.querySelector('.rp-take-out')).toBeNull();
    expect(view.container.querySelectorAll('[data-list="main"] > li > .rp-block')).toHaveLength(6);
  });

  it('runs on a wrong spot prediction, lights up the answer after two misses, and solves on the right spot', async () => {
    const { fake, view } = await renderScreen({ kind: 'puzzle', puzzle: predictSpotTwo }, 'band-3-5');
    const { container } = view;
    // Pressing Go before picking a guess nudges gently.
    fireEvent.click(pick(container, '[data-control="go"]'));
    expect(fake.calls.filter((c) => c.call === 'say').flatMap((c) => c.ids)).toContain(strings.predictPickFirst.id);

    const wrongSpot = pick(container, '[data-predict-correct="false"]');
    const rightSpot = pick(container, '[data-predict-correct="true"]');
    const pause = stepPause(3, 'band-3-5');

    // Two wrong guesses run the robot and then highlight the right answer.
    for (let miss = 0; miss < 2; miss++) {
      fireEvent.click(wrongSpot);
      fireEvent.click(pick(container, '[data-control="go"]'));
      await act(async () => {
        fake.scheduler.advance(pause * 5 + RESULT_PAUSE_MS);
      });
    }
    expect(rightSpot.getAttribute('data-reveal')).toBe('true');

    // Picking the right spot and pressing Go solves it.
    fireEvent.click(rightSpot);
    fireEvent.click(pick(container, '[data-control="go"]'));
    await act(async () => {
      fake.scheduler.advance(pause * 5);
    });
    expect(pick(container, '.rp-screen').getAttribute('data-solved')).toBe('true');
  });

  it('solves a two-drawing prediction puzzle when the child picks the matching drawing and presses Go', async () => {
    const { fake, view } = await renderScreen({ kind: 'puzzle', puzzle: predictRepeatDrawing }, 'band-6-8');
    const { container } = view;
    expect(container.querySelector('.rp-toolbox')).toBeNull();
    expect(container.querySelectorAll('.rp-predict-card')).toHaveLength(2);

    fireEvent.click(pick(container, '.rp-predict-card[data-predict-correct="true"]'));
    fireEvent.click(pick(container, '[data-control="go"]'));
    const pause = stepPause(6, 'band-6-8');
    await act(async () => {
      fake.scheduler.advance(pause * 8);
    });
    expect(pick(container, '.rp-screen').getAttribute('data-solved')).toBe('true');
  });

  it('supports adding and firing an event trigger and speaks a gentle repeat-until limit message in free draw', async () => {
    const band = 'band-9-12';
    const { fake, view } = await renderFree(band);
    const { container } = view;

    // Add a press trigger in free draw and put forward(2) inside it, then fire it.
    fireEvent.click(pick(container, '[data-tool="event-trigger"]'));
    expect(container.querySelector('[data-event-section]')).not.toBeNull();
    fireEvent.keyDown(pick(container, '[data-tool="forward"]'), { key: 'Enter' });
    fireEvent.click(pick(container, '[data-control="fire-event"]'));
    await act(async () => {
      fake.scheduler.advance(stepPause(2, band) * 4);
    });
    expect(Number(pick(container, '.rp-paper').getAttribute('data-lines'))).toBeGreaterThanOrEqual(1);

    // Build an endless repeat-until loop in main and verify the gentle step-limit message is spoken.
    fireEvent.click(pick(container, '[data-end-slot="main"]'));
    fireEvent.keyDown(pick(container, '[data-tool="repeat-until-edge-ahead"]'), { key: 'Enter' });
    fireEvent.keyDown(pick(container, '[data-tool="turn-right"]'), { key: 'Enter' });
    fireEvent.click(pick(container, '[data-control="go"]'));
    await act(async () => {
      fake.scheduler.advance(20_000);
    });
    const spoken = fake.calls.filter((call) => call.call === 'say').flatMap((call) => call.ids);
    expect(spoken).toContain(strings.hintUntilLimit.id);
  });

  it('keeps the drawing on Stop during a trigger run and runs the main program on the next Go', async () => {
    const band = 'band-9-12';
    const mode = generateLevel(0, band);
    const mainBlocks = [d.forward(2)];
    const triggerBlocks = [d.turnRight(90), d.color('red'), d.forward(3)];
    const { fake, view } = await renderScreen({ kind: 'free' }, band, {
      work: {
        programs: {
          'free:band-9-12': buildProgram(mainBlocks, [], triggerBlocks),
        },
        walks: {},
      },
    });
    const { container } = view;

    // 1. Draw with Go so the robot moves 2 units up from start.
    const mainRun = runProgram(buildProgram(mainBlocks), mode.world);
    fireEvent.click(pick(container, '[data-control="go"]'));
    await act(async () => {
      fake.scheduler.advance(stepPause(mainRun.steps, band) * 3);
    });
    expect(pick(container, '.rp-paper').getAttribute('data-lines')).toBe('1');
    expect(pick(container, '.rp-paper').getAttribute('data-robot-y')).toBe(mainRun.robot.y.toFixed(3));

    // 2. Start the trigger, then press Stop after its first step (before forward(3) runs).
    fireEvent.click(pick(container, '[data-control="fire-event"]'));
    expect(pick(container, '[data-control="go"]').getAttribute('aria-label')).toBe(strings.stop.text);
    fireEvent.click(pick(container, '[data-control="go"]'), { detail: 1 });

    // Stopping a trigger run keeps the existing drawing and marks the run ended (Go is ready).
    expect(pick(container, '[data-control="go"]').getAttribute('aria-label')).toBe(strings.go.text);
    expect(pick(container, '.rp-paper').getAttribute('data-lines')).toBe('1');

    // 3. Pressing Go now runs the main program from start instead of finishing the halted trigger.
    fireEvent.click(pick(container, '[data-control="go"]'), { detail: 1 });
    await act(async () => {
      fake.scheduler.advance(stepPause(mainRun.steps, band) * 6);
    });
    expect(pick(container, '.rp-paper').getAttribute('data-lines')).toBe('1');
    expect(pick(container, '.rp-paper').getAttribute('data-robot-x')).toBe(mainRun.robot.x.toFixed(3));
    expect(pick(container, '.rp-paper').getAttribute('data-robot-y')).toBe(mainRun.robot.y.toFixed(3));
  });
});
