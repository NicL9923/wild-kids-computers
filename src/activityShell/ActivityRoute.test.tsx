// @vitest-environment jsdom
import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { HOME_PATH } from '../app/paths.ts';
import { renderShell, savedProfiles } from '../app/testing/shellHarness.tsx';
import { PAINT_STUDIO_PATH } from '../features/paint-studio/paths.ts';
import { allActivityModules } from '../registry/activities.ts';
import { ACTIVITY_PATH, AREA_PATH } from './paths.ts';

const CHILD = { id: 'kid', avatarId: 'fox', colorId: 'sky', band: 'band-3-5' } as const;
const ALL_ROBOT_IDS = allActivityModules
  .map((module) => module.definition)
  .filter((definition) => definition.area === 'robot-painter')
  .map((definition) => definition.id)
  .toSorted();
const YOUNG_ROBOT_IDS = allActivityModules
  .map((module) => module.definition)
  .filter((definition) => definition.area === 'robot-painter' && definition.bands.includes('band-3-5'))
  .map((definition) => definition.id)
  .toSorted();

beforeAll(async () => {
  await import('../features/robot-painter/activities/robot-patterns/RobotPatternsActivity.tsx');
}, 60_000);

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = () => undefined;
      disconnect = () => undefined;
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('ActivityRoute, AreaScreen, and hidden place gates', () => {
  it('never reopens a hidden game when every game in an area is hidden, redirecting back to the home map', async () => {
    const shell = await renderShell(ACTIVITY_PATH('robot-first-steps'), {
      documents: savedProfiles([CHILD], CHILD.id, { hiddenActivities: ALL_ROBOT_IDS }),
    });
    await waitFor(() => expect(shell.router.state.location.pathname).toBe(HOME_PATH));
  });

  it('redirects a hidden game to its area when another non-hidden game was restored for the band', async () => {
    const shell = await renderShell(ACTIVITY_PATH('robot-free-draw'), {
      documents: savedProfiles([CHILD], CHILD.id, { hiddenActivities: YOUNG_ROBOT_IDS }),
    });
    await waitFor(() => expect(shell.router.state.location.pathname).toBe(AREA_PATH('robot-painter')));
    const tile = await screen.findByRole('button', { name: /Patterns/i });
    expect(tile).toBeTruthy();
  });

  it('redirects a hidden place (including Paint studio and areas) back to the home map', async () => {
    const hiddenModules = {
      places: ['paint-studio', 'robot-painter'] satisfies ('paint-studio' | 'robot-painter')[],
      groups: [],
      topics: [],
    };
    const paintShell = await renderShell(PAINT_STUDIO_PATH, {
      documents: savedProfiles([CHILD], CHILD.id, { hiddenModules }),
    });
    await waitFor(() => expect(paintShell.router.state.location.pathname).toBe(HOME_PATH));

    cleanup();
    const areaShell = await renderShell(AREA_PATH('robot-painter'), {
      documents: savedProfiles([CHILD], CHILD.id, { hiddenModules }),
    });
    await waitFor(() => expect(areaShell.router.state.location.pathname).toBe(HOME_PATH));
  });

  it('redirects a deep link to life-prep back to the home map for a younger child', async () => {
    const shell = await renderShell(AREA_PATH('life-prep'), {
      documents: savedProfiles([{ ...CHILD, band: 'band-9-12' }], CHILD.id),
    });
    await waitFor(() => expect(shell.router.state.location.pathname).toBe(HOME_PATH));
  });

  it('opens life-prep for a teen until a parent hides the place', async () => {
    const teen = { ...CHILD, band: 'band-13-17' } as const;
    const open = await renderShell(AREA_PATH('life-prep'), { documents: savedProfiles([teen], CHILD.id) });
    await screen.findByRole('button', { name: /paycheck/i });
    expect(open.router.state.location.pathname).toBe(AREA_PATH('life-prep'));

    cleanup();
    const hiddenModules = { places: ['life-prep'] satisfies 'life-prep'[], groups: [], topics: [] };
    const hidden = await renderShell(AREA_PATH('life-prep'), {
      documents: savedProfiles([teen], CHILD.id, { hiddenModules }),
    });
    await waitFor(() => expect(hidden.router.state.location.pathname).toBe(HOME_PATH));
  });

  it('keeps an age-restricted activity locked by direct address even when listed in shownActivities and foundActivities', async () => {
    const activitiesModule = await import('../registry/activities.ts');
    const sample = allActivityModules.find((m) => m.definition.id === 'same-amount')?.definition;
    if (sample === undefined) throw new Error('Missing same-amount');
    const restrictedSample = { ...sample, id: 'restricted-direct-fixture', restrictedTo: 'band-9-12' as const };
    const spy = vi
      .spyOn(activitiesModule, 'activityById')
      .mockImplementation((id) => (id === restrictedSample.id ? restrictedSample : undefined));
    try {
      const shell = await renderShell(ACTIVITY_PATH(restrictedSample.id), {
        documents: savedProfiles([CHILD], CHILD.id, {
          shownActivities: [restrictedSample.id],
          foundActivities: [restrictedSample.id],
        }),
      });
      await waitFor(() => expect(shell.router.state.location.pathname).toBe(AREA_PATH(restrictedSample.area)));
    } finally {
      spy.mockRestore();
    }
  });
});
