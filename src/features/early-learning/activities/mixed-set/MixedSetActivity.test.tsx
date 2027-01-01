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
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ActivityRun } from '../../../../activityShell/ActivityRun.tsx';
import { kitScheduler } from '../../../../activityShell/kitTime.ts';
import { SessionProvider } from '../../../../app/session/SessionProvider.tsx';
import { createSessionStore } from '../../../../app/session/sessionStore.ts';
import { createFakeBridge } from '../../../../app/session/testing/fakeBridge.ts';
import { installExtraClickGuard } from '../../../../app/theme/extraClicks.ts';
import { AudioProvider } from '../../../../audio/AudioProvider.tsx';
import { createAudioEngine } from '../../../../audio/audioEngine.ts';
import { CONTINUOUS } from '../../../../audio/sfx/continuous.ts';
import { ONE_SHOTS } from '../../../../audio/sfx/oneShots.ts';
import { FakeAudioContext } from '../../../../audio/testing/fakeAudioContext.ts';
import { isActivityVisible, resolveActivityVisibility } from '../../../../core/activityKit/visibility.ts';
import { asContentBand, asLookBand, type Band } from '../../../../core/bands.ts';
import { documentNames } from '../../../../core/platform/names.ts';
import { appDocument, profilesDocument, progressDocument } from '../../../../core/storage/schemas.ts';
import { STALL_HINT_MS } from '../../../toy-desktop/lessons/harness/useStallHint.ts';
import activity from './activity.ts';
import { strings } from './strings.ts';

beforeAll(async () => {
  await activity.load();
});

afterEach(cleanup);

function played(band: Band, difficulty = 1) {
  return {
    difficulty,
    recentRounds: [{ mistakes: 0, hintsUsed: 0, at: 1_700_000_000_000, level: difficulty, lookBand: band }],
    daysPracticed: ['2026-01-01'],
  };
}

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

async function mountMixedSet(playedIds: readonly string[], options: { voice?: FakeAudioContext; band?: Band } = {}) {
  const band = options.band ?? 'band-6-8';
  const activities = Object.fromEntries(playedIds.map((id) => [id, played(band)]));
  const fakeBridge = createFakeBridge({
    documents: {
      [documentNames.app]: JSON.stringify(appDocument.defaults()),
      [documentNames.profiles]: JSON.stringify({
        ...profilesDocument.defaults(),
        profiles: [{ id: 'kid', avatarId: 'fox', colorId: 'sky', band }],
      }),
      [documentNames.progress('kid')]: JSON.stringify({
        ...progressDocument.defaults(),
        activities,
      }),
    },
    test: { seed: 42 },
  });
  const store = createSessionStore({ bridge: fakeBridge.bridge });
  await store.start();
  store.chooseProfile('kid');
  await waitFor(() => expect(store.getSnapshot().activeProfile?.id).toBe('kid'));

  const voice = options.voice;
  const audio = createAudioEngine({
    environment: {
      createContext: () => voice?.asAudioContext() ?? null,
      clipUrl: (name) => (voice === undefined ? undefined : `app://bundle/assets/${name}`),
      fetchClip: () => Promise.resolve(new ArrayBuffer(8)),
      now: () => 0,
    },
    sfx: { oneShots: ONE_SHOTS, continuous: CONTINUOUS },
    testLog: true,
  });

  const root = createRootRoute({ component: () => <Outlet /> });
  const playRoute = createRoute({
    getParentRoute: () => root,
    path: '/play',
    component: () => (
      <ActivityRun definition={activity} lookBand={asLookBand(band)} contentBand={asContentBand(band)} />
    ),
  });
  const router = createRouter({
    routeTree: root.addChildren([playRoute]),
    history: createMemoryHistory({ initialEntries: ['/play'] }),
  });

  const view = render(
    <SessionProvider store={store}>
      <AudioProvider engine={audio}>
        <RouterProvider router={router} />
      </AudioProvider>
    </SessionProvider>,
  );

  return { view, audio, voice };
}

