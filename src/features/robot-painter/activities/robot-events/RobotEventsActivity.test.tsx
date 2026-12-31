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
import { SessionContext } from '../../../../app/session/sessionContext.ts';
import { createSessionStore } from '../../../../app/session/sessionStore.ts';
import { createFakeKit, type FakeKit, type FakeKitState } from '../../../../activityShell/testing/fakeKit.ts';
import { asLookBand, type Band } from '../../../../core/bands.ts';
import { createFakeBridge } from '../../../../app/session/testing/fakeBridge.ts';
import { documentNames } from '../../../../core/platform/names.ts';
import { appDocument, settingsDocument, type Profile } from '../../../../core/storage/schemas.ts';
import { draft as d } from '../../engine/program.ts';
import { buildProgram } from '../../engine/validate.ts';
import { emptyRobotWork, type RobotWork } from '../../savedWork.ts';
import { strings as sharedStrings } from '../../strings.ts';
import { steps } from './level.ts';
import RobotEventsActivity from './RobotEventsActivity.tsx';
import { strings } from './strings.ts';

afterEach(cleanup);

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

async function mountEvents(
  stepIndex: number,
  band: Band,
  options: {
    store?: ReturnType<typeof memoryState>;
    hiddenActivities?: readonly string[];
  } = {},
) {
  const puzzle = steps[stepIndex];
  if (puzzle === undefined) throw new Error(`Missing event puzzle ${String(stepIndex)}`);
  const store = options.store ?? memoryState();
  const fake: FakeKit<RobotWork> = createFakeKit<RobotWork>({ state: store.state });
  Object.defineProperty(fake.kit, 'stepSolved', { value: () => undefined });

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

  const rootRoute = createRootRoute({ component: Outlet });
  const play = createRoute({
    getParentRoute: () => rootRoute,
    path: '/',
    component: () => (
      <SessionContext.Provider value={session}>
        <RobotEventsActivity level={puzzle} band={asLookBand(band)} kit={fake.kit} />
      </SessionContext.Provider>
    ),
  });
  const areaRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/area/robot-painter',
    component: () => <div data-route='area' />,
  });
  const history = createMemoryHistory({ initialEntries: ['/'] });
  const router = createRouter({
    routeTree: rootRoute.addChildren([play, areaRoute]),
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
  return {
    fake,
    view,
    store,
    puzzle,
    pick,
    spoken,
    currentPath: () => history.location.pathname,
  };
}

describe('RobotEventsActivity', () => {
  it('saves both triggers across reopen, validates loaded blocks, and resets saved work on Start over', async () => {
    const store = memoryState();
    const first = await mountEvents(0, 'band-3-5', { store });
    await waitFor(() => expect(first.view.container.querySelector('.re-screen')).not.toBeNull());

    // Step 1 starts with robot=[right], second=[]. Add Up to the flower trigger.
    fireEvent.click(first.pick('[data-tab="second"]'));
    fireEvent.click(first.pick('[data-arrow="up"]'));
    await waitFor(() => expect(first.view.container.querySelector('[data-slot-block="second-0"]')).not.toBeNull());
    cleanup();

    // Reopen: Up must still be present in the second trigger.
    const second = await mountEvents(0, 'band-3-5', { store });
    await waitFor(() => expect(second.view.container.querySelector('[data-slot-block="second-0"]')).not.toBeNull());
    expect(second.view.container.querySelector('[data-slot-block="robot-0"]')).not.toBeNull();

    // Start over clears the saved edit back to starting state.
    fireEvent.click(second.pick('[data-control="start-over"]'));
    await waitFor(() => expect(second.view.container.querySelector('[data-slot-block="second-0"]')).toBeNull());
    cleanup();

    const third = await mountEvents(0, 'band-3-5', { store });
    await waitFor(() => expect(third.view.container.querySelector('.re-screen')).not.toBeNull());
    expect(third.view.container.querySelector('[data-slot-block="second-0"]')).toBeNull();
    expect(third.view.container.querySelector('[data-slot-block="robot-0"]')).not.toBeNull();
  });

  it('waits for saved state to load before showing the editor and ignores invalid saved triggers', async () => {
    const step0 = steps[0];
    if (step0 === undefined) throw new Error('Missing step 0');
    const store = memoryState(
      {
        programs: {
          [`event:${step0.id}:second`]: buildProgram([d.color('red')]),
        },
        walks: {},
      },
      false,
    );
    const { view, fake } = await mountEvents(0, 'band-3-5', { store });
    expect(view.container.querySelector('.re-screen')).toBeNull();

    store.setLoaded(true);
    const router = createRouter({
      routeTree: createRootRoute({
        component: () => <RobotEventsActivity level={step0} band={asLookBand('band-3-5')} kit={fake.kit} />,
      }),
      history: createMemoryHistory({ initialEntries: ['/'] }),
    });
    await router.load();
    await act(async () => {
      view.rerender(<RouterProvider router={router} />);
    });
    await waitFor(() => expect(view.container.querySelector('.re-screen')).not.toBeNull());
    // Color is not allowed on step 0, so the invalid saved trigger falls back to starting ([]).
    expect(view.container.querySelector('[data-slot-block="second-0"]')).toBeNull();
  });

  it('fires the second trigger on Space after pointer-clicking robot, while preserving keyboard button activation', async () => {
    const { view, pick } = await mountEvents(0, 'band-6-8');
    await waitFor(() => expect(view.container.querySelector('.re-screen')).not.toBeNull());

    fireEvent.click(pick('[data-arrow="up"]'));
    const robotEl = pick('[data-fire="robot"]');
    if (!(robotEl instanceof HTMLButtonElement)) throw new Error('Expected robot button');
    // Simulate a real pointer click (focuses button, click event has detail: 1).
    robotEl.focus();
    fireEvent.click(robotEl, { detail: 1 });
    expect(view.container.querySelector('[data-trigger-card="robot"]')?.getAttribute('data-fired')).toBe('true');

    // Now Space should fire the second trigger (not re-fire the robot button).
    const active = document.activeElement ?? window;
    const keyEvent = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
    active.dispatchEvent(keyEvent);
    await waitFor(() => expect(view.container.querySelector('.re-screen')?.getAttribute('data-solved')).toBe('true'));

    // Fresh visit: keyboard user focuses robot button and activates it via Space/Enter without pointer click.
    cleanup();
    const kb = await mountEvents(0, 'band-6-8');
    await waitFor(() => expect(kb.view.container.querySelector('.re-screen')).not.toBeNull());
    fireEvent.click(kb.pick('[data-arrow="up"]'));
    const kbRobotEl = kb.pick('[data-fire="robot"]');
    if (!(kbRobotEl instanceof HTMLButtonElement)) throw new Error('Expected robot button');
    kbRobotEl.focus();
    const kbSpace = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
    kbRobotEl.dispatchEvent(kbSpace);
    // Window listener must NOT intercept Space on a focused button so native activation still runs.
    expect(kbSpace.defaultPrevented).toBe(false);
    fireEvent.click(kbRobotEl, { detail: 0 });
    expect(document.activeElement).toBe(kbRobotEl);
  });

  it('never names Go when firing an empty trigger, and distinguishes wrong path from wrong order on step 6', async () => {
    const { view, pick, spoken } = await mountEvents(0, 'band-3-5');
    await waitFor(() => expect(view.container.querySelector('.re-screen')).not.toBeNull());

    // Step 1's second trigger starts empty.
    fireEvent.click(pick('[data-fire="second"]'));
    expect(spoken()).not.toContain(sharedStrings.hintNothingDrawn.id);
    expect(spoken()).toContain(strings.hintEmptyTrigger.id);

    cleanup();
    // Step 6: correct trigger order (second color, then robot), but wrong arrow (up instead of right, no bump).
    const colorStep = await mountEvents(5, 'band-6-8');
    await waitFor(() => expect(colorStep.view.container.querySelector('.re-screen')).not.toBeNull());
    fireEvent.click(colorStep.pick('[data-arrow="up"]'));
    fireEvent.click(colorStep.pick('[data-arrow="up"]'));
    fireEvent.click(colorStep.pick('[data-fire="second"]'));
    fireEvent.click(colorStep.pick('[data-fire="robot"]'));
    expect(colorStep.spoken()).not.toContain(strings.hintOrderColor.id);
    expect(colorStep.spoken()).toContain(sharedStrings.hintAnotherWay.id);
  });

  it('solves step 6 when Space sets Red and Robot runs Red, Right, Right after Space', async () => {
    const colorStep = await mountEvents(5, 'band-6-8');
    await waitFor(() => expect(colorStep.view.container.querySelector('.re-screen')).not.toBeNull());
    fireEvent.click(colorStep.pick('[data-color="red"]'));
    fireEvent.click(colorStep.pick('[data-arrow="right"]'));
    fireEvent.click(colorStep.pick('[data-arrow="right"]'));
    fireEvent.click(colorStep.pick('[data-fire="second"]'));
    fireEvent.click(colorStep.pick('[data-fire="robot"]'));
    await waitFor(() =>
      expect(colorStep.view.container.querySelector('.re-screen')?.getAttribute('data-solved')).toBe('true'),
    );
    expect(colorStep.spoken()).not.toContain(strings.hintOrderColor.id);
  });

  it('returns to the Robot painter area instead of promising hidden Free Draw on step 6', async () => {
    const { view, pick, spoken, currentPath } = await mountEvents(5, 'band-6-8', {
      hiddenActivities: ['robot-free-draw'],
    });
    await waitFor(() => expect(view.container.querySelector('.re-screen')).not.toBeNull());

    fireEvent.click(pick('[data-arrow="right"]'));
    fireEvent.click(pick('[data-arrow="right"]'));
    fireEvent.click(pick('[data-fire="second"]'));
    fireEvent.click(pick('[data-fire="robot"]'));

    await waitFor(() => expect(view.container.querySelector('.re-screen')?.getAttribute('data-solved')).toBe('true'));
    expect(spoken()).not.toContain(sharedStrings.chooseFreeDraw.id);
    expect(spoken()).toContain(sharedStrings.chooseArea.id);
    const next = pick('[data-choice="next"]');
    expect(next.getAttribute('aria-label')).toBe(sharedStrings.robotPainterTitle.text);
    fireEvent.click(next);
    await waitFor(() => expect(currentPath()).toBe('/area/robot-painter'));
  });
});
