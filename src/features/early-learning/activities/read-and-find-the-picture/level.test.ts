import { describe, expect, it } from 'vitest';
import { createRandom } from '../../../../core/activityKit/random.ts';
import { strings as emojiNames } from '../../../../core/strings/shared/emoji.ts';
import { LEARNED_EXCEPTIONS, untaughtWordsInText } from '../../reading/phonics.ts';
import {
  ALL_ANIMALS,
  ALL_PLACES,
  allowedPrepsFor,
  generateLevel,
  LEVEL1_ANIMALS,
  LEVEL1_PLACES,
  MAX_DIFFICULTY,
  PREPS_FOR_PLACE,
  sameScene,
  sceneKey,
  TIERS,
  type ReadAndFindThePictureLevel,
  type Scene,
} from './level.ts';
import { sceneSentenceText, sceneSpeech } from './strings.ts';

const SEEDS = Array.from({ length: 300 }, (_, index) => index * 2_411 + 13);

function sharedFeatureCount(a: Scene, b: Scene): number {
  let shared = 0;
  if (a.animal === b.animal) shared += 1;
  if (a.prep === b.prep) shared += 1;
  if (a.place === b.place) shared += 1;
  if (a.size === b.size) shared += 1;
  return shared;
}

/** Total features `scene` shares with all other scenes in `choices`. */
function similarityScore(scene: Scene, choices: readonly Scene[]): number {
  return choices
    .filter((other) => !sameScene(scene, other))
    .reduce((sum, other) => sum + sharedFeatureCount(scene, other), 0);
}

function problems(level: ReadAndFindThePictureLevel): string[] {
  const found: string[] = [];
  if (level.choices.filter((scene) => sameScene(scene, level.answer)).length !== 1) {
    found.push('the answer is not offered once');
  }
  if (new Set(level.choices.map(sceneKey)).size !== level.choices.length) {
    found.push('a scene repeats');
  }
  for (const scene of level.choices) {
    if (!PREPS_FOR_PLACE[scene.place].includes(scene.prep)) {
      found.push(`${scene.prep} is not allowed for ${scene.place}`);
    }
  }
  // Every choice must have the exact same similarity to the other choices so neither "most alike"
  // nor "odd one out" can leak the answer.
  const scores = level.choices.map((scene) => similarityScore(scene, level.choices));
  if (new Set(scores).size !== 1) {
    found.push(`picture similarity leak: scores ${scores.join(',')}`);
  }
  return found;
}

