// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import type { ComponentType } from 'react';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ActivityProps } from '../activityShell/kit.ts';
import { createFakeKit } from '../activityShell/testing/fakeKit.ts';
import { nextDifficulty, type DifficultyRange } from '../core/activityKit/difficulty.ts';
import { createRandom } from '../core/activityKit/random.ts';
import { asContentBand, asLookBand, type Band } from '../core/bands.ts';
import type { RoundOutcome } from '../core/storage/schemas.ts';
import { strings as feedback } from '../core/strings/shared/feedback.ts';
import { triesBeforeHint } from '../features/early-learning/choice/rules.ts';
import { activityById, allActivityModules } from './activities.ts';

/**
 * The difficulty model against every pick-one activity, played as it renders. A choice activity
 * is any rounds activity that shows the choice buttons, so a new one is covered without listing
 * it here. Each must tell the model how many answers it offered, and with those counts a child
 * who taps at random must stay near the bottom, a child who is nearly always right must reach
 * the top, and a child who is mostly wrong must be moved down. Once a round's tries run out it
 * must also say why the answer is the answer.
 */

interface Setting {
  readonly band: Band;
  readonly difficulty: number;
}

interface ChoiceActivity {
  readonly id: string;
  readonly band: Band;
  readonly range: DifficultyRange;
  /** Answers offered at each difficulty. A difficulty with none is not a pick-one round. */
  readonly counts: Map<number, number>;
}

const SEEDS = [11, 4242];

type Component = ComponentType<ActivityProps<unknown, unknown>>;

function isComponent(value: unknown): value is Component {
  return typeof value === 'function';
}

interface Game {
  readonly Component: Component;
  /** The saved state a new profile has, for the activities that keep one. */
  readonly defaults: unknown;
}

const buttons = (container: HTMLElement) => [...container.querySelectorAll<HTMLButtonElement>('[data-tried]')];

/** Plays one rendered round to its end and returns how many answers it offered, or null. */
function playRound(Game: Game, level: unknown, setting: Setting): number | null {
  const { Component, defaults } = Game;
  const fake = createFakeKit({ state: { value: defaults, loaded: true, update: () => undefined } });
  const { container, unmount } = render(<Component level={level} band={asLookBand(setting.band)} kit={fake.kit} />);
  const offered = buttons(container).length;
  if (offered === 0) {
    unmount();
    return null;
  }
  const selectable = buttons(container).filter((button) => !button.disabled).length;
  expect(selectable, `${JSON.stringify(setting)} starts with at least two choices`).toBeGreaterThanOrEqual(2);
  expect(
    container.querySelectorAll('[data-hint="true"]').length,
    `${JSON.stringify(setting)} starts with no hint showing`,
  ).toBe(0);
  // Some activities leave the child to move on, such as after reading why, or ask more than one
  // question in a round (such as longer Read and find out passages).
  for (let step = 0; step < 5; step += 1) {
    const stepButtons = buttons(container);
    for (const button of stepButtons) {
      if (!button.disabled) fireEvent.click(button);
    }
    const next = container.querySelector<HTMLButtonElement>('[data-action="next"]');
    if (next === null) break;
    fireEvent.click(next);
    if (fake.calls.some((call) => call.call === 'round-complete')) break;
  }
  act(() => fake.scheduler.advance(60_000));
  const done = fake.calls.find((call) => call.call === 'round-complete');
  expect(done?.outcome, `${JSON.stringify(setting)} told the model its count`).toEqual({ choices: offered });
  unmount();
  return offered;
}

const found: ChoiceActivity[] = [];

beforeAll(async () => {
  for (const { definition } of allActivityModules) {
    if (definition.kind !== 'rounds' || definition.area !== 'early-learning') continue;
    const { default: loaded }: { default: unknown } = await definition.load();
    if (!isComponent(loaded)) throw new TypeError(`${definition.id} must default-export a component.`);
    const game = { Component: loaded, defaults: definition.state?.defaults() };
    for (const band of definition.bands) {
      const range = definition.difficulty[band];
      if (range === undefined) continue;
      const counts = new Map<number, number>();
      for (let difficulty = range.min; difficulty <= range.max; difficulty += 1) {
        for (const seed of SEEDS) {
          const level: unknown = definition.generateLevel(seed, difficulty, asContentBand(band), asLookBand(band));
          const offered = playRound(game, level, { band, difficulty });
          // The fewest answers at a difficulty is the easiest to guess, so it is the one to model.
          if (offered !== null) counts.set(difficulty, Math.min(offered, counts.get(difficulty) ?? offered));
        }
      }
      if (counts.size > 0) found.push({ id: definition.id, band, range, counts });
    }
    cleanup();
  }
}, 120_000);

/**
 * One round by a child who picks the answer with chance `skill` on each try, and otherwise a
 * wrong one. With no `skill` the child picks among the buttons left at random.
 */
function playedBy(skill: number | null, choices: number | undefined, random: () => number) {
  // A round that is not pick-one, such as turning a clock's hands, cannot be guessed.
  if (choices === undefined) {
    const solved = skill !== null && random() < skill;
    return { mistakes: solved ? 0 : 3, hintsUsed: 0 };
  }
  let mistakes = 0;
  while (mistakes < choices - 1 && random() >= (skill ?? 1 / (choices - mistakes))) mistakes += 1;
  return { mistakes, hintsUsed: mistakes >= triesBeforeHint(choices) ? 1 : 0, choices };
}

