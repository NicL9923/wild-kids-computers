// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import type { ComponentType } from 'react';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ActivityProps } from '../activityShell/kit.ts';
import { createFakeKit } from '../activityShell/testing/fakeKit.ts';
import { nextDifficulty, type DifficultyRange } from '../core/activityKit/difficulty.ts';
import { createRandom } from '../core/activityKit/random.ts';
import type { Band } from '../core/bands.ts';
import type { RoundOutcome } from '../core/storage/schemas.ts';
import { triesBeforeHint } from '../features/early-learning/choice/rules.ts';
import { allActivityModules } from './activities.ts';

/**
 * The difficulty model against every pick-one activity, played as it renders. A choice activity
 * is any rounds activity that shows the choice buttons, so a new one is covered without listing
 * it here. Each must tell the model how many answers it offered, and with those counts a child
 * who taps at random must stay near the bottom, a child who is nearly always right must reach
 * the top, and a child who is mostly wrong must be moved down.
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
  const { container, unmount } = render(<Component level={level} band={setting.band} kit={fake.kit} />);
  const offered = buttons(container).length;
  if (offered === 0) {
    unmount();
    return null;
  }
  for (let index = 0; index < offered; index += 1) {
    const button = buttons(container)[index];
    if (button !== undefined && !button.disabled) fireEvent.click(button);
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
          const level: unknown = definition.generateLevel(seed, difficulty, band);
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
