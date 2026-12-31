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
import { asLookBand } from '../../../../core/bands.ts';
import { SessionContext } from '../../../../app/session/sessionContext.ts';
import { createSessionStore } from '../../../../app/session/sessionStore.ts';
import { createFakeKit, type FakeKit, type FakeKitState } from '../../../../activityShell/testing/fakeKit.ts';
import { createFakeBridge } from '../../../../app/session/testing/fakeBridge.ts';
import { documentNames } from '../../../../core/platform/names.ts';
import { appDocument, settingsDocument, type Profile } from '../../../../core/storage/schemas.ts';
import { draft as d } from '../../engine/program.ts';
import { buildProgram } from '../../engine/validate.ts';
import { emptyRobotWork, type RobotWork } from '../../savedWork.ts';
import { strings as sharedStrings } from '../../strings.ts';
import { steps } from './level.ts';
import RobotChoicesActivity from './RobotChoicesActivity.tsx';
import { strings } from './strings.ts';

afterEach(cleanup);

const PROFILE: Profile = { id: 'child-1', name: 'Sam', avatarId: 'fox', colorId: 'sky', band: 'band-9-12' };

function memoryState(initial: RobotWork = emptyRobotWork(), loaded = true) {
  let value = initial;
  let isLoaded = loaded;
  const state: FakeKitState<RobotWork> = {
    get value() {
      return value;
    },
    get loaded() {
      return isLoaded;
    },
    update: (change) => {
      value = change(value);
    },
  };
  return {
    state,
    read: () => value,
    setLoaded: (next: boolean) => {
      isLoaded = next;
    },
  };
}

async function mountChoices(
  puzzleIndex: number,
  options: {
    store?: ReturnType<typeof memoryState>;
    hiddenActivities?: readonly string[];
  } = {},
) {
  const puzzle = steps[puzzleIndex];
  if (puzzle === undefined) throw new Error(`Missing choice puzzle ${String(puzzleIndex)}`);
  const store = options.store ?? memoryState();
  const fake: FakeKit<RobotWork> = createFakeKit<RobotWork>({ state: store.state });
  Object.defineProperty(fake.kit, 'stepSolved', { value: () => undefined });

  const session =
    options.hiddenActivities === undefined
      ? null
      : createSessionStore({
          bridge: createFakeBridge({
            documents: {
              app: JSON.stringify({
                ...appDocument.defaults(),
                firstLaunchDone: true,
                lastActiveProfileId: PROFILE.id,
              }),
              profiles: JSON.stringify({ version: 1, profiles: [PROFILE] }),
              [documentNames.settings(PROFILE.id)]: JSON.stringify({
                ...settingsDocument.defaults(),
                hiddenActivities: [...options.hiddenActivities],
              }),
            },
          }).bridge,
        });
  if (session !== null) await session.start();

  const rootRoute = createRootRoute({ component: Outlet });
  const play = createRoute({
    getParentRoute: () => rootRoute,
    path: '/',
    component: () => (
      <SessionContext.Provider value={session}>
        <RobotChoicesActivity level={puzzle} band={asLookBand('band-9-12')} kit={fake.kit} />
      </SessionContext.Provider>
    ),
  });
  const freeDrawRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/activity/robot-free-draw',
    component: () => <div data-route='free-draw' />,
  });
  const areaRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/area/robot-painter',
    component: () => <div data-route='area' />,
  });
  const history = createMemoryHistory({ initialEntries: ['/'] });
  const router = createRouter({
    routeTree: rootRoute.addChildren([play, freeDrawRoute, areaRoute]),
    history,
  });
  const view = render(<RouterProvider router={router} />);
  await waitFor(() => expect(view.container.firstChild).not.toBeNull());
  const pick = (selector: string): Element => {
    const found = view.container.querySelector(selector);
    if (found === null) throw new Error(`nothing matches ${selector}`);
    return found;
  };
  const spoken = () =>
    fake.calls.flatMap((call) =>
      call.call === 'hint' && call.say !== null ? [call.say] : call.call === 'say' ? [...call.ids] : [],
    );
  const rerenderChoices = () => {
    view.rerender(<RouterProvider router={router} />);
  };
  return {
    fake,
    view,
    store,
    puzzle,
    pick,
    spoken,
    rerenderChoices,
    currentPath: () => history.location.pathname,
  };
}

