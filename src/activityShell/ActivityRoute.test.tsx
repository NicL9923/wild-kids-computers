// @vitest-environment jsdom
import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { HOME_PATH } from '../app/paths.ts';
import { renderShell, savedProfiles } from '../app/testing/shellHarness.tsx';
import { allActivityModules } from '../registry/activities.ts';
import { ACTIVITY_PATH, AREA_PATH } from './paths.ts';

const CHILD = { id: 'kid', avatarId: 'fox', colorId: 'sky', band: 'band-3-5' } as const;
const ALL_ROBOT_IDS = allActivityModules
  .map((module) => module.definition)
  .filter((definition) => definition.area === 'robot-painter')
  .map((definition) => definition.id)
  .toSorted();

beforeAll(async () => {
  await import('../features/robot-painter/activities/robot-first-steps/RobotFirstStepsActivity.tsx');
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

describe('ActivityRoute and AreaScreen with all area games saved hidden', () => {
  it('opens a deep link to the reopened game', async () => {
    const shell = await renderShell(ACTIVITY_PATH('robot-first-steps'), {
      documents: savedProfiles([CHILD], CHILD.id, { hiddenActivities: ALL_ROBOT_IDS }),
    });
    await waitFor(() => expect(shell.router.state.location.pathname).toBe(ACTIVITY_PATH('robot-first-steps')));
  });

  it('redirects a deep link to a game that remains hidden back to its area', async () => {
    const shell = await renderShell(ACTIVITY_PATH('robot-free-draw'), {
      documents: savedProfiles([CHILD], CHILD.id, { hiddenActivities: ALL_ROBOT_IDS }),
    });
    await waitFor(() => expect(shell.router.state.location.pathname).toBe(AREA_PATH('robot-painter')));
    const tile = await screen.findByRole('button', { name: /First steps/i });
    expect(tile).toBeTruthy();
  });

  it('redirects a deep link to life-prep back to the home map when the area has no open games', async () => {
    for (const band of ['band-9-12', 'band-13-17'] as const) {
      cleanup();
      const shell = await renderShell(AREA_PATH('life-prep'), {
        documents: savedProfiles([{ ...CHILD, band }], CHILD.id),
      });
      await waitFor(() => expect(shell.router.state.location.pathname).toBe(HOME_PATH));
    }
  });
});