describe('MixedSetActivity', () => {
  it('restricts mixed-set to band-6-8 so parents cannot show it to band-3-5', () => {
    expect(activity.restrictedTo).toBe('band-6-8');
    const resolved = resolveActivityVisibility([activity], 'band-3-5', {
      hiddenActivities: [],
      shownActivities: [activity.id],
    });
    expect(isActivityVisible(activity, resolved)).toBe(false);
  });

  it('marks .ms-sub-stage data-extra-clicks-exempt for knock-knock, one-click-or-two, and typing games', async () => {
    const { view } = await mountMixedSet(['knock-knock', 'one-click-or-two', 'type-the-word']);
    const subStage = await waitFor(() => {
      const el = view.container.querySelector('.ms-sub-stage');
      if (el === null) throw new Error('missing .ms-sub-stage');
      return el;
    });
    expect(subStage.getAttribute('data-extra-clicks-exempt')).toBe('true');

    // Rapid double-clicks pass through even when "Ignore extra clicks" is installed.
    let now = 1000;
    const stopGuard = installExtraClickGuard(document, () => now);
    try {
      const probe = document.createElement('button');
      subStage.appendChild(probe);
      expect(pointerDown(probe, 1)).toBe(true);
      expect(click(probe)).toBe(true);
      now += 100;
      expect(pointerDown(probe, 2)).toBe(true);
      expect(click(probe)).toBe(true);
      expect(dblClick(probe)).toBe(true);
    } finally {
      stopGuard();
    }
  });

  it('does not mark .ms-sub-stage exempt for normal click games', async () => {
    const { view } = await mountMixedSet(['four-sided-shapes', 'find-the-slip-sum', 'find-the-slip-sentence']);
    const subStage = await waitFor(() => {
      const el = view.container.querySelector('.ms-sub-stage');
      if (el === null) throw new Error('missing .ms-sub-stage');
      return el;
    });
    expect(subStage.getAttribute('data-extra-clicks-exempt')).toBeNull();
  });

  it('waits for mixed-set intro speech to settle before mounting the first game', async () => {
    const voice = new FakeAudioContext();
    const { view, audio } = await mountMixedSet(['four-sided-shapes', 'find-the-slip-sum', 'find-the-slip-sentence'], {
      voice,
    });

    await waitFor(() => expect(view.container.querySelector('[data-mixed-ready="true"]')).not.toBeNull());
    await waitFor(() => expect(voice.sources.some((source) => source.started && !source.stopped)).toBe(true));

    // Intro instruction is still playing: first game must not have mounted or interrupted it.
    expect(view.container.querySelector('[data-mixed-intro-settled="false"]')).not.toBeNull();
    expect(view.container.querySelector('.ms-sub-stage')?.childElementCount).toBe(0);
    const introSource = voice.sources[0];
    expect(introSource?.stopped).toBe(false);
    expect(audio.testLog?.map((entry) => entry.name)).toEqual([strings.instruction.id]);

    // Finish the intro instruction clip; the first game now mounts and speaks its instruction.
    await act(async () => {
      introSource?.end();
      await Promise.resolve();
    });

    await waitFor(() => expect(view.container.querySelector('[data-mixed-intro-settled="true"]')).not.toBeNull());
    await waitFor(() => expect((audio.testLog?.length ?? 0) > 1).toBe(true));
  });

  it('reports parent speaking state to inner games so stall hints wait until speech ends', async () => {
    const clock = kitScheduler.pin(1_700_000_000_000);
    const voice = new FakeAudioContext();
    // All three are band-6-8 rounds lessons that use useStallHint (which reads isKitSpeaking / onKitSpeakingChange).
    const { view, audio } = await mountMixedSet(['parts-of-a-computer', 'in-and-out', 'wake-charge-sleep'], {
      voice,
    });

    // Wait for intro speech to start, then end it so the first sub-game mounts.
    await waitFor(() => expect(voice.sources.length).toBeGreaterThanOrEqual(1));
    await act(async () => {
      for (const source of voice.sources) if (source.started && !source.stopped) source.end();
      await Promise.resolve();
    });

    // Wait for the mounted sub-game to start speaking its own instruction.
    await waitFor(() => expect(view.container.querySelector('[data-mixed-intro-settled="true"]')).not.toBeNull());
    await waitFor(() => expect(voice.sources.some((source) => source.started && !source.stopped)).toBe(true));
    const spokenBeforeWait = audio.testLog?.length ?? 0;

    // While the sub-game's instruction is still playing, advancing past STALL_HINT_MS must not
    // trigger a hint over the instruction.
    await act(async () => {
      clock.advance(STALL_HINT_MS + 5_000);
      await Promise.resolve();
    });
    expect(audio.testLog?.length).toBe(spokenBeforeWait);

    // End the active speech; after STALL_HINT_MS of quiet, the stall hint now fires.
    await act(async () => {
      for (const source of voice.sources) if (source.started && !source.stopped) source.end();
      await Promise.resolve();
    });
    await act(async () => {
      clock.advance(STALL_HINT_MS + 50);
      await Promise.resolve();
    });
    expect((audio.testLog?.length ?? 0) > spokenBeforeWait).toBe(true);
  });
});
