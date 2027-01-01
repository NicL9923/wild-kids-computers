// @vitest-environment jsdom
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useEffect, useRef, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { SessionProvider } from '../app/session/SessionProvider.tsx';
import { createSessionStore, type SessionStore } from '../app/session/sessionStore.ts';
import { createFakeBridge, type FakeBridge } from '../app/session/testing/fakeBridge.ts';
import { createAudioEngine, type AudioEngine } from '../audio/audioEngine.ts';
import { AudioProvider } from '../audio/AudioProvider.tsx';
import { CONTINUOUS } from '../audio/sfx/continuous.ts';
import { ONE_SHOTS } from '../audio/sfx/oneShots.ts';
import { FakeAudioContext } from '../audio/testing/fakeAudioContext.ts';
import { asContentBand, asLookBand, type Band } from '../core/bands.ts';
import { defineActivity, type ActivityDefinition } from '../core/activityKit/defineActivity.ts';
import { nextDifficulty } from '../core/activityKit/difficulty.ts';
import { roundSeed } from '../core/activityKit/random.ts';
import type { MissedQuestion } from '../core/activityKit/review.ts';
import { BridgeError } from '../core/platform/bridge.ts';
import { documentNames } from '../core/platform/names.ts';
import { localDateKey } from '../core/storage/progress.ts';
import { appDocument, progressDocument, settingsDocument } from '../core/storage/schemas.ts';
import { defineStrings } from '../core/strings/defineStrings.ts';
import { ActivityRun } from './ActivityRun.tsx';
import { useActivityKeys } from './activityKeys.ts';
import type { ActivityProps } from './kit.ts';
import { kitScheduler } from './kitTime.ts';
import { strings as appShellStrings } from '../app/shell/strings.ts';
import { strings as shellStrings } from './strings.ts';
import { ACTIVITY_LOAD_DEADLINE_MS, BETWEEN_ROUNDS_MS, IDLE_CHECK_MS } from './timing.ts';
import { strings as controls } from '../core/strings/shared/controls.ts';

const strings = defineStrings('run-fixture', {
  title: { text: 'Fixture' },
  goal: { text: 'Plays a fixture.', silent: 'parent' },
  say: { text: 'Do the thing.' },
  other: { text: 'Now the other thing.' },
});

const SEED = 99;
const PROFILE = { id: 'kid', avatarId: 'fox', colorId: 'sky', band: 'band-3-5' } as const;

/** A component that shows its level and lets the test act as the child. */
function Fixture({ level, kit }: ActivityProps<string, { taps: number }>) {
  return (
    <div>
      <p data-testid='level'>{level}</p>
      <button type='button' onClick={() => kit.roundComplete()}>
        done
      </button>
      <button type='button' onClick={() => kit.stepSolved()}>
        solved
      </button>
      <button type='button' onClick={() => kit.checkpoint()}>
        checkpoint
      </button>
      <button type='button' onClick={() => kit.recordPractice()}>
        practice
      </button>
      <button type='button' onClick={() => kit.feedback.wrong()}>
        wrong
      </button>
      <button type='button' onClick={() => kit.hint()}>
        hint
      </button>
      <button type='button' onClick={() => kit.setInstruction(strings.other)}>
        change
      </button>
      <button type='button' onClick={() => kit.setInstruction([strings.say, strings.other], { shown: strings.other })}>
        change, showing less
      </button>
      <button type='button' onClick={() => void kit.speak(strings.say)}>
        hear the hidden part
      </button>
      <button type='button' onClick={() => kit.feedback.correct({ say: strings.say })}>
        right
      </button>
      <button type='button' onClick={() => kit.scope.setTimeout(() => void kit.speak(strings.other), 500)}>
        later
      </button>
    </div>
  );
}

function StateFixture({ kit }: ActivityProps<string, { taps: number }>) {
  return (
    <button type='button' onClick={() => kit.state.update((state) => ({ taps: state.taps + 1 }))}>
      {`taps ${String(kit.state.value.taps)}`}
    </button>
  );
}

/** Free play that saves a tap count and calls the session checkpoint and hold when told to. */
function FreeFixture({ kit }: ActivityProps<string, { taps: number }>) {
  const release = useRef<(() => void) | null>(null);
  return (
    <div>
      <button type='button' onClick={() => kit.state.update((state) => ({ taps: state.taps + 1 }))}>
        {`taps ${String(kit.state.value.taps)}`}
      </button>
      <button type='button' onClick={() => kit.checkpoint()}>
        checkpoint
      </button>
      <button type='button' onClick={() => (release.current = kit.holdCheckpoint())}>
        hold
      </button>
      <button type='button' onClick={() => release.current?.()}>
        release
      </button>
    </div>
  );
}

const load = () => Promise.resolve({ default: Fixture });

/** Every kit object a component was given, to prove a re-render reuses the same one. */
const seenKits = new Set<unknown>();

function KitWatcher({ kit }: ActivityProps<string>) {
  const [renders, setRenders] = useState(0);
  seenKits.add(kit);
  return (
    <button type='button' onClick={() => setRenders(renders + 1)}>
      {`rendered ${String(renders)}`}
    </button>
  );
}

/** Everything of the rounds fixture but its id and load. */
function roundsFields(id: string) {
  return {
    id,
    area: 'early-learning',
    group: 'letters',
    order: 1,
    bands: ['band-3-5'],
    goal: strings.goal,
    title: strings.title,
    icon: { emoji: 'flower' },
    inputs: ['click'],
    instruction: strings.say,
    kind: 'rounds',
    difficulty: { 'band-3-5': { min: 2, max: 5 } },
    roundsPerSession: 2,
    generateLevel: (seed: number, difficulty: number) => `seed ${String(seed)} at ${String(difficulty)}`,
  } as const;
}

const rounds = defineActivity<string>({ ...roundsFields('run-rounds'), load });