/** The level after each of `rounds` rounds, for one child in one activity. */
function levelsOver(activity: ChoiceActivity, skill: number | null, start: number, rounds: number, seed: number) {
  const random = createRandom(seed);
  const history: Pick<RoundOutcome, 'mistakes' | 'hintsUsed' | 'level' | 'choices'>[] = [];
  let level = start;
  return Array.from({ length: rounds }, () => {
    const outcome = playedBy(skill, activity.counts.get(level), () => random.next());
    history.push({ ...outcome, level, choices: outcome.choices });
    level = nextDifficulty(level, history.slice(-10), activity.range);
    return level;
  });
}

const SESSIONS = Array.from({ length: 200 }, (_, index) => index * 101 + 7);
const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

/** Every activity and band with more than one level that fails `ok`, with the number it got. */
function failing(
  measure: (activity: ChoiceActivity) => number,
  ok: (value: number, range: DifficultyRange) => boolean,
) {
  return found
    .filter((activity) => activity.range.max > activity.range.min)
    .map((activity) => ({
      activity: `${activity.id} ${activity.band}`,
      value: measure(activity),
      range: activity.range,
    }))
    .filter(({ value, range }) => !ok(value, range));
}

/** Activities whose picture is the whole explanation. */
const SEEN_NOT_SAID = new Set(['big-and-small']);

/**
 * Renders rounds, tapping answers from each end, until one runs out of tries, and returns what
 * was said then. A tap on the answer first ends the round, so another seed is tried.
 */
async function saidWhenTriesRunOut(activity: ChoiceActivity): Promise<readonly string[] | null> {
  const definition = activityById(activity.id);
  if (definition?.kind !== 'rounds') throw new Error(`${activity.id} is a rounds activity`);
  const { default: Component }: { default: unknown } = await definition.load();
  if (!isComponent(Component)) throw new TypeError(`${activity.id} must default-export a component.`);
  const [difficulty] = [...activity.counts.keys()].slice(-1);
  for (let seed = 1; seed <= 40; seed += 1) {
    const fake = createFakeKit({
      state: { value: definition.state?.defaults(), loaded: true, update: () => undefined },
    });
    const level: unknown = definition.generateLevel(
      seed,
      difficulty ?? activity.range.max,
      asContentBand(activity.band),
      asLookBand(activity.band),
    );
    const view = render(<Component level={level} band={asLookBand(activity.band)} kit={fake.kit} />);
    const offered = buttons(view.container).length;
    for (let index = 0; index < offered; index += 1) {
      const button = buttons(view.container)[seed % 2 === 0 ? index : offered - 1 - index];
      if (button !== undefined && !button.disabled) fireEvent.click(button);
      const hint = fake.calls.findIndex((call) => call.call === 'hint');
      if (hint >= 0) {
        const after = fake.calls.slice(hint).find((call) => call.call === 'say');
        view.unmount();
        return after?.ids ?? [];
      }
      if (fake.calls.some((call) => call.call === 'correct')) break;
    }
    view.unmount();
  }
  return null;
}

describe('every pick-one activity once the tries run out', () => {
  it('says "Here it is" and then why, unless the picture is the whole explanation', async () => {
    const wrong: string[] = [];
    for (const activity of found) {
      const said = await saidWhenTriesRunOut(activity);
      const explains = (said?.length ?? 0) > 1;
      if (said?.[0] !== feedback.hereItIs.id || explains === SEEN_NOT_SAID.has(activity.id)) {
        wrong.push(`${activity.id} ${activity.band}: ${JSON.stringify(said)}`);
      }
    }
    expect(wrong).toEqual([]);
  });
});

describe('the difficulty model in every pick-one activity', () => {
  it('finds the choice activities, two-answer ones among them', () => {
    const ids = new Set(found.map((activity) => activity.id));
    expect(ids.size).toBeGreaterThanOrEqual(20);
    expect([...ids]).toContain('letter-sounds');
    expect(found.some((activity) => [...activity.counts.values()].includes(2))).toBe(true);
  });

  it('keeps a child who taps at random near the bottom', () => {
    expect(
      failing(
        (activity) =>
          mean(SESSIONS.flatMap((seed) => levelsOver(activity, null, activity.range.min, 60, seed))) -
          activity.range.min,
        (above) => above <= 0.8,
      ),
    ).toEqual([]);
  });

  it('takes a child who is right 97% of the time to the top', () => {
    expect(
      failing(
        (activity) =>
          SESSIONS.filter((seed) =>
            levelsOver(activity, 0.97, activity.range.min, 80, seed).includes(activity.range.max),
          ).length / SESSIONS.length,
        (reached) => reached >= 0.95,
      ),
    ).toEqual([]);
  });

  it('steps a child who is mostly wrong down from the top', () => {
    expect(
      failing(
        (activity) => mean(SESSIONS.map((seed) => levelsOver(activity, 0.3, activity.range.max, 40, seed).at(-1) ?? 0)),
        (level, range) => level <= Math.max(range.min + 0.6, range.max - 2),
      ),
    ).toEqual([]);
  });
});