describe('RobotChoicesActivity', () => {
  it('waits for saved state before mounting the editor and keeps saved blocks on first edit', async () => {
    const oneRockAhead = steps[0];
    if (oneRockAhead === undefined) throw new Error('Missing oneRockAhead');
    const saved = buildProgram([d.turnRight(90), d.turnLeft(90)]);
    const initial: RobotWork = {
      programs: { [`choice:${oneRockAhead.id}`]: saved },
      walks: {},
    };
    const store = memoryState(initial, false);
    const { view, pick, fake } = await mountChoices(0, { store });

    // Before loaded, editor must not mount.
    expect(view.container.querySelector('.rc-screen')).toBeNull();

    // Now the delayed state read finishes with two saved top-level blocks.
    store.setLoaded(true);
    const router = createRouter({
      routeTree: createRootRoute({
        component: () => <RobotChoicesActivity level={oneRockAhead} band={asLookBand('band-9-12')} kit={fake.kit} />,
      }),
      history: createMemoryHistory({ initialEntries: ['/'] }),
    });
    await router.load();
    await act(async () => {
      view.rerender(<RouterProvider router={router} />);
    });
    await waitFor(() => expect(view.container.querySelector('.rc-screen')).not.toBeNull());
    expect(view.container.querySelectorAll('[data-list="main"] > li > .rp-block')).toHaveLength(2);

    // Now add Forward to verify the saved blocks are preserved on first edit.
    fireEvent.keyDown(pick('[data-tool="forward"]'), { key: 'Enter' });
    await waitFor(() => expect(store.read().programs[`choice:${oneRockAhead.id}`]?.blocks).toHaveLength(3));
    expect(view.container.querySelectorAll('[data-list="main"] > li > .rp-block')).toHaveLength(3);
  });

  it('clears the saved program on Start over', async () => {
    const oneRockAhead = steps[0];
    if (oneRockAhead === undefined) throw new Error('Missing oneRockAhead');
    const store = memoryState({
      programs: { [`choice:${oneRockAhead.id}`]: buildProgram([d.forward(1)]) },
      walks: {},
    });
    const { pick, view } = await mountChoices(0, { store });
    await waitFor(() => expect(view.container.querySelectorAll('[data-list="main"] > li > .rp-block')).toHaveLength(1));

    fireEvent.click(pick('[data-control="start-over"]'));
    await waitFor(() => expect(store.read().programs[`choice:${oneRockAhead.id}`]?.blocks).toHaveLength(0));
  });

  it('finishes a nested repeat hitting MAX_STEPS within ~12 seconds and announces the step limit', async () => {
    const rockNearOrFar = steps[1];
    if (rockNearOrFar === undefined) throw new Error('Missing rockNearOrFar');
    const tripleRepeat = buildProgram([d.repeat(20, [d.repeat(20, [d.repeat(20, [d.turnRight(90)])])])]);
    const store = memoryState({
      programs: { [`choice:${rockNearOrFar.id}`]: tripleRepeat },
      walks: {},
    });
    const { pick, fake, view, spoken } = await mountChoices(1, { store });
    await waitFor(() => expect(view.container.querySelector('.rc-screen')).not.toBeNull());

    fireEvent.click(pick('[data-control="go"]'));
    await act(async () => {
      fake.scheduler.advance(15_000);
    });

    await waitFor(() => expect(spoken()).toContain(sharedStrings.hintStepLimit.id));
  });

  it('gives accurate hints for empty Go, reaching zero flowers, and a full toolbox without repeat', async () => {
    const { pick, fake, view, spoken } = await mountChoices(0);
    await waitFor(() => expect(view.container.querySelector('.rc-screen')).not.toBeNull());

    // Empty Go must not say the robot reached some flowers.
    fireEvent.click(pick('[data-control="go"]'));
    await act(async () => {
      fake.scheduler.advance(2_000);
    });
    await waitFor(() => expect(spoken()).toContain(sharedStrings.hintNothingDrawn.id));
    expect(spoken()).not.toContain(strings.hintNotAll.id);

    // Reaching 0 flowers without bumping must not say "some flowers".
    await act(async () => {
      fake.scheduler.advance(2_000);
    });
    fireEvent.keyDown(pick('[data-tool="turn-right"]'), { key: 'Enter' });
    fireEvent.click(pick('[data-control="go"]'));
    await act(async () => {
      fake.scheduler.advance(2_000);
    });
    await waitFor(() => expect(spoken()).toContain(strings.hintNoneReached.id));
    expect(spoken()).not.toContain(strings.hintNotAll.id);

    // Filling step 1 (no repeat in toolbox) must not mention a repeat block.
    await act(async () => {
      fake.scheduler.advance(2_000);
    });
    for (let i = 0; i < 6; i++) fireEvent.keyDown(pick('[data-tool="turn-right"]'), { key: 'Enter' });
    await waitFor(() => expect(spoken()).toContain(sharedStrings.boardFull.id));
    expect(spoken()).not.toContain(sharedStrings.boardFullRepeat.id);
  });

  it('returns to the Robot painter area instead of promising hidden Free Draw on the last puzzle', async () => {
    const lastIndex = steps.length - 1;
    const lastPuzzle = steps[lastIndex];
    if (lastPuzzle === undefined) throw new Error('Missing last choice puzzle');
    const store = memoryState({
      programs: { [`choice:${lastPuzzle.id}`]: lastPuzzle.solution },
      walks: {},
    });
    const { pick, fake, view, spoken, currentPath } = await mountChoices(lastIndex, {
      store,
      hiddenActivities: ['robot-free-draw'],
    });
    await waitFor(() => expect(view.container.querySelector('.rc-screen')).not.toBeNull());

    fireEvent.click(pick('[data-control="go"]'));
    await act(async () => {
      fake.scheduler.advance(20_000);
    });
    await waitFor(() => expect(view.container.querySelector('.rc-screen')?.getAttribute('data-solved')).toBe('true'));
    expect(spoken()).not.toContain(sharedStrings.chooseFreeDraw.id);
    expect(spoken()).toContain(sharedStrings.chooseArea.id);

    const next = pick('[data-choice="next"]');
    expect(next.getAttribute('aria-label')).toBe(sharedStrings.robotPainterTitle.text);
    fireEvent.click(next);
    await waitFor(() => expect(currentPath()).toBe('/area/robot-painter'));
  });

  it('speaks the gentle repeat-until limit hint when repeat-until spins without reaching the flower', async () => {
    const untilIndex = steps.findIndex((step) => step.id === 'untilFlowerAroundRocks');
    const puzzle = steps[untilIndex];
    if (puzzle === undefined) throw new Error('Missing untilFlowerAroundRocks');
    const spin = buildProgram([d.repeatUntil('at-flower', [d.turnRight(90)])]);
    const store = memoryState({
      programs: { [`choice:${puzzle.id}`]: spin },
      walks: {},
    });
    const { pick, fake, view, spoken } = await mountChoices(untilIndex, { store });
    await waitFor(() => expect(view.container.querySelector('.rc-screen')).not.toBeNull());

    fireEvent.click(pick('[data-control="go"]'));
    await act(async () => {
      fake.scheduler.advance(15_000);
    });
    await waitFor(() => expect(spoken()).toContain(sharedStrings.hintUntilLimit.id));
  });
});
