import { describe, expect, it } from 'vitest';
import { drawRound, questionOf } from '../core/activityKit/roundDraw.ts';
import { asContentBand, asLookBand } from '../core/bands.ts';
import { allActivityModules } from './activities.ts';

/**
 * The shell remembers every question asked in a session, which needs each level of a rounds
 * activity to hold more than one. An early-learning level holds at least MIN_EARLY_QUESTIONS, so
 * a session of rounds does not go back and forth between two.
 */

const MIN_EARLY_QUESTIONS = 3;
const MIN_QUESTIONS = 2;
const SEEDS = Array.from({ length: 300 }, (_, index) => index * 7919 + 13);

describe('every rounds activity', () => {
  it('has enough different questions at every level of every band', () => {
    const thin: string[] = [];
    for (const { definition } of allActivityModules) {
      if (definition.kind !== 'rounds') continue;
      const least = definition.area === 'early-learning' ? MIN_EARLY_QUESTIONS : MIN_QUESTIONS;
      for (const band of definition.bands) {
        const range = definition.difficulty[band];
        if (range === undefined) continue;
        for (let difficulty = range.min; difficulty <= range.max; difficulty += 1) {
          const keys = new Set<string>();
          for (const seed of SEEDS) {
            const level: unknown = definition.generateLevel(seed, difficulty, asContentBand(band), asLookBand(band));
            keys.add(questionOf(definition, level));
            if (keys.size >= least) break;
          }
          if (keys.size < least)
            thin.push(`${definition.id} ${band} at ${String(difficulty)}: ${String(keys.size)} of ${String(least)}`);
        }
      }
    }
    expect(thin).toEqual([]);
  });

  it('keeps every question key of a reviewing activity short enough to save', () => {
    const long = allActivityModules.flatMap(({ definition }) => {
      if (definition.kind !== 'rounds' || definition.review !== true) return [];
      return definition.bands.flatMap((band) => {
        const range = definition.difficulty[band];
        if (range === undefined) return [];
        const level: unknown = definition.generateLevel(1, range.max, asContentBand(band), asLookBand(band));
        const key = definition.questionKey?.(level) ?? '';
        return key.length > 0 && key.length <= 100 ? [] : [`${definition.id} ${band}: "${key}"`];
      });
    });
    expect(long).toEqual([]);
  });

  it('avoids repeating questions within a session for every activity with a questionKey', () => {
    const checked: string[] = [];
    const repeats: string[] = [];
    for (const { definition } of allActivityModules) {
      if (definition.kind !== 'rounds' || definition.questionKey === undefined) continue;
      checked.push(definition.id);
      for (const band of definition.bands) {
        const range = definition.difficulty[band];
        if (range === undefined) continue;
        const sampled = new Set([range.min, Math.floor((range.min + range.max) / 2), range.max]);
        for (const difficulty of sampled) {
          const bank = new Set<string>();
          for (const seed of SEEDS) {
            bank.add(
              questionOf(definition, definition.generateLevel(seed, difficulty, asContentBand(band), asLookBand(band))),
            );
          }
          const asked: string[] = [];
          for (let round = 0; round < definition.roundsPerSession; round += 1) {
            const drawn = drawRound({
              sessionSeed: 42,
              round,
              generate: (seed): unknown =>
                definition.generateLevel(seed, difficulty, asContentBand(band), asLookBand(band)),
              keyOf: (level) => questionOf(definition, level),
              asked,
            });
            const uniqueSoFar = new Set(asked).size;
            if (asked.includes(drawn.key) && uniqueSoFar < bank.size) {
              repeats.push(
                `${definition.id} ${band} at ${String(difficulty)} round ${String(round)}: repeated "${drawn.key}" with only ${String(uniqueSoFar)} of ${String(bank.size)} asked`,
              );
            }
            asked.push(drawn.key);
          }
        }
      }
    }
    expect(checked.length).toBeGreaterThan(0);
    expect(repeats).toEqual([]);
  });
});
