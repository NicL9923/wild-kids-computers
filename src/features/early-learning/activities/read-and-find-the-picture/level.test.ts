import { describe, expect, it } from 'vitest';
import { strings as emojiNames } from '../../../../core/strings/shared/emoji.ts';
import {
  ALL_ANIMALS,
  ALL_PLACES,
  generateLevel,
  LEVEL1_ANIMALS,
  LEVEL1_PLACES,
  MAX_DIFFICULTY,
  PREPS_FOR_PLACE,
  sameScene,
  sceneKey,
  type ReadAndFindThePictureLevel,
} from './level.ts';
import { sceneSentenceText, sceneSpeech } from './strings.ts';

const SEEDS = Array.from({ length: 300 }, (_, index) => index * 2_411 + 13);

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
  // At least one wrong choice must differ by preposition so reading the preposition always matters.
  const wrong = level.choices.filter((scene) => !sameScene(scene, level.answer));
  if (
    !wrong.some(
      (scene) =>
        scene.animal === level.answer.animal && scene.place === level.answer.place && scene.prep !== level.answer.prep,
    )
  ) {
    found.push('no distractor varies the preposition');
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

  it('produces 45 unique sentences at level 1', () => {
    const sentences = new Set<string>();
    for (const animal of LEVEL1_ANIMALS) {
      for (const place of LEVEL1_PLACES) {
        for (const prep of PREPS_FOR_PLACE[place]) {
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
  ])('at difficulty %i offers %i distinct fair scenes with the answer in every slot', (difficulty, count) => {
    const positions = new Set<number>();
    for (const seed of SEEDS) {
      const level = generateLevel(seed, difficulty, 'band-6-8');
      expect(problems(level), `seed ${String(seed)}`).toEqual([]);
      expect(level.choices).toHaveLength(count);
      positions.add(level.choices.findIndex((scene) => sameScene(scene, level.answer)));
    }
    expect([...positions].toSorted((a, b) => a - b)).toEqual(Array.from({ length: count }, (_, i) => i));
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