const sequence = defineActivity<string>({
  id: 'run-steps',
  area: 'robot-painter',
  order: 1,
  bands: ['band-3-5'],
  goal: strings.goal,
  title: strings.title,
  icon: { emoji: 'flower' },
  inputs: ['click'],
  instruction: strings.say,
  load,
  kind: 'sequence',
  steps: [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
  stepsDirectory: null,
  generateLevel: (_seed, step) => `step ${String(step)}`,
});

const withState = defineActivity<string, { taps: number }>({
  id: 'run-state',
  area: 'toy-desktop',
  order: 1,
  bands: ['band-3-5'],
  goal: strings.goal,
  title: strings.title,
  icon: { emoji: 'flower' },
  inputs: ['click'],
  instruction: strings.say,
  state: { schema: z.object({ taps: z.int().min(0) }), defaults: () => ({ taps: 0 }) },
  load: () => Promise.resolve({ default: StateFixture }),
  kind: 'free',
  generateLevel: () => 'free',
});

const free = defineActivity<string, { taps: number }>({
  id: 'run-free',
  area: 'toy-desktop',
  order: 1,
  bands: ['band-3-5'],
  goal: strings.goal,
  title: strings.title,
  icon: { emoji: 'flower' },
  inputs: ['click'],
  instruction: strings.say,
  state: { schema: z.object({ taps: z.int().min(0) }), defaults: () => ({ taps: 0 }) },
  load: () => Promise.resolve({ default: FreeFixture }),
  kind: 'free',
  generateLevel: () => 'free',
});

interface Harness {
  store: SessionStore;
  audio: AudioEngine;
  clock: { mono: number };
  path: () => string;
  spoken: () => string[];
  unmount: () => void;
}

async function run(
  definition: ActivityDefinition,
  options: {
    furthestStep?: number;
    /** Questions saved as missed by an earlier visit. */
    missed?: MissedQuestion[];
    /** Initial progress for the activity under test. */
    initialProgress?: {
      difficulty?: number;
      recentRounds?: {
        mistakes: number;
        hintsUsed: number;
        at: number;
        level?: number;
        choices?: number;
        lookBand?: Band;
      }[];
      daysPracticed?: string[];
    };
    sessionMinutes?: number;
    band?: Band;
    contentBand?: Band;
    /** Omit the test difficulty pin so the activity picks its own starting difficulty. */
    omitTestDifficulty?: boolean;
    voice?: FakeAudioContext;
    /** A seed for one activity, ahead of the run's. */
    seeds?: Record<string, number>;
    /** Seeds or breaks the platform before the session starts. */
    prepare?: (fake: FakeBridge) => void;
  } = {},
): Promise<Harness> {
  const clock = { mono: 0 };
  const progress = progressDocument.defaults();
  if (options.furthestStep !== undefined) {
    progress.activities[definition.id] = { recentRounds: [], daysPracticed: [], furthestStep: options.furthestStep };
  }
  if (options.missed !== undefined) {
    progress.activities[definition.id] = { recentRounds: [], daysPracticed: [], missed: options.missed };
  }
  if (options.initialProgress !== undefined) {
    progress.activities[definition.id] = {
      recentRounds: options.initialProgress.recentRounds ?? [],
      daysPracticed: options.initialProgress.daysPracticed ?? [],
      ...(options.initialProgress.difficulty === undefined ? {} : { difficulty: options.initialProgress.difficulty }),
    };
  }
  const fake = createFakeBridge({
    documents: {
      app: JSON.stringify({ ...appDocument.defaults(), firstLaunchDone: true, lastActiveProfileId: PROFILE.id }),
      profiles: JSON.stringify({ version: 1, profiles: [PROFILE] }),
      [documentNames.settings(PROFILE.id)]: JSON.stringify({
        ...settingsDocument.defaults(),
        sessionLengthMinutes: options.sessionMinutes ?? null,
      }),
      [documentNames.progress(PROFILE.id)]: JSON.stringify(progress),
    },
    test: {
      seed: SEED,
      ...(options.omitTestDifficulty ? {} : { difficulty: 3 }),
      ...(options.seeds === undefined ? {} : { seeds: options.seeds }),
    },
  });
  options.prepare?.(fake);
  const audio = createAudioEngine({
    // With a voice, every string has a clip that plays until the test ends it.
    environment: options.voice
      ? {
          createContext: () => options.voice?.asAudioContext() ?? null,
          clipUrl: (clip) => `app://bundle/${clip}`,
          fetchClip: () => Promise.resolve(new ArrayBuffer(8)),
          now: () => 0,
        }
      : {
          createContext: () => null,
          clipUrl: () => undefined,
          fetchClip: () => Promise.reject(new Error('no clips in unit tests')),
          now: () => 0,
        },
    sfx: { oneShots: ONE_SHOTS, continuous: CONTINUOUS },
    testLog: true,
  });
  const store = createSessionStore({
    bridge: fake.bridge,
    audio,
    clock: { now: () => 0, monotonic: () => clock.mono },
  });
  await store.start();

  function Run() {
    const band = options.band ?? 'band-3-5';
    const contentBand = options.contentBand ?? band;
    return <ActivityRun definition={definition} lookBand={asLookBand(band)} contentBand={asContentBand(contentBand)} />;
  }
  const rootRoute = createRootRoute({ component: Outlet });
  const routes = ['/play', '/closing', '/area/$areaId'].map((path) =>
    createRoute({ getParentRoute: () => rootRoute, path, component: path === '/play' ? Run : Landed }),
  );
  const router = createRouter({
    routeTree: rootRoute.addChildren(routes),
    history: createMemoryHistory({ initialEntries: ['/play'] }),
  });
  const view = render(
    <SessionProvider store={store}>
      <AudioProvider engine={audio}>
        <RouterProvider router={router} />
      </AudioProvider>
    </SessionProvider>,
  );
  await screen.findByRole('button', { name: controls.replay.text });
  return {
    store,
    audio,
    clock,
    path: () => router.state.location.pathname,
    spoken: () => (audio.testLog ?? []).filter((entry) => entry.kind === 'voice').map((entry) => entry.name),
    unmount: view.unmount,
  };
}

/** The child plays until the monotonic clock reads `until`, doing something at least once a minute. */
function playUntil(h: Harness, until: number): void {
  h.store.notePlay();
  while (h.clock.mono < until) {
    h.clock.mono = Math.min(until, h.clock.mono + 60_000);
    h.store.notePlay();
  }
}

function Landed() {
  return <p>landed</p>;
}

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
async function advance(ms: number): Promise<void> {
  await act(async () => {
    kitScheduler.manual?.advance(ms);
  });
}
const level = () => screen.findByTestId('level');

beforeEach(() => {
  kitScheduler.pin(1_700_000_000_000);
});

afterEach(cleanup);

describe('a rounds activity', () => {
  it('starts at the test difficulty, speaks the instruction, and shows the level from the round seed', async () => {
    const h = await run(rounds);
    expect((await level()).textContent).toBe(`seed ${String(roundSeed(SEED, 0))} at 3`);
    expect(h.spoken()).toContain(strings.say.id);
    click(controls.replay.text);
    expect(h.spoken().filter((id) => id === strings.say.id)).toHaveLength(2);
  });

  it('takes a seed pinned for this activity ahead of the run seed, so a test can pick each question', async () => {
    await run(rounds, { seeds: { 'run-rounds': 4, 'another-activity': 5 } });
    expect((await level()).textContent).toBe(`seed ${String(roundSeed(4, 0))} at 3`);
  });

  it('records a clean round with its level, rests, then plays the next round at the next difficulty', async () => {
    const h = await run(rounds);
    await level();
    click('done');
    await screen.findByTestId('level');
    expect(document.querySelector('.wk-activity-stage')?.getAttribute('data-resting')).toBe('true');
    const recorded = h.store.getSnapshot().progress.activities[rounds.id];
    expect(
      recorded?.recentRounds.map(({ mistakes, hintsUsed, level: played }) => ({ mistakes, hintsUsed, played })),
    ).toEqual([{ mistakes: 0, hintsUsed: 0, played: 3 }]);
    // One clean round is not enough to go up.
    expect(recorded?.difficulty).toBe(3);

    await advance(BETWEEN_ROUNDS_MS - 1);
    expect((await level()).textContent).toBe(`seed ${String(roundSeed(SEED, 0))} at 3`);
    await advance(1);
    expect((await level()).textContent).toBe(`seed ${String(roundSeed(SEED, 1))} at 3`);
    expect(document.querySelector('.wk-activity-stage')?.getAttribute('data-resting')).toBe('false');
  });

  it('waits for the speech in progress before the next round, so no sentence is cut off', async () => {
    const voice = new FakeAudioContext();
    await run(rounds, { voice });
    await level();
    click('done');
    await advance(BETWEEN_ROUNDS_MS);
    // The instruction clip is still playing, so the round rests.
    expect((await level()).textContent).toBe(`seed ${String(roundSeed(SEED, 0))} at 3`);
    await act(async () => {
      for (const source of voice.sources) if (source.started && !source.stopped) source.end();
      await Promise.resolve();
    });
    expect((await level()).textContent).toBe(`seed ${String(roundSeed(SEED, 1))} at 3`);
  });

  it('counts mistakes and hints for the difficulty model, and a second completion in a round does nothing', async () => {
    const h = await run(rounds);
    await level();
    click('wrong');
    click('wrong');
    click('hint');
    click('done');
    click('done');
    const recorded = h.store.getSnapshot().progress.activities[rounds.id];
    expect(recorded?.recentRounds.map(({ mistakes, hintsUsed }) => ({ mistakes, hintsUsed }))).toEqual([
      { mistakes: 2, hintsUsed: 1 },
    ]);
    // Three slips lower the level by one, within the band's range.
    expect(recorded?.difficulty).toBe(nextDifficulty(3, [{ mistakes: 2, hintsUsed: 1, level: 3 }], { min: 2, max: 5 }));
    expect(recorded?.difficulty).toBe(2);
    expect(document.querySelectorAll('.wk-feedback-mark[data-kind="wrong"]')).toHaveLength(2);
  });

  it('shows the calm finish screen after the session rounds, and play again continues the rounds', async () => {
    await run(rounds);
    await level();
    click('done');
    await advance(BETWEEN_ROUNDS_MS);
    await level();
    click('done');
    await advance(BETWEEN_ROUNDS_MS);
    const again = await screen.findByRole('button', { name: shellStrings.playAgain.text });
    expect(screen.getByRole('button', { name: shellStrings.goBack.text })).toBeTruthy();
    fireEvent.click(again);
    // Two clean rounds at 3 raised the level to 4.
    expect((await level()).textContent).toBe(`seed ${String(roundSeed(SEED, 2))} at 4`);
  });

  it('goes back to the area from the finish screen', async () => {
    const h = await run(rounds);
    await level();
    click('done');
    await advance(BETWEEN_ROUNDS_MS);
    await level();
    click('done');
    await advance(BETWEEN_ROUNDS_MS);
    fireEvent.click(await screen.findByRole('button', { name: shellStrings.goBack.text }));
    await screen.findByText('landed');
    expect(h.path()).toBe('/area/early-learning');
  });

  it('lets a round finish when the session time runs out, then goes to the closing screen', async () => {
    const h = await run(rounds, { sessionMinutes: 5 });
    await level();
    playUntil(h, 6 * 60_000);
    // Time is up during the round, and the round goes on.
    click('wrong');
    expect(h.path()).toBe('/play');
    click('done');
    await advance(BETWEEN_ROUNDS_MS);
    await screen.findByText('landed');
    expect(h.path()).toBe('/closing');
  });

  it('keeps playing while time remains', async () => {
    const h = await run(rounds, { sessionMinutes: 5 });
    await level();
    playUntil(h, 4 * 60_000);
    click('done');
    await advance(BETWEEN_ROUNDS_MS);
    expect((await level()).textContent).toBe(`seed ${String(roundSeed(SEED, 1))} at 3`);
  });

  it('replays a changed instruction, and the next round starts with the main one again', async () => {
    const h = await run(rounds);
    await level();
    click('change');
    expect(h.spoken().at(-1)).toBe(strings.other.id);
    click(controls.replay.text);
    expect(h.spoken().at(-1)).toBe(strings.other.id);
    click('done');
    await advance(BETWEEN_ROUNDS_MS);
    await level();
    click(controls.replay.text);
    expect(h.spoken().at(-1)).toBe(strings.say.id);
  });

  it('shows only the text it is given while replay says the whole instruction', async () => {
    const h = await run(rounds);
    await level();
    click('change, showing less');
    expect(document.querySelector('.wk-instruction-text')?.textContent).toBe(strings.other.text);
    // Replay starts the whole spoken instruction, which begins with the string the line hides.
    const before = h.spoken().length;
    click(controls.replay.text);
    expect(h.spoken().slice(before)[0]).toBe(strings.say.id);
  });

  it('cancels the activity timers when the child leaves', async () => {
    const h = await run(rounds);
    await level();
    click('later');
    h.unmount();
    await advance(1000);
    expect(h.spoken()).not.toContain(strings.other.id);
    expect(kitScheduler.manual?.pending()).toBe(0);
  });

  it('runs the activity timers while the child stays', async () => {
    const h = await run(rounds);
    await level();
    click('later');
    await advance(500);
    expect(h.spoken()).toContain(strings.other.id);
  });
});

/** A round that asks one of twenty questions and brings missed ones back. */
const reviewing = defineActivity<string>({
  ...roundsFields('run-review'),
  roundsPerSession: 20,
  generateLevel: (seed: number) => `question ${String(seed % 20)}`,
  questionKey: (question: string) => question,
  review: true,
  load,
});

const asked = async () => (await level()).textContent;
const missedOf = (h: Harness) => h.store.getSnapshot().progress.activities[reviewing.id]?.missed;
async function finishRound(): Promise<void> {
  click('done');
  await advance(BETWEEN_ROUNDS_MS);
}

describe('the questions of a visit', () => {
  it('never asks the question just played again', async () => {
    // The seeds of the first two rounds ask the same thing; every other seed asks another.
    const same = [roundSeed(SEED, 0), roundSeed(SEED, 1)];
    const definition = defineActivity<string>({
      ...roundsFields('run-repeat'),
      generateLevel: (seed: number) => (same.includes(seed) ? 'same' : 'other'),
      questionKey: (question: string) => question,
      load,
    });
    await run(definition);
    expect(await asked()).toBe('same');
    await finishRound();
    expect(await asked()).toBe('other');
  });

  it('remembers every question asked earlier in the visit, not only the last', async () => {
    const bank = ['alpha', 'beta', 'gamma'];
    const definition = defineActivity<string>({
      ...roundsFields('run-repeat-session'),
      roundsPerSession: 3,
      generateLevel: (seed: number) => bank[seed % bank.length] ?? 'alpha',
      questionKey: (question: string) => question,
      load,
    });
    await run(definition);
    const seen: string[] = [];
    for (let round = 0; round < 3; round += 1) {
      const value = await asked();
      expect(value).not.toBeNull();
      seen.push(value ?? '');
      if (round < 2) await finishRound();
    }
    expect(new Set(seen).size).toBe(3);
  });

  it('saves a missed question and brings it back three rounds later', async () => {
    const h = await run(reviewing);
    const today = localDateKey(new Date(kitScheduler.now()));
    const missed = await asked();
    click('wrong');
    await finishRound();
    expect(missedOf(h)).toEqual([{ key: missed, missedOn: today, cleanDays: [] }]);
    const between: (string | null)[] = [];
    for (let round = 1; round < 3; round += 1) {
      between.push(await asked());
      await finishRound();
    }
    expect(between).not.toContain(missed);
    expect(await asked()).toBe(missed);
    await finishRound();
    // Right later in the same visit, so it still comes back next time.
    expect(missedOf(h)).toEqual([{ key: missed, missedOn: today, cleanDays: [] }]);
  });

  it('brings a saved question back in the next visit, records the first clean day, and retires on a second day', async () => {
    const twoDaysAgo = localDateKey(new Date(kitScheduler.now() - 2 * 86_400_000));
    const yesterday = localDateKey(new Date(kitScheduler.now() - 86_400_000));
    const today = localDateKey(new Date(kitScheduler.now()));
    const h1 = await run(reviewing, {
      missed: [{ key: 'question 7', missedOn: twoDaysAgo, cleanDays: [] }],
    });
    await finishRound();
    expect(await asked()).toBe('question 7');
    await finishRound();
    expect(missedOf(h1)).toEqual([{ key: 'question 7', missedOn: twoDaysAgo, cleanDays: [today] }]);

    cleanup();
    const h2 = await run(reviewing, {
      missed: [{ key: 'question 7', missedOn: twoDaysAgo, cleanDays: [yesterday] }],
    });
    await finishRound();
    expect(await asked()).toBe('question 7');
    await finishRound();
    expect(missedOf(h2)).toEqual([]);
  });

  it('brings a later saved question back when the one before it cannot be asked here', async () => {
    await run(reviewing, {
      missed: [
        { key: 'a question from another level', missedOn: '2026-01-01', cleanDays: [] },
        { key: 'question 7', missedOn: '2026-01-01', cleanDays: [] },
      ],
    });
    for (let round = 0; round < 4; round += 1) await finishRound();
    expect(await asked()).toBe('question 7');
  });

  it('saves nothing for an activity that does not review', async () => {
    const h = await run(rounds);
    await level();
    click('wrong');
    click('done');
    expect(h.store.getSnapshot().progress.activities[rounds.id]?.missed).toBeUndefined();
  });
});

describe('a sequence activity', () => {
  it('goes straight to the first step, records reaching the next, and moves on', async () => {
    const h = await run(sequence);
    expect((await level()).textContent).toBe('step 0');
    click('done');
    expect(h.store.getSnapshot().progress.activities[sequence.id]?.furthestStep).toBe(1);
    await advance(BETWEEN_ROUNDS_MS);
    expect((await level()).textContent).toBe('step 1');
  });

  it('opens the next step as soon as a step is solved, even when the child stays', async () => {
    const h = await run(sequence);
    expect((await level()).textContent).toBe('step 0');
    click('solved');
    expect(h.store.getSnapshot().progress.activities[sequence.id]?.furthestStep).toBe(1);
    await advance(BETWEEN_ROUNDS_MS);
    // Still on the solved step: solving does not end it.
    expect((await level()).textContent).toBe('step 0');
  });

  it('records the practice day on partway progress without advancing furthestStep', async () => {
    const h = await run(sequence);
    await level();
    expect(h.store.getSnapshot().progress.activities[sequence.id]).toBeUndefined();
    click('practice');
    const saved = h.store.getSnapshot().progress.activities[sequence.id];
    expect(saved?.daysPracticed).toHaveLength(1);
    expect(saved?.furthestStep).toBeUndefined();
    expect(saved?.recentRounds).toEqual([]);
  });

  it('records free play practice day on the first action, not on opening', async () => {
    const h = await run(free);
    await screen.findByRole('button', { name: 'checkpoint' });
    expect(h.store.getSnapshot().progress.activities[free.id]).toBeUndefined();
    click('checkpoint');
    const saved = h.store.getSnapshot().progress.activities[free.id];
    expect(saved?.daysPracticed).toHaveLength(1);
    expect(saved?.difficulty).toBeUndefined();
    expect(saved?.furthestStep).toBeUndefined();
    expect(saved?.recentRounds).toEqual([]);
  });

  it('shows stepLabel in the step picker with number and label', async () => {
    const labeled = defineActivity<string>({
      id: 'run-steps-labeled',
      area: 'robot-painter',
      order: 1,
      bands: ['band-3-5'],
      goal: strings.goal,
      title: strings.title,
      icon: { emoji: 'flower' },
      inputs: ['click'],
      instruction: strings.say,
      load,
      kind: 'sequence',
      steps: [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
      stepsDirectory: null,
      generateLevel: (_seed, step) => `step ${String(step)}`,
      stepLabel: (step) => `Step ${step.id.toUpperCase()}`,
    });
    await run(labeled, { furthestStep: 1 });
    expect(await screen.findByRole('button', { name: '1: Step A' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '2: Step B' })).toBeTruthy();
    expect(screen.getByText('Step A')).toBeTruthy();
  });

  it('loads step pictures lazily in the step picker and falls back to the number on failure', async () => {
    const baseSeq = {
      area: 'robot-painter' as const,
      order: 1,
      bands: ['band-3-5'] as const,
      goal: strings.goal,
      title: strings.title,
      icon: { emoji: 'flower' as const },
      inputs: ['click'] as const,
      instruction: strings.say,
      load,
      kind: 'sequence' as const,
      steps: [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
      stepsDirectory: null,
      generateLevel: (_seed: number, step: number) => `step ${String(step)}`,
    };
    const pictured = defineActivity<string>({
      ...baseSeq,
      id: 'run-steps-pictured',
      loadStepPicture: () =>
        Promise.resolve({
          default: ({ step }: { readonly step: { readonly id: string } }) => (
            <span data-testid={`pic-${step.id}`}>{`pic-${step.id}`}</span>
          ),
        }),
    });
    await run(pictured, { furthestStep: 1 });
    expect(await screen.findByTestId('pic-a')).toBeTruthy();
    expect(screen.getByTestId('pic-b')).toBeTruthy();
    cleanup();

    const broken = defineActivity<string>({
      ...baseSeq,
      id: 'run-steps-broken-pic',
      loadStepPicture: () => Promise.reject(new Error('missing preview')),
    });
    await run(broken, { furthestStep: 0 });
    await level();
    cleanup();
    await run(broken, { furthestStep: 1 });
    const button = await screen.findByRole('button', { name: '1' });
    expect(button.querySelector('.wk-step-number')?.textContent).toBe('1');
  });

  it('never lowers the furthest step when an earlier step is solved again', async () => {
    const h = await run(sequence, { furthestStep: 2 });
    fireEvent.click(await screen.findByRole('button', { name: '1' }));
    await level();
    click('solved');
    expect(h.store.getSnapshot().progress.activities[sequence.id]?.furthestStep).toBe(2);
  });

  it('lets a child who reached a later step pick any step up to it, and no further', async () => {
    await run(sequence, { furthestStep: 1 });
    // Steps one and two are shown; step three is not reached yet and is not shown at all.
    expect(await screen.findByRole('button', { name: '1' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '2' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: '3' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '2' }));
    expect((await level()).textContent).toBe('step 1');
  });

  it('comes back to the picker after the last step', async () => {
    const h = await run(sequence, { furthestStep: 2 });
    fireEvent.click(await screen.findByRole('button', { name: '3' }));
    expect((await level()).textContent).toBe('step 2');
    click('done');
    expect(h.store.getSnapshot().progress.activities[sequence.id]?.furthestStep).toBe(2);
    await advance(BETWEEN_ROUNDS_MS);
    expect(await screen.findByRole('button', { name: '3' })).toBeTruthy();
  });

  it('routes to the closing screen when picking a step after the session limit is reached', async () => {
    const h = await run(sequence, { furthestStep: 2, sessionMinutes: 5 });
    const stepButton = await screen.findByRole('button', { name: '2' });
    playUntil(h, 6 * 60_000);
    fireEvent.click(stepButton);
    await screen.findByText('landed');
    expect(h.path()).toBe('/closing');
  });
});

describe('the resting and closing input gate', () => {
  it('ignores window key presses and new kit speech during resting while letting completion speech finish', async () => {
    const keyCalls: string[] = [];
    function KeyRoundsFixture({ level: roundLevel, kit }: ActivityProps<string>) {
      useActivityKeys(kit, (event) => {
        keyCalls.push(event.key);
        void kit.speak(strings.other);
      });
      return (
        <div>
          <p data-testid='level'>{roundLevel}</p>
          <button
            type='button'
            onClick={() => {
              kit.feedback.correct({ say: strings.other });
              kit.roundComplete();
              void kit.speak(strings.say);
            }}
          >
            finish
          </button>
        </div>
      );
    }
    const keyRounds = defineActivity<string>({
      ...roundsFields('run-key-resting'),
      load: () => Promise.resolve({ default: KeyRoundsFixture }),
    });
    const voice = new FakeAudioContext();
    const h = await run(keyRounds, { voice });
    await level();
    // The level can show a moment before the round speaks, and a click in between would count both.
    await waitFor(() => expect(h.spoken()).toContain(strings.say.id));
    const spokenBeforeFinish = h.spoken().length;

    click('finish');
    expect(document.querySelector('.wk-activity-stage')?.getAttribute('data-resting')).toBe('true');
    // Completion speech started right before roundComplete is allowed to play; speech started after is gated.
    expect(h.spoken().slice(spokenBeforeFinish)).toEqual([strings.other.id]);

    // Window keydown while resting must not invoke the activity handler or start new speech.
    fireEvent.keyDown(window, { key: 'a' });
    fireEvent.keyDown(window, { key: 'b' });
    expect(keyCalls).toEqual([]);
    expect(h.spoken().slice(spokenBeforeFinish)).toEqual([strings.other.id]);

    // Still waiting for the in-progress completion clip at BETWEEN_ROUNDS_MS.
    await advance(BETWEEN_ROUNDS_MS);
    expect((await level()).textContent).toBe(`seed ${String(roundSeed(SEED, 0))} at 3`);

    // Ending the already-playing clips advances on schedule to round 1.
    await act(async () => {
      for (const source of voice.sources) if (source.started && !source.stopped) source.end();
      await Promise.resolve();
    });
    expect((await level()).textContent).toBe(`seed ${String(roundSeed(SEED, 1))} at 3`);
  });

  it('ignores window key presses and new kit speech during free-play closing so closing does not stall', async () => {
    const keyCalls: string[] = [];
    function KeyFreeFixture({ kit }: ActivityProps<string>) {
      useActivityKeys(kit, (event) => {
        keyCalls.push(event.key);
        void kit.speak(strings.other);
      });
      return (
        <div>
          <button type='button' onClick={() => kit.checkpoint()}>
            checkpoint
          </button>
          <button type='button' onClick={() => kit.scope.setTimeout(() => void kit.speak(strings.other), 100)}>
            delayed speak
          </button>
        </div>
      );
    }
    const keyFree = defineActivity<string>({
      id: 'run-free-key-closing',
      area: 'toy-desktop',
      order: 1,
      bands: ['band-3-5'],
      goal: strings.goal,
      title: strings.title,
      icon: { emoji: 'flower' },
      inputs: ['click'],
      instruction: strings.say,
      load: () => Promise.resolve({ default: KeyFreeFixture }),
      kind: 'free',
      generateLevel: () => 'free',
    });
    const voice = new FakeAudioContext();
    const h = await run(keyFree, { sessionMinutes: 5, voice });
    const checkpointButton = await screen.findByRole('button', { name: 'checkpoint' });
    const spokenBefore = h.spoken().length;

    // Schedule a delayed kit.speak that will fire during the closing rest window.
    click('delayed speak');
    // End the initial instruction clip so nothing is playing when closing starts.
    await act(async () => {
      for (const source of voice.sources) if (source.started && !source.stopped) source.end();
      await Promise.resolve();
    });
    playUntil(h, 5 * 60_000);
    fireEvent.click(checkpointButton);
    expect(document.querySelector('.wk-activity-stage')?.getAttribute('data-resting')).toBe('true');

    fireEvent.keyDown(window, { key: 'z' });
    await advance(100);
    expect(keyCalls).toEqual([]);
    expect(h.spoken().slice(spokenBefore)).toEqual([]);

    await advance(BETWEEN_ROUNDS_MS - 100);
    await screen.findByText('landed');
    expect(h.path()).toBe('/closing');
  });
});

describe('the session length in free play', () => {
  const LIMIT_MINUTES = 5;
  const LIMIT_MS = LIMIT_MINUTES * 60_000;

  async function playFree(): Promise<Harness> {
    const h = await run(free, { sessionMinutes: LIMIT_MINUTES });
    await screen.findByRole('button', { name: 'taps 0' });
    return h;
  }

  it.each([
    ['keeps playing at a checkpoint just before the limit', LIMIT_MS - 1, '/play'],
    ['rests, then shows the closing screen, at a checkpoint once the limit is reached', LIMIT_MS, '/closing'],
  ])('%s', async (_case, playedMs, path) => {
    const h = await playFree();
    playUntil(h, playedMs);
    click('checkpoint');
    await advance(BETWEEN_ROUNDS_MS - 1);
    expect(h.path()).toBe('/play');
    await advance(1);
    expect(h.path()).toBe(path);
  });

  it('takes no input while it rests before the closing screen, and keeps what the child saved', async () => {
    const h = await playFree();
    click('taps 0');
    playUntil(h, LIMIT_MS);
    click('checkpoint');
    expect(screen.getByText('taps 1').closest('[inert]')).not.toBeNull();
    await advance(BETWEEN_ROUNDS_MS);
    await screen.findByText('landed');
    expect(h.store.getSnapshot().activityStates[free.id]?.state).toEqual({ taps: 1 });
  });

  it('checks on its own after a while with no input, for an activity that never calls the checkpoint', async () => {
    const h = await playFree();
    playUntil(h, LIMIT_MS);
    await advance(IDLE_CHECK_MS - 1_000);
    // The child moves the pointer, so the quiet starts again.
    fireEvent.pointerMove(window, { clientX: 10, clientY: 10 });
    await advance(IDLE_CHECK_MS - 1);
    expect(h.path()).toBe('/play');
    await advance(1);
    await advance(BETWEEN_ROUNDS_MS);
    expect(h.path()).toBe('/closing');
  });

  it('keeps waiting for quiet whatever fraction of a millisecond the clock starts at', async () => {
    // The page clock reads fractions. From this start, an idle check that measured the quiet by
    // subtracting clock readings came out a hair short, and its wait of a hair re-ran forever.
    const start = vi.spyOn(performance, 'now').mockReturnValue(1002.6694897427832);
    kitScheduler.pin(1_700_000_000_000);
    start.mockRestore();
    const h = await playFree();
    playUntil(h, LIMIT_MS);
    await advance(IDLE_CHECK_MS - 1_000);
    fireEvent.keyDown(window, { key: 'a' });
    await advance(IDLE_CHECK_MS);
    await advance(BETWEEN_ROUNDS_MS);
    expect(h.path()).toBe('/closing');
  });

  it('keeps playing after a while with no input while time remains', async () => {
    const h = await playFree();
    playUntil(h, LIMIT_MS - 1);
    await advance(IDLE_CHECK_MS + BETWEEN_ROUNDS_MS);
    expect(h.path()).toBe('/play');
  });

  it('waits for a hold to let go, then closes', async () => {
    const h = await playFree();
    playUntil(h, LIMIT_MS);
    click('hold');
    click('checkpoint');
    await advance(IDLE_CHECK_MS * 2 + BETWEEN_ROUNDS_MS);
    expect(h.path()).toBe('/play');
    click('release');
    await advance(BETWEEN_ROUNDS_MS);
    expect(h.path()).toBe('/closing');
  });

  it('lets a rounds activity check the session limit at calm points without idle auto-close', async () => {
    const h = await run(rounds, { sessionMinutes: LIMIT_MINUTES });
    await level();

    // Before the limit, checkpoint keeps playing.
    playUntil(h, LIMIT_MS - 1);
    click('checkpoint');
    await advance(BETWEEN_ROUNDS_MS);
    expect(h.path()).toBe('/play');

    // Completing round 0 leaves round 1 able to checkpoint cleanly.
    const roundZeroLevel = (await level()).textContent;
    click('done');
    await advance(BETWEEN_ROUNDS_MS);
    expect((await level()).textContent).not.toBe(roundZeroLevel);

    // Past the limit, idle alone does not close a rounds activity (unlike free play).
    playUntil(h, LIMIT_MS);
    await advance(IDLE_CHECK_MS * 2 + BETWEEN_ROUNDS_MS);
    expect(h.path()).toBe('/play');

    // Calling checkpoint at a calm point rests, then moves to the closing screen.
    click('checkpoint');
    expect(document.querySelector('.wk-activity-stage')?.getAttribute('data-resting')).toBe('true');
    await advance(BETWEEN_ROUNDS_MS - 1);
    expect(h.path()).toBe('/play');
    await advance(1);
    await screen.findByText('landed');
    expect(h.path()).toBe('/closing');
  });

  it('throws for a sequence activity, which checks the session between its steps', async () => {
    await run(sequence);
    await level();
    const errors: unknown[] = [];
    const onError = (event: ErrorEvent) => {
      errors.push(event.error);
      event.preventDefault();
    };
    window.addEventListener('error', onError);
    click('checkpoint');
    window.removeEventListener('error', onError);
    expect(String(errors[0])).toMatch(/run-steps is not free play/);
  });
});

describe('stepSolved outside a sequence', () => {
  it('throws for a rounds activity, which has no steps to open', async () => {
    await run(rounds);
    await level();
    const errors: unknown[] = [];
    const onError = (event: ErrorEvent) => {
      errors.push(event.error);
      event.preventDefault();
    };
    window.addEventListener('error', onError);
    click('solved');
    window.removeEventListener('error', onError);
    expect(String(errors[0])).toMatch(/run-rounds has no steps/);
  });
});

describe('the kit across renders', () => {
  it.each([
    ['rounds', 'run-rounds-watch'],
    ['free', 'run-free-watch'],
  ] as const)('stays the same object when a %s activity renders again', async (kind, id) => {
    const common = {
      id,
      area: 'early-learning',
      group: 'letters',
      order: 1,
      bands: ['band-3-5'],
      goal: strings.goal,
      title: strings.title,
      icon: { emoji: 'flower' },
      inputs: ['click'],
      instruction: strings.say,
      load: () => Promise.resolve({ default: KitWatcher }),
    } as const;
    const definition =
      kind === 'rounds'
        ? defineActivity<string>({
            ...common,
            kind: 'rounds',
            difficulty: { 'band-3-5': { min: 1, max: 2 } },
            roundsPerSession: 2,
            generateLevel: () => 'level',
          })
        : defineActivity<string>({ ...common, kind: 'free', generateLevel: () => 'free' });
    seenKits.clear();
    await run(definition);
    fireEvent.click(await screen.findByRole('button', { name: 'rendered 0' }));
    fireEvent.click(await screen.findByRole('button', { name: 'rendered 1' }));
    await screen.findByRole('button', { name: 'rendered 2' });
    expect(seenKits.size).toBe(1);
  });

  it('keeps the same kit object and does not drop a hold when saved state updates', async () => {
    const kits = new Set<unknown>();
    function HoldingStateFixture({ kit }: ActivityProps<string, { taps: number }>) {
      kits.add(kit);
      const { holdCheckpoint } = kit;
      const [holding, setHolding] = useState(false);
      useEffect(() => (holding ? holdCheckpoint() : undefined), [holding, holdCheckpoint]);
      return (
        <div>
          <button type='button' onClick={() => setHolding(true)}>
            hold
          </button>
          <button type='button' onClick={() => kit.state.update((s) => ({ taps: s.taps + 1 }))}>
            {`taps ${String(kit.state.value.taps)}`}
          </button>
          <button type='button' onClick={() => kit.checkpoint()}>
            checkpoint
          </button>
        </div>
      );
    }
    const definition = defineActivity<string, { taps: number }>({
      id: 'run-stable-state',
      area: 'toy-desktop',
      order: 1,
      bands: ['band-3-5'],
      goal: strings.goal,
      title: strings.title,
      icon: { emoji: 'flower' },
      inputs: ['click'],
      instruction: strings.say,
      state: { schema: z.object({ taps: z.int().min(0) }), defaults: () => ({ taps: 0 }) },
      load: () => Promise.resolve({ default: HoldingStateFixture }),
      kind: 'free',
      generateLevel: () => 'free',
    });
    const h = await run(definition, { sessionMinutes: 5 });
    await screen.findByRole('button', { name: 'taps 0' });
    playUntil(h, 5 * 60_000);
    click('hold');
    click('checkpoint');
    click('taps 0');
    await screen.findByRole('button', { name: 'taps 1' });
    await advance(BETWEEN_ROUNDS_MS * 2);
    // The hold stayed active across the saved-state update, so the session did not close.
    expect(h.path()).toBe('/play');
    expect(kits.size).toBe(1);
  });

  it('preserves an instruction set directly in a child mount effect without clobbering it', async () => {
    function DirectInstructionFixture({ kit }: ActivityProps<string>) {
      useEffect(() => {
        kit.setInstruction(strings.other);
      }, [kit]);
      return <p data-testid='direct'>ready</p>;
    }
    const definition = defineActivity<string>({
      ...roundsFields('run-direct-instruction'),
      load: () => Promise.resolve({ default: DirectInstructionFixture }),
    });
    const h = await run(definition);
    await screen.findByTestId('direct');
    expect(h.spoken()).toEqual([strings.other.id]);
    click(controls.replay.text);
    expect(h.spoken()).toEqual([strings.other.id, strings.other.id]);
  });

  it('replays a changed instruction even when replay is pressed in the same tick before React commits', async () => {
    const h = await run(rounds);
    await level();
    act(() => {
      click('change');
      click(controls.replay.text);
    });
    expect(h.spoken().slice(-2)).toEqual([strings.other.id, strings.other.id]);
  });

  it('keeps the same kit object when stepSolved records progress in a sequence activity', async () => {
    const kits = new Set<unknown>();
    let instructionEffectRuns = 0;
    function SequenceKitFixture({ kit }: ActivityProps<string>) {
      kits.add(kit);
      useEffect(() => {
        instructionEffectRuns += 1;
        kit.setInstruction(strings.other);
      }, [kit]);
      return (
        <button type='button' onClick={() => kit.stepSolved()}>
          solve step
        </button>
      );
    }
    const definition = defineActivity<string>({
      id: 'run-sequence-stable-kit',
      area: 'robot-painter',
      order: 1,
      bands: ['band-3-5'],
      goal: strings.goal,
      title: strings.title,
      icon: { emoji: 'flower' },
      inputs: ['click'],
      instruction: strings.say,
      load: () => Promise.resolve({ default: SequenceKitFixture }),
      kind: 'sequence',
      steps: [{ id: 'a' }, { id: 'b' }],
      stepsDirectory: null,
      generateLevel: (_seed, step) => `step ${String(step)}`,
    });
    await run(definition);
    const solveButton = await screen.findByRole('button', { name: 'solve step' });
    const runsBefore = instructionEffectRuns;
    fireEvent.click(solveButton);
    expect(kits.size).toBe(1);
    expect(instructionEffectRuns).toBe(runsBefore);
  });
});

describe('an activity with saved state', () => {
  it('reads and updates its state through the session', async () => {
    const h = await run(withState);
    const button = await screen.findByRole('button', { name: 'taps 0' });
    fireEvent.click(button);
    await screen.findByRole('button', { name: 'taps 1' });
    expect(h.store.getSnapshot().activityStates[withState.id]?.state).toEqual({ taps: 1 });
  });

  it('does not start on defaults when its state cannot be read, and starts with the saved state on try again', async () => {
    const name = documentNames.activity(PROFILE.id, withState.id);
    const h = await run(withState, {
      prepare: (fake) => {
        fake.documents.set(name, JSON.stringify({ version: 1, state: { taps: 4 } }));
        fake.failNext('read', name, new BridgeError('io', 'disk busy'));
      },
    });
    await screen.findByRole('heading', { name: shellStrings.notOpened.text });
    expect(h.spoken()).toContain(shellStrings.notOpened.id);
    expect(screen.queryByRole('button', { name: /^taps/ })).toBeNull();

    click(appShellStrings.tryAgain.text);
    await screen.findByRole('button', { name: 'taps 4' });
  });
});

/** A rounds activity whose first load is decided by the test, and whose later loads work. */
function slowToLoad(id: string) {
  const first: { answer: (module: { default: typeof Fixture }) => void; fail: (error: Error) => void } = {
    answer: () => undefined,
    fail: () => undefined,
  };
  let calls = 0;
  const definition = defineActivity<string>({
    ...roundsFields(id),
    load: () => {
      calls += 1;
      if (calls > 1) return Promise.resolve({ default: Fixture });
      return new Promise<{ default: typeof Fixture }>((resolve, reject) => {
        first.answer = resolve;
        first.fail = reject;
      });
    },
  });
  return { definition, first, calls: () => calls };
}

function Broken(): never {
  throw new Error('a bug in the activity');
}

describe('an activity whose component does not load', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows a calm screen with the way out and one try again after the deadline, ignores the late load, and plays on try again', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'], shouldAdvanceTime: true });
    const slow = slowToLoad('run-slow');
    const h = await run(slow.definition);
    // Real time also moves these timers a little, so the check before the deadline keeps a margin.
    await act(async () => {
      vi.advanceTimersByTime(ACTIVITY_LOAD_DEADLINE_MS / 2);
    });
    expect(screen.queryByRole('heading', { name: shellStrings.notOpened.text })).toBeNull();
    await act(async () => {
      vi.advanceTimersByTime(ACTIVITY_LOAD_DEADLINE_MS / 2);
    });
    await screen.findByRole('heading', { name: shellStrings.notOpened.text });
    expect(h.spoken()).toContain(shellStrings.notOpened.id);
    expect(screen.getByRole('button', { name: controls.goBack.text })).toBeDefined();
    expect(screen.getByRole('button', { name: controls.soundOff.text })).toBeDefined();

    // The load that answers after the deadline does not put a game under the screen.
    await act(async () => {
      slow.first.answer({ default: Fixture });
    });
    expect(screen.queryByTestId('level')).toBeNull();

    click(appShellStrings.tryAgain.text);
    expect((await level()).textContent).toBe(`seed ${String(roundSeed(SEED, 0))} at 3`);
    expect(slow.calls()).toBe(2);
  });

  it('shows the same screen when loading fails, and the way out still goes to the area', async () => {
    const slow = slowToLoad('run-broken');
    const h = await run(slow.definition);
    await act(async () => {
      slow.first.fail(new Error('chunk missing'));
    });
    await screen.findByRole('heading', { name: shellStrings.notOpened.text });
    click(controls.goBack.text);
    await screen.findByText('landed');
    expect(h.path()).toBe('/area/early-learning');
  });

  it('leaves an error that is not a load failure to the router, instead of offering to load again', async () => {
    const shown: unknown[] = [];
    const spy = vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => void shown.push(...args));
    const definition = defineActivity<string>({
      ...roundsFields('run-buggy'),
      load: () => Promise.resolve({ default: Broken }),
    });
    await run(definition).catch(() => undefined);
    await waitFor(() => {
      expect(shown.some((entry) => String(entry).includes('a bug in the activity'))).toBe(true);
    });
    spy.mockRestore();
    expect(screen.queryByRole('heading', { name: shellStrings.notOpened.text })).toBeNull();
  });

  it('forgets a failed load when leaving the activity so returning tries loading again', async () => {
    const slow = slowToLoad('run-reenter');
    const firstVisit = await run(slow.definition);
    await act(async () => {
      slow.first.fail(new Error('chunk missing'));
    });
    await screen.findByRole('heading', { name: shellStrings.notOpened.text });
    // Child leaves via exit without clicking "Try again".
    firstVisit.unmount();

    await run(slow.definition);
    expect((await level()).textContent).toBe(`seed ${String(roundSeed(SEED, 0))} at 3`);
    expect(slow.calls()).toBe(2);
  });

  it('forgets a load that fails after the child already left while it was still pending', async () => {
    const slow = slowToLoad('run-reenter-after-pending-fail');
    const firstVisit = await run(slow.definition);
    // Child leaves before the chunk finishes or fails.
    firstVisit.unmount();
    await act(async () => {
      slow.first.fail(new Error('chunk missing'));
      await Promise.resolve();
    });

    await run(slow.definition);
    expect((await level()).textContent).toBe(`seed ${String(roundSeed(SEED, 0))} at 3`);
    expect(slow.calls()).toBe(2);
  });
});

