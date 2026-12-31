import { describe, expect, it } from 'vitest';
import type { ActivityDefinition } from '../core/activityKit/defineActivity.ts';
import {
  reviewAfter,
  REVIEW_GAP,
  startReview,
  wantedKeys,
  type MissedQuestion,
  type ReviewQueue,
} from '../core/activityKit/review.ts';
import { drawRound, FRESH_ATTEMPTS, questionOf, WANTED_ATTEMPTS } from '../core/activityKit/roundDraw.ts';
import { asContentBand, asLookBand, type Band } from '../core/bands.ts';
import { allActivityModules } from './activities.ts';

/**
 * Missed questions against every activity that brings them back, at the lowest, middle, and
 * highest level of every band. Many levels cannot ask what another level asks, and saved keys can come from an older version,
 * so a question out of reach must neither hold up the others nor be searched for every round.
 */

type Reviewing = Extract<ActivityDefinition, { kind: 'rounds' }>;

/** A key no level asks, as an older version may have saved. */
const OLD_KEY = 'a question from an older version';
/** The most levels a round draws when it has nothing to bring back. */
const PLAIN_DRAWS = FRESH_ATTEMPTS;

const levels = allActivityModules.flatMap(({ definition }) => {
  if (definition.kind !== 'rounds' || definition.review !== true) return [];
  return definition.bands.flatMap((band) => {
    const range = definition.difficulty[band];
    if (range === undefined) return [];
    const difficulties = Array.from({ length: range.max - range.min + 1 }, (_, index) => range.min + index);
    return [{ definition, band, difficulties, name: `${definition.id} ${band}` }];
  });
});

const keyAt = (definition: Reviewing, band: Band, difficulty: number, seed: number) =>
  questionOf(definition, definition.generateLevel(seed, difficulty, asContentBand(band), asLookBand(band)));

/** The first level that asks a question the level below it cannot, if the activity has one. */
function firstStepUp({ definition, band, difficulties }: (typeof levels)[number]) {
  for (const [index, difficulty] of difficulties.slice(1).entries()) {
    const below = difficulties[index] ?? difficulty;
    const asked = new Set(Array.from({ length: 2000 }, (_, seed) => keyAt(definition, band, below, seed)));
    const question = keyAt(definition, band, difficulty, 1234);
    if (!asked.has(question)) return { below, difficulty, question };
  }
  return null;
}

/** Plays clean rounds as the shell does, and reports what each asked and how much it drew. */
function play(definition: Reviewing, band: Band) {
  let queue: ReviewQueue;
  let missed: readonly MissedQuestion[];
  let round = 0;
  let asked: string[] = [];
  return {
    start(saved: readonly string[]) {
      const entries: MissedQuestion[] = saved.map((key) => ({ key, missedOn: '2026-12-01', cleanDays: [] }));
      queue = startReview(entries, '2026-12-02');
      missed = entries;
      asked = [];
    },
    round(difficulty: number) {
      let draws = 0;
      const { key, unreached } = drawRound({
        sessionSeed: 5,
        round,
        generate: (seed): unknown => {
          draws += 1;
          return definition.generateLevel(seed, difficulty, asContentBand(band), asLookBand(band));
        },
        keyOf: (level) => questionOf(definition, level),
        asked,
        wanted: wantedKeys(queue, round, difficulty),
      });
      ({ queue, missed } = reviewAfter(queue, missed, {
        key,
        round,
        clean: true,
        difficulty,
        unreached,
        today: '2026-12-02',
      }));
      round += 1;
      asked = [...asked, key];
      return { key, draws };
    },
  };
}

describe('every activity that brings missed questions back', () => {
  it('finds activities to check', () => {
    expect(levels.length).toBeGreaterThan(0);
  });

  // One test each, because every level draws many rounds and all of them together take many seconds.
  it.each(levels)(
    '$name asks a later question on time when an earlier one is out of reach, and searches for it once',
    ({ definition, band, difficulties }) => {
      const wrong: string[] = [];
      const sampled = new Set([0, 0.5, 1].map((at) => difficulties[Math.round(at * (difficulties.length - 1))] ?? 1));
      for (const difficulty of sampled) {
        const native = keyAt(definition, band, difficulty, 1234);
        const visit = play(definition, band);
        visit.start([OLD_KEY, native]);
        const rounds = Array.from({ length: 4 + REVIEW_GAP }, () => visit.round(difficulty));
        // The second saved question is due REVIEW_GAP rounds after the first, in round 1.
        const due = 1 + REVIEW_GAP;
        if (!rounds.slice(0, due + 1).some(({ key }) => key === native))
          wrong.push(`at ${String(difficulty)}: did not ask ${native}`);
        const searches = rounds.filter(({ draws }) => draws > PLAIN_DRAWS).length;
        const most = rounds.reduce((sum, { draws }) => sum + draws, 0);
        if (searches > 2 || most > WANTED_ATTEMPTS * 2 + rounds.length * PLAIN_DRAWS)
          wrong.push(`at ${String(difficulty)}: ${String(most)} draws in ${String(searches)} searches`);
      }
      expect(wrong).toEqual([]);
    },
  );

  it('finds a question to come back to', () => {
    expect(levels.some((level) => firstStepUp(level) !== null)).toBe(true);
  });

  it.each(levels)('$name brings a question back once the child is at a level that can ask it', (level) => {
    const step = firstStepUp(level);
    if (step === null) return;
    // Missed at the higher level, which the child then drops below and later returns to.
    const visit = play(level.definition, level.band);
    visit.start([step.question]);
    visit.round(step.below);
    visit.round(step.below);
    visit.round(step.below);
    expect(visit.round(step.difficulty).key).toBe(step.question);
  });
});
