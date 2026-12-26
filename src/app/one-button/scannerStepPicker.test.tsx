// @vitest-environment jsdom
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StepPicker } from '../../activityShell/StepPicker.tsx';
import type { ActivityDefinition } from '../../core/activityKit/defineActivity.ts';
import { createAudioEngine } from '../../audio/audioEngine.ts';
import { AudioProvider } from '../../audio/AudioProvider.tsx';
import { CONTINUOUS } from '../../audio/sfx/continuous.ts';
import { ONE_SHOTS } from '../../audio/sfx/oneShots.ts';
import { documentNames } from '../../core/platform/names.ts';
import { appDocument, settingsDocument } from '../../core/storage/schemas.ts';
import robotFirstSteps from '../../features/robot-painter/activities/robot-first-steps/activity.ts';
import { SessionProvider } from '../session/SessionProvider.tsx';
import { createSessionStore } from '../session/sessionStore.ts';
import { createFakeBridge } from '../session/testing/fakeBridge.ts';
import { findScanRoot, installOneButtonScanner, scannableButtons } from './scanner.ts';

describe('StepPicker one-button scanning', () => {
  beforeEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  afterEach(() => {
    cleanup();
  });

  it('scans the real StepPicker markup including Go back, Replay, Mute, and step tiles', async () => {
    const definition: ActivityDefinition = robotFirstSteps;
    if (definition.kind !== 'sequence') throw new Error('Expected robot-first-steps to be a sequence activity');
    const profile = { id: 'kid', avatarId: 'fox', colorId: 'sky', band: 'band-3-5' } as const;
    const fake = createFakeBridge({
      documents: {
        [documentNames.app]: JSON.stringify({
          ...appDocument.defaults(),
          firstLaunchDone: true,
          lastActiveProfileId: profile.id,
        }),
        [documentNames.profiles]: JSON.stringify({ version: 1, profiles: [profile] }),
        [documentNames.settings(profile.id)]: JSON.stringify({
          ...settingsDocument.defaults(),
          oneButtonPlay: true,
        }),
      },
    });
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
    const store = createSessionStore({
      bridge: fake.bridge,
      audio,
      clock: { now: () => 0, monotonic: () => 0 },
    });
    await store.start();

    const rootRoute = createRootRoute({ component: () => <Outlet /> });
    const stepsRoute = createRoute({
      getParentRoute: () => rootRoute,
      path: '/',
      component: () => (
        <SessionProvider store={store}>
          <AudioProvider engine={audio}>
            <StepPicker definition={definition} reachable={2} onPick={() => undefined} />
          </AudioProvider>
        </SessionProvider>
      ),
    });
    const router = createRouter({
      routeTree: rootRoute.addChildren([stepsRoute]),
      history: createMemoryHistory({ initialEntries: ['/'] }),
    });

    render(<RouterProvider router={router} />);
    await waitFor(() => {
      expect(document.querySelector('[data-screen="steps"]')).not.toBeNull();
    });

    const root = findScanRoot(document);
    expect(root).toBe(document.querySelector('[data-screen="steps"]'));
    expect(root?.classList.contains('wk-activity-screen')).toBe(true);
    if (root === null) return;

    const buttons = scannableButtons(root);
    expect(buttons.some((button) => button.getAttribute('data-control') === 'exit')).toBe(true);
    expect(buttons.some((button) => button.getAttribute('data-control') === 'replay')).toBe(true);
    expect(buttons.some((button) => button.getAttribute('data-control') === 'mute')).toBe(true);
    expect(buttons.filter((button) => button.hasAttribute('data-step'))).toHaveLength(2);

    vi.useFakeTimers();
    const stop = installOneButtonScanner(document, { intervalMs: 1200 });
    act(() => {
      vi.runOnlyPendingTimers();
    });
    expect(document.querySelector('[data-scan-current="true"]')?.getAttribute('data-control')).toBe('exit');
    act(() => {
      vi.advanceTimersByTime(1200);
    });
    expect(document.querySelector('[data-scan-current="true"]')?.getAttribute('data-control')).toBe('replay');
    stop();
    vi.useRealTimers();
  });
});