describe('the caption', () => {
  it('shows the instruction line words, never the part it leaves out until it is answered', async () => {
    const h = await run(rounds);
    await level();
    expect(h.audio.caption).toBe('Do the thing.');

    click('change, showing less');
    expect(h.audio.caption).toBe('Now the other thing.');
    click('right');
    expect(h.audio.caption).toBe('Do the thing.');
    click('change, showing less');
    click('hear the hidden part');
    expect(h.audio.caption).toBe('Now the other thing.');
    click(controls.replay.text);
    expect(h.audio.caption).toBe('Now the other thing.');
    await waitFor(() => expect(h.spoken().slice(-2)).toEqual([strings.say.id, strings.other.id]));

    // Once answered, the hidden part is no secret.
    click('right');
    expect(h.audio.caption).toBe('Do the thing.');
    click('hear the hidden part');
    expect(h.audio.caption).toBe('Do the thing.');
  });

  it('is cleared when the child leaves', async () => {
    const h = await run(rounds);
    await level();
    h.unmount();
    expect(h.audio.caption).toBe('');
  });
});

describe('LookBand and ContentBand separation', () => {
  it('passes lookBand to the component and kit while passing contentBand and lookBand to generateLevel', async () => {
    const seen: { gen?: [string, string]; props?: [string, string | undefined]; kit?: [string, string] } = {};
    const olderOnly = defineActivity<{ seed: number; difficulty: number }>({
      id: 'run-split-bands',
      area: 'computer-skills',
      order: 1,
      bands: ['band-9-12'],
      goal: strings.goal,
      title: strings.title,
      icon: { emoji: 'flower' },
      inputs: ['click'],
      instruction: strings.say,
      kind: 'rounds',
      difficulty: { 'band-9-12': { min: 4, max: 8 } },
      roundsPerSession: 2,
      generateLevel: (seed, difficulty, contentBand, lookBand) => {
        seen.gen = [contentBand, lookBand];
        return { seed, difficulty };
      },
      load: () =>
        Promise.resolve({
          default: ({ level: lv, band, contentBand, kit }: ActivityProps<{ seed: number; difficulty: number }>) => {
            seen.props = [band, contentBand];
            seen.kit = [kit.lookBand, kit.contentBand];
            return <p data-testid='level'>{`seed ${String(lv.seed)} at ${String(lv.difficulty)}`}</p>;
          },
        }),
    });

    const h = await run(olderOnly, { band: 'band-6-8', contentBand: 'band-9-12', omitTestDifficulty: true });
    // A 6-8 child opening a 9-12 activity starts at the bottom of the 9-12 range (4), not the middle (6).
    expect((await level()).textContent).toBe(`seed ${String(roundSeed(SEED, 0))} at 4`);
    expect(seen.gen).toEqual(['band-9-12', 'band-6-8']);
    expect(seen.props).toEqual(['band-6-8', 'band-9-12']);
    expect(seen.kit).toEqual(['band-6-8', 'band-9-12']);
    h.unmount();
  });

  it('grows past the band ceiling in place without restarting the visit, keeping lookBand fixed', async () => {
    const seen: { round: number | undefined; difficulty: number; contentBand: string | undefined; lookBand: string }[] =
      [];
    const growing = defineActivity<{ difficulty: number }>({
      id: 'run-growing',
      area: 'early-learning',
      group: 'numbers',
      order: 1,
      bands: ['band-3-5', 'band-6-8'],
      goal: strings.goal,
      title: strings.title,
      icon: { emoji: 'flower' },
      inputs: ['click'],
      instruction: strings.say,
      kind: 'rounds',
      difficulty: { 'band-3-5': { min: 1, max: 4 }, 'band-6-8': { min: 3, max: 8 } },
      roundsPerSession: 4,
      generateLevel: (_seed, difficulty) => ({ difficulty }),
      load: () =>
        Promise.resolve({
          default: ({ level: lv, band, contentBand, kit, round }: ActivityProps<{ difficulty: number }>) => {
            seen.push({ round, difficulty: lv.difficulty, contentBand, lookBand: band });
            return (
              <div>
                <p data-testid='level'>{`level ${String(lv.difficulty)} round ${String(round)}`}</p>
                <button type='button' onClick={() => kit.roundComplete()}>
                  done
                </button>
              </div>
            );
          },
        }),
    });

    const yesterday = kitScheduler.now() - 86_400_000;
    const fourYesterday = Array.from({ length: 4 }, (_, i) => ({
      mistakes: 0,
      hintsUsed: 0,
      level: 4,
      lookBand: 'band-3-5' as const,
      at: yesterday + i * 60_000,
    }));
    const h = await run(growing, {
      band: 'band-3-5',
      omitTestDifficulty: true,
      initialProgress: { difficulty: 4, recentRounds: fourYesterday, daysPracticed: ['2026-01-01'] },
    });

    expect((await level()).textContent).toBe('level 4 round 0');
    expect(seen.at(-1)).toEqual({ round: 0, difficulty: 4, contentBand: 'band-3-5', lookBand: 'band-3-5' });

    // Finishing round 0 cleanly makes 5 clean rounds at level 4 across 2 days -> grows in place to level 5 (round 1).
    await finishRound();
    expect((await level()).textContent).toBe('level 5 round 1');
    expect(seen.at(-1)).toEqual({ round: 1, difficulty: 5, contentBand: 'band-6-8', lookBand: 'band-3-5' });
    const saved = h.store.getSnapshot().progress.activities[growing.id];
    expect(saved?.secured).toEqual({ lookBand: 'band-3-5', level: 4 });
    expect(saved?.difficulty).toBe(5);
    expect(saved?.recentRounds.at(-1)?.lookBand).toBe('band-3-5');
    h.unmount();
  });

  it('records lastStepSolved only when the final step of a sequence is solved, not the second-to-last', async () => {
    const h = await run(sequence, { band: 'band-3-5' });
    // sequence has 3 steps (indices 0, 1, 2). Solve step 0 -> furthestStep 1, no lastStepSolved.
    click('done');
    await advance(BETWEEN_ROUNDS_MS);
    expect(h.store.getSnapshot().progress.activities[sequence.id]?.furthestStep).toBe(1);
    expect(h.store.getSnapshot().progress.activities[sequence.id]?.lastStepSolved).toBeUndefined();

    // Solve step 1 (second-to-last) -> furthestStep becomes 2 (last index), still NO lastStepSolved!
    click('done');
    await advance(BETWEEN_ROUNDS_MS);
    expect(h.store.getSnapshot().progress.activities[sequence.id]?.furthestStep).toBe(2);
    expect(h.store.getSnapshot().progress.activities[sequence.id]?.lastStepSolved).toBeUndefined();

    // Solve step 2 (the actual final step) -> lastStepSolved records band-3-5.
    click('done');
    await advance(BETWEEN_ROUNDS_MS);
    expect(h.store.getSnapshot().progress.activities[sequence.id]?.lastStepSolved).toEqual(['band-3-5']);
    h.unmount();
  });
});

