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
import type { KitState } from '../../../activityShell/kit.ts';
import { createFakeKit, type FakeKit } from '../../../activityShell/testing/fakeKit.ts';
import type { Band } from '../../../core/bands.ts';
import { generateLevel } from '../activities/robot-free-draw/level.ts';
import { runProgram } from '../engine/interpreter.ts';
import { draft as d } from '../engine/program.ts';
import type { Puzzle } from '../engine/puzzle.ts';
import { buildProgram } from '../engine/validate.ts';
import pickTheArrow from '../puzzles/tier-1/pickTheArrow.ts';
import firstStep from '../puzzles/tier-1/firstStep.ts';
import keepGoing from '../puzzles/tier-1/keepGoing.ts';
import planTwoSteps from '../puzzles/tier-1/planTwoSteps.ts';
import fixTheSlide from '../puzzles/tier-2/fixTheSlide.ts';
import { emptyRobotWork, type RobotWork } from '../savedWork.ts';
import { strings } from '../strings.ts';
import { RESULT_PAUSE_MS, stepPause } from '../timing.ts';
import { RobotPainter } from './RobotPainter.tsx';

afterEach(cleanup);

/** Saved work that lives as long as one visit. */
function memoryState(): KitState<RobotWork> {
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
): Promise<{ fake: FakeKit<RobotWork>; view: ReturnType<typeof render>; stepsSolved: () => number }> {
  const fake = createFakeKit<RobotWork>({ state: memoryState() });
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
      <RobotPainter
        mode={mode.kind === 'free' ? { kind: 'free', free: generateLevel(0, band) } : mode}
        band={band}
        kit={fake.kit}
      />
    ),
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([play]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  });
  const view = render(<RouterProvider router={router} />);
  await waitFor(() => expect(view.container.querySelector('.rp-screen')).not.toBeNull());
  return { fake, view, stepsSolved: () => solvedCount };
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
});
