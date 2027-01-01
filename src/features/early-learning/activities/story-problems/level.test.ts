import { describe, expect, it } from 'vitest';
import { generateLevel, MAX_STORY_DIFFICULTY, STORY_SETTINGS, type StoryLevel } from './level.ts';

const SEEDS = Array.from({ length: 200 }, (_, index) => index * 4_421 + 9);

function problems(level: StoryLevel): string[] {
  const found: string[] = [];
  if (level.choices.filter((c) => c === level.answer).length !== 1) found.push('answer not offered once');
  if (new Set(level.choices).size !== level.choices.length) found.push('duplicate choices');
  if (level.answer < 1) found.push('answer must be positive');
  if (level.choices.some((c) => c < 1 || c > 28)) found.push('choice out of plausible range');
  switch (level.mode) {
    case 'separate':
      if (level.first - level.second !== level.answer) found.push('separate mismatch');
      if (level.first < 3) found.push('separate whole must be plural');
      break;
    case 'join-result':
      if (level.first + level.second !== level.answer) found.push('join-result mismatch');
      if (level.first < 2) found.push('join-result start must be plural');
      break;
    case 'join-part':
      if (level.second + level.answer !== level.first) found.push('join-part mismatch');
      if (level.second < 2) found.push('join-part start must be plural');
      break;
    case 'compare':
      if (level.first - level.second !== level.answer) found.push('compare mismatch');
      if (level.second < 2) found.push('compare small group must be plural');
      break;
    case 'start-joined':
      if (level.answer + level.second !== level.first) found.push('start-joined mismatch');
      if (level.first < 2 || level.second < 2) found.push('start-joined counts must be plural');
      break;
    case 'start-left':
      if (level.answer - level.second !== level.first) found.push('start-left mismatch');
      if (level.first < 2 || level.second < 2) found.push('start-left counts must be plural');
      break;
  }
  return found;
}

describe('generateLevel', () => {
  it.each(Array.from({ length: MAX_STORY_DIFFICULTY }, (_, index) => index + 1))(
    'produces valid solvable rounds at difficulty %i',
    (difficulty) => {
      for (const seed of SEEDS) {
        expect(problems(generateLevel(seed, difficulty, 'band-6-8')), `seed ${String(seed)}`).toEqual([]);
      }
    },
  );

  it('uses all eight settings and covers join, separate, compare, and start-unknown types', () => {
    const settings = new Set(SEEDS.map((seed) => generateLevel(seed, 1, 'band-3-5').setting));
    expect(settings.size).toBe(STORY_SETTINGS.length);
    expect(STORY_SETTINGS.length).toBeGreaterThanOrEqual(8);

    const earlyModes = new Set(SEEDS.map((seed) => generateLevel(seed, 2, 'band-3-5').mode));
    expect([...earlyModes].toSorted()).toEqual(['join-part', 'join-result', 'separate']);

    expect(SEEDS.every((seed) => generateLevel(seed, 4, 'band-6-8').mode === 'compare')).toBe(true);
    expect(SEEDS.every((seed) => generateLevel(seed, 7, 'band-6-8').mode === 'start-joined')).toBe(true);

    const pastModes = new Set(SEEDS.map((seed) => generateLevel(seed, MAX_STORY_DIFFICULTY, 'band-6-8').mode));
    expect([...pastModes].toSorted()).toEqual([
      'compare',
      'join-part',
      'join-result',
      'separate',
      'start-joined',
      'start-left',
    ]);
  });

  it('is pure and rejects invalid difficulties', () => {
    expect(generateLevel(42, 5, 'band-6-8')).toEqual(generateLevel(42, 5, 'band-6-8'));
    expect(() => generateLevel(1, 0, 'band-3-5')).toThrow(/difficulty 1 to 9/);
    expect(() => generateLevel(1, MAX_STORY_DIFFICULTY + 1, 'band-6-8')).toThrow(/difficulty 1 to 9/);
  });
});
