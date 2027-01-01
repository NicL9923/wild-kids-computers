// @vitest-environment jsdom
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ActivityRun } from '../../activityShell/ActivityRun.tsx';
import { AudioProvider } from '../../audio/AudioProvider.tsx';
import { createAudioEngine } from '../../audio/audioEngine.ts';
import { CONTINUOUS } from '../../audio/sfx/continuous.ts';
import { ONE_SHOTS } from '../../audio/sfx/oneShots.ts';
import { asContentBand, asLookBand, type Band } from '../../core/bands.ts';
import { documentNames } from '../../core/platform/names.ts';
import { appDocument, profilesDocument, progressDocument } from '../../core/storage/schemas.ts';
import numberRow from '../../features/computer-skills/activities/number-row/activity.ts';
import putTheCursorThere from '../../features/computer-skills/activities/put-the-cursor-there/activity.ts';
import typeYourName from '../../features/computer-skills/activities/type-your-name/activity.ts';
import { SessionProvider } from '../session/SessionProvider.tsx';
import { createSessionStore } from '../session/sessionStore.ts';
import { createFakeBridge } from '../session/testing/fakeBridge.ts';
import { installExtraClickGuard } from './extraClicks.ts';

afterEach(cleanup);

function click(target: Element): boolean {
  return target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
}

function dblClick(target: Element): boolean {
  return target.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
}

function pointerDown(target: Element, pointerId = 1): boolean {
  const event = new Event('pointerdown', { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'pointerId', { value: pointerId });
  Object.defineProperty(event, 'isPrimary', { value: true });
  return target.dispatchEvent(event);
}

async function mountRealActivity(
  definition: typeof numberRow | typeof typeYourName | typeof putTheCursorThere,
  band: Band,
) {
  const fakeBridge = createFakeBridge({
    documents: {
      [documentNames.app]: JSON.stringify(appDocument.defaults()),
      [documentNames.profiles]: JSON.stringify({
        ...profilesDocument.defaults(),
        profiles: [{ id: 'kid', avatarId: 'fox', colorId: 'sky', band }],
      }),
      ...(definition.id === 'put-the-cursor-there'
        ? {
            [documentNames.progress('kid')]: JSON.stringify({
              ...progressDocument.defaults(),
              activities: {
                'put-the-cursor-there': {
                  difficulty: 6,
                  roundsPlayed: 0,
                  roundsSolved: 0,
                  recent: [],
                  furthestStep: null,
                  firstPracticed: '2026-01-01',
                  lastPracticed: '2026-01-01',
                  daysPracticed: ['2026-01-01'],
                  missed: [],
                },
              },
            }),
          }
        : {}),
    },
  });
  const store = createSessionStore({ bridge: fakeBridge.bridge });
  await store.start();
  store.chooseProfile('kid');
  await waitFor(() => expect(store.getSnapshot().activeProfile?.id).toBe('kid'));
  const audio = createAudioEngine({
    environment: {
      createContext: () => null,
      clipUrl: () => undefined,
      fetchClip: () => Promise.reject(new Error('no clips in unit tests')),
      now: () => 0,
    },
    sfx: { oneShots: ONE_SHOTS, continuous: CONTINUOUS },
    testLog: false,
  });

  const root = createRootRoute({ component: () => <Outlet /> });
  const activityRoute = createRoute({
    getParentRoute: () => root,
    path: '/play',
    component: () => (
      <ActivityRun definition={definition} lookBand={asLookBand(band)} contentBand={asContentBand(band)} />
    ),
  });
  const router = createRouter({
    routeTree: root.addChildren([activityRoute]),
    history: createMemoryHistory({ initialEntries: ['/play'] }),
  });

  const view = render(
    <SessionProvider store={store}>
      <AudioProvider engine={audio}>
        <RouterProvider router={router} />
      </AudioProvider>
    </SessionProvider>,
  );
  await waitFor(() =>
    expect(view.container.querySelector(`.wk-activity-screen[data-activity="${definition.id}"]`)).not.toBeNull(),
  );
  return view;
}

describe('extra-click guard with real activities', () => {
  it.each([
    { definition: numberRow, band: 'band-3-5' as const, selector: '.numrow-stage' },
    { definition: typeYourName, band: 'band-3-5' as const, selector: '.tyn-stage' },
    { definition: putTheCursorThere, band: 'band-9-12' as const, selector: '.cursor-input' },
  ])(
    'lets presses 200 ms apart and double-clicks through inside $definition.id',
    async ({ definition, band, selector }) => {
      let now = 1000;
      const stop = installExtraClickGuard(document, () => now);
      try {
        const view = await mountRealActivity(definition, band);
        await waitFor(() => expect(view.container.querySelector(selector)).not.toBeNull());
        const target = view.container.querySelector(selector);
        if (target === null) throw new Error(`Missing ${selector}`);

        expect(pointerDown(target, 1)).toBe(true);
        expect(click(target)).toBe(true);
        now += 200;
        expect(pointerDown(target, 2)).toBe(true);
        expect(click(target)).toBe(true);
        expect(dblClick(target)).toBe(true);
      } finally {
        stop();
      }
    },
  );

  it('allows double-clicking a word in Put the Cursor There at levels 6 and 7', async () => {
    let now = 1000;
    const stop = installExtraClickGuard(document, () => now);
    try {
      const view = await mountRealActivity(putTheCursorThere, 'band-9-12');
      await waitFor(() => expect(view.container.querySelector('.cursor-input')).not.toBeNull());
      const input = view.container.querySelector('.cursor-input');
      if (input === null) throw new Error('Missing .cursor-input');

      expect(click(input)).toBe(true);
      now += 200;
      expect(click(input)).toBe(true);
      expect(dblClick(input)).toBe(true);
      fireEvent.doubleClick(input);
    } finally {
      stop();
    }
  });
});
