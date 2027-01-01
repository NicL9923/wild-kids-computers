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
import { createFakeKit, type FakeKit, type FakeKitState } from '../../../../activityShell/testing/fakeKit.ts';
import { asLookBand } from '../../../../core/bands.ts';
import { draft as d } from '../../engine/program.ts';
import { buildProgram } from '../../engine/validate.ts';
import { emptyRobotWork, type RobotWork } from '../../savedWork.ts';
import { strings as sharedStrings } from '../../strings.ts';
import { RESULT_PAUSE_MS } from '../../timing.ts';
import { steps } from './level.ts';
import RobotEventLoopsActivity from './RobotEventLoopsActivity.tsx';

afterEach(cleanup);

function memoryState(initial: RobotWork = emptyRobotWork()) {
  let value = initial;
  const state: FakeKitState<RobotWork> = {
    get value() {
      return value;
    },
    loaded: true,
    update: (change) => {
      value = change(value);
    },
  };
  return { state };
}

async function mountEventLoops(puzzleId: string, initialWork: RobotWork = emptyRobotWork()) {
  const puzzle = steps.find((step) => step.id === puzzleId);
  if (puzzle === undefined) throw new Error(`Missing event-loops puzzle ${puzzleId}`);
  const store = memoryState(initialWork);
  const fake: FakeKit<RobotWork> = createFakeKit<RobotWork>({ state: store.state, lookBand: 'band-9-12' });
  Object.defineProperty(fake.kit, 'stepSolved', { value: () => undefined });

  const rootRoute = createRootRoute({ component: Outlet });
  const play = createRoute({
    getParentRoute: () => rootRoute,
    path: '/',
    component: () => <RobotEventLoopsActivity level={puzzle} band={asLookBand('band-9-12')} kit={fake.kit} />,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([play]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  });
  const view = render(<RouterProvider router={router} />);
  await waitFor(() => expect(view.container.querySelector('.rel-screen')).not.toBeNull());
  const pick = (selector: string): Element => {
    const found = view.container.querySelector(selector);
    if (found === null) throw new Error(`nothing matches ${selector}`);
    return found;
  };
  const hints = () => fake.calls.flatMap((call) => (call.call === 'hint' && call.say !== null ? [call.say] : []));
  return { fake, view, puzzle, pick, hints };
}

describe('RobotEventLoopsActivity', () => {
  it('gives a hint and resets when both triggers run and draw the wrong picture', async () => {
    const puzzle = steps.find((step) => step.id === 'twoCornerShapes');
    if (puzzle === undefined) throw new Error('Missing twoCornerShapes');
    const { fake, pick, hints } = await mountEventLoops('twoCornerShapes', {
      programs: {
        'eventloop:twoCornerShapes:robot': puzzle.solution.robot,
        // Wrong second program: draws a 2-unit red line instead of the 3-unit red square.
        'eventloop:twoCornerShapes:second': buildProgram([d.color('red'), d.forward(2)]),
      },
      walks: {},
    });

    fireEvent.click(pick('[data-fire="robot"]'));
    expect(hints()).toEqual([]);
    fireEvent.click(pick('[data-fire="second"]'));
    expect(hints()).toContain(sharedStrings.hintAnotherWay.id);
    expect(Number(pick('.rp-paper').getAttribute('data-lines'))).toBeGreaterThan(0);

    await act(async () => {
      fake.scheduler.advance(RESULT_PAUSE_MS);
    });
    expect(pick('.rp-paper').getAttribute('data-lines')).toBe('0');
  });

  it('does not hint or reset midway through valid multi-fire stamping on turnAndStamp', async () => {
    const puzzle = steps.find((step) => step.id === 'turnAndStamp');
    if (puzzle === undefined) throw new Error('Missing turnAndStamp');
    const { fake, pick, hints } = await mountEventLoops('turnAndStamp', {
      programs: {
        'eventloop:turnAndStamp:robot': puzzle.solution.robot,
        'eventloop:turnAndStamp:second': puzzle.solution.second,
      },
      walks: {},
    });

    // Fire robot then Space: both triggers have fired, but the 4-square pinwheel needs 7 fires.
    fireEvent.click(pick('[data-fire="robot"]'));
    fireEvent.click(pick('[data-fire="second"]'));
    expect(hints()).toEqual([]);

    await act(async () => {
      fake.scheduler.advance(RESULT_PAUSE_MS * 2);
    });
    // The first stamped square must still be on paper so the child can stamp the remaining three.
    expect(Number(pick('.rp-paper').getAttribute('data-lines'))).toBe(4);

    // Finish the remaining five fires and confirm it solves cleanly.
    for (const trigger of ['robot', 'second', 'robot', 'second', 'robot'] as const) {
      fireEvent.click(pick(`[data-fire="${trigger}"]`));
    }
    expect(pick('.rel-screen').getAttribute('data-solved')).toBe('true');
    expect(hints()).toEqual([]);
  });

  it.each([
    ['starting with Space', ['second', 'robot', 'second', 'robot', 'second', 'robot', 'second', 'robot']],
    ['pressing the robot twice', ['robot', 'robot', 'second', 'robot', 'second', 'robot', 'second', 'robot']],
    [
      'turning a whole extra time',
      ['robot', ...Array<string>(5).fill('second'), 'robot', 'second', 'robot', 'second', 'robot'],
    ],
  ])('lets a child finish turnAndStamp the long way round, %s', async (_way, presses) => {
    const puzzle = steps.find((step) => step.id === 'turnAndStamp');
    if (puzzle === undefined) throw new Error('Missing turnAndStamp');
    const { pick, hints } = await mountEventLoops('turnAndStamp', {
      programs: {
        'eventloop:turnAndStamp:robot': puzzle.solution.robot,
        'eventloop:turnAndStamp:second': puzzle.solution.second,
      },
      walks: {},
    });
    for (const trigger of presses) fireEvent.click(pick(`[data-fire="${trigger}"]`));
    expect(hints()).toEqual([]);
    expect(pick('.rel-screen').getAttribute('data-solved')).toBe('true');
  });

  it('hints as soon as no more presses can finish the picture', async () => {
    const puzzle = steps.find((step) => step.id === 'turnAndStamp');
    if (puzzle === undefined) throw new Error('Missing turnAndStamp');
    // Two quarter turns only ever reach two of the four squares, and neither is a wrong line.
    const { pick, hints } = await mountEventLoops('turnAndStamp', {
      programs: {
        'eventloop:turnAndStamp:robot': puzzle.solution.robot,
        'eventloop:turnAndStamp:second': buildProgram([d.turnRight(90), d.turnRight(90)]),
      },
      walks: {},
    });
    fireEvent.click(pick('[data-fire="robot"]'));
    expect(hints()).toEqual([]);
    fireEvent.click(pick('[data-fire="second"]'));
    expect(hints()).toEqual([sharedStrings.hintAnotherWay.id]);
  });

  it('says rock when hitting a rock and says edge when hitting the canvas edge on rockTriggerChoice', async () => {
    // Drive straight right 4 steps into the rock at (5, 5).
    const rockHit = await mountEventLoops('rockTriggerChoice', {
      programs: {
        'eventloop:rockTriggerChoice:robot': buildProgram([d.repeat(4, [d.forward(1)])]),
        'eventloop:rockTriggerChoice:second': buildProgram([d.color('red'), d.forward(1)]),
      },
      walks: {},
    });
    fireEvent.click(rockHit.pick('[data-fire="robot"]'));
    expect(rockHit.hints()).toContain(sharedStrings.hintBumpedRock.id);
    expect(rockHit.hints()).not.toContain(sharedStrings.hintBumped.id);
    cleanup();

    // Turn right (facing down from y=5 on height=6) and drive 2 steps into the bottom edge.
    const edgeHit = await mountEventLoops('rockTriggerChoice', {
      programs: {
        'eventloop:rockTriggerChoice:robot': buildProgram([d.turnRight(90), d.repeat(2, [d.forward(1)])]),
        'eventloop:rockTriggerChoice:second': buildProgram([d.color('red'), d.forward(1)]),
      },
      walks: {},
    });
    fireEvent.click(edgeHit.pick('[data-fire="robot"]'));
    expect(edgeHit.hints()).toContain(sharedStrings.hintBumped.id);
    expect(edgeHit.hints()).not.toContain(sharedStrings.hintBumpedRock.id);
  });
});