describe('read-and-find-the-picture', () => {
  it('uses plain emoji names and two natural spoken phrases per sentence', () => {
    for (const animal of ALL_ANIMALS) expect(emojiNames[animal].kind).toBe('spoken');
    for (const place of ALL_PLACES) expect(emojiNames[place].kind).toBe('spoken');
    const foxBed = { animal: 'fox', prep: 'on', place: 'bed', size: 'normal' } as const;
    expect(sceneSentenceText(foxBed)).toBe('The fox is on the bed.');
    expect(sceneSpeech(foxBed).map((handle) => handle.text)).toEqual(['The fox', 'is on the bed.']);

    const bigFrogBox = { animal: 'frog', prep: 'in', place: 'box', size: 'big' } as const;
    expect(sceneSentenceText(bigFrogBox)).toBe('The big frog is in the box.');
    expect(sceneSpeech(bigFrogBox).map((handle) => handle.text)).toEqual(['The big frog', 'is in the box.']);

    expect(PREPS_FOR_PLACE.van).not.toContain('under');
    for (const animal of ALL_ANIMALS) {
      for (const size of ['normal', 'big', 'little'] as const) {
        for (const place of ALL_PLACES) {
          for (const prep of PREPS_FOR_PLACE[place]) {
            expect(sceneSpeech({ animal, prep, place, size })).toHaveLength(2);
          }
        }
      }
    }
  });

  it('uses only decodable spellings taught by each tier phonics step', () => {
    for (const [index, tier] of TIERS.entries()) {
      const sizes: readonly Scene['size'][] = tier.useSize ? ['normal', 'big', 'little'] : ['normal'];
      for (const animal of tier.animals) {
        for (const place of tier.places) {
          for (const prep of allowedPrepsFor(place, tier)) {
            for (const size of sizes) {
              const sentence = sceneSentenceText({ animal, prep, place, size });
              expect(
                untaughtWordsInText(sentence, tier.phonicsStep, LEARNED_EXCEPTIONS),
                `level ${String(index + 1)} "${sentence}"`,
              ).toEqual([]);
            }
          }
        }
      }
    }
  });

  it('produces 45 unique decodable sentences at level 1', () => {
    const tier1 = TIERS[0];
    if (tier1 === undefined) throw new Error('missing tier 1');
    const sentences = new Set<string>();
    for (const animal of LEVEL1_ANIMALS) {
      for (const place of LEVEL1_PLACES) {
        for (const prep of allowedPrepsFor(place, tier1)) {
          sentences.add(sceneSentenceText({ animal, prep, place, size: 'normal' }));
        }
      }
    }
    expect(sentences.size).toBe(45);
  });

  it.each([
    [1, 3],
    [2, 3],
    [3, 4],
    [4, 4],
  ])('at difficulty %i offers %i symmetric scenes with the answer in every slot', (difficulty, count) => {
    const positions = new Set<number>();
    for (const seed of SEEDS) {
      const level = generateLevel(seed, difficulty, 'band-6-8');
      expect(problems(level), `seed ${String(seed)}`).toEqual([]);
      expect(level.choices).toHaveLength(count);
      positions.add(level.choices.findIndex((scene) => sameScene(scene, level.answer)));
    }
    expect([...positions].toSorted((a, b) => a - b)).toEqual(Array.from({ length: count }, (_, i) => i));
  });

  it.each([
    [1, 3],
    [2, 3],
    [3, 4],
    [4, 4],
  ])('cannot be won without reading at difficulty %i by picking the most alike or odd one out', (difficulty, count) => {
    const rounds = 2_000;
    const random = createRandom(99_000 + difficulty);
    let mostAlikeWins = 0;
    let oddOneOutWins = 0;
    let uniqueMostAlike = 0;
    let uniqueOddOneOut = 0;

    for (let seed = 0; seed < rounds; seed += 1) {
      const level = generateLevel(seed * 37 + 1, difficulty, 'band-6-8');
      const scores = level.choices.map((scene) => similarityScore(scene, level.choices));
      const max = Math.max(...scores);
      const min = Math.min(...scores);
      const mostAlike = level.choices.filter((_, index) => scores[index] === max);
      const oddOneOut = level.choices.filter((_, index) => scores[index] === min);
      if (mostAlike.length === 1) uniqueMostAlike += 1;
      if (oddOneOut.length === 1) uniqueOddOneOut += 1;
      if (sameScene(random.pick(mostAlike), level.answer)) mostAlikeWins += 1;
      if (sameScene(random.pick(oddOneOut), level.answer)) oddOneOutWins += 1;
    }

    const chance = 1 / count;
    expect(uniqueMostAlike).toBe(0);
    expect(uniqueOddOneOut).toBe(0);
    expect(mostAlikeWins / rounds).toBeGreaterThan(chance - 0.04);
    expect(mostAlikeWins / rounds).toBeLessThan(chance + 0.04);
    expect(oddOneOutWins / rounds).toBeGreaterThan(chance - 0.04);
    expect(oddOneOutWins / rounds).toBeLessThan(chance + 0.04);
  });

  it('includes size contrast at difficulty 4', () => {
    const sizedLevels = SEEDS.map((seed) => generateLevel(seed, 4, 'band-6-8')).filter(
      (level) => level.answer.size !== 'normal',
    );
    expect(sizedLevels.length).toBeGreaterThan(SEEDS.length / 4);
    const missingFlip = sizedLevels.filter((level) => {
      const flipped = level.answer.size === 'big' ? 'little' : 'big';
      return !level.choices.some(
        (scene) =>
          scene.animal === level.answer.animal &&
          scene.place === level.answer.place &&
          scene.prep === level.answer.prep &&
          scene.size === flipped,
      );
    });
    expect(missingFlip).toEqual([]);
  });

  it('repeats a round for the same seed', () => {
    expect(generateLevel(5, 2, 'band-6-8')).toEqual(generateLevel(5, 2, 'band-6-8'));
  });

  it.each([0, MAX_DIFFICULTY + 1, 1.5])('rejects difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-6-8')).toThrow(/difficulty 1 to 4, not/);
  });
});