function MultiStepFixture({ kit }: ActivityProps<string>) {
  return (
    <div>
      <button type='button' onClick={() => kit.feedback.correct()}>
        mark right
      </button>
      <button type='button' onClick={() => kit.setInstruction(strings.other)}>
        next step
      </button>
      <button type='button' onClick={() => kit.setInstruction(strings.other, { speak: false })}>
        silent update
      </button>
      <button type='button' onClick={() => kit.setInstruction(strings.say)}>
        same step
      </button>
      <button
        type='button'
        onClick={() => {
          kit.feedback.wrong();
          kit.setInstruction(strings.other);
        }}
      >
        wrong with a hint
      </button>
    </div>
  );
}

describe('clearing feedback marks between steps', () => {
  it('still marks a wrong try whose hint changes the instruction', async () => {
    const multiStep = defineActivity<string>({
      ...roundsFields('run-hint-marks'),
      load: () => Promise.resolve({ default: MultiStepFixture }),
    });
    const h = await run(multiStep);
    await screen.findByRole('button', { name: 'wrong with a hint' });
    click('wrong with a hint');
    expect(document.querySelectorAll('.wk-feedback-mark[data-kind="wrong"]')).toHaveLength(1);

    // Once the child has seen it, the next step clears it like any other.
    click('same step');
    expect(document.querySelectorAll('.wk-feedback-mark')).toHaveLength(0);
    h.unmount();
  });

  it('clears old marks immediately when a round moves to a new spoken instruction, but keeps them on silent or unchanged updates', async () => {
    const multiStep = defineActivity<string>({
      ...roundsFields('run-multistep-marks'),
      load: () => Promise.resolve({ default: MultiStepFixture }),
    });

    const h = await run(multiStep);
    await screen.findByRole('button', { name: 'mark right' });
    click('mark right');
    expect(document.querySelectorAll('.wk-feedback-mark[data-kind="correct"]')).toHaveLength(1);

    // Repeating the same instruction does not wipe the current step's mark.
    click('same step');
    expect(document.querySelectorAll('.wk-feedback-mark[data-kind="correct"]')).toHaveLength(1);

    // A silent replay update does not wipe the mark either.
    click('silent update');
    expect(document.querySelectorAll('.wk-feedback-mark[data-kind="correct"]')).toHaveLength(1);

    // Moving to a new spoken step clears old marks right away before the 900ms timer expires.
    click('same step');
    expect(document.querySelectorAll('.wk-feedback-mark')).toHaveLength(0);

    click('mark right');
    expect(document.querySelectorAll('.wk-feedback-mark[data-kind="correct"]')).toHaveLength(1);
    click('next step');
    expect(document.querySelectorAll('.wk-feedback-mark')).toHaveLength(0);

    // Starting the next pointer or keyboard action clears an old mark before the next step paints.
    click('mark right');
    expect(document.querySelectorAll('.wk-feedback-mark[data-kind="correct"]')).toHaveLength(1);
    fireEvent.pointerDown(screen.getByRole('button', { name: 'same step' }));
    expect(document.querySelectorAll('.wk-feedback-mark')).toHaveLength(0);

    click('mark right');
    expect(document.querySelectorAll('.wk-feedback-mark[data-kind="correct"]')).toHaveLength(1);
    fireEvent.keyDown(screen.getByRole('button', { name: 'same step' }), { key: 'Enter' });
    expect(document.querySelectorAll('.wk-feedback-mark')).toHaveLength(0);
    h.unmount();
  });
});
