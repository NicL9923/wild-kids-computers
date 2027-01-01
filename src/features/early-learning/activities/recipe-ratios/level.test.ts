import { describe, expect, it } from 'vitest';
import { generateLevel, MAX_RATIO_DIFFICULTY, type RatioLevel } from './level.ts';

const SEEDS = Array.from({ length: 200 }, (_, index) => index * 4_127 + 5);

function problems(level: RatioLevel): string[] {
  const found: string[] = [];
  if (level.baseA * level.answer !== level.baseB * level.targetA) found.push('ratio is not proportional');
  if (level.choices.filter((c) => c === level.answer).length !== 1) found.push('answer not offered once');
  if (new Set(level.choices).size !== level.choices.length) found.push('duplicate choice');
  if (level.targetA > level.baseA && level.choices.some((c) => c <= level.baseB)) {
    found.push('scale-up choice not greater than baseB');
  }
  if (level.targetA < level.baseA && level.choices.some((c) => c < 1 || c >= level.baseB)) {
    found.push('scale-down choice not strictly below baseB');
  }
  if (level.rows.at(-1)?.b !== null) found.push('last row should hold missing value');
  for (const row of level.rows) {
    if (row.b !== null && level.baseA * row.b !== level.baseB * row.a) found.push('bridge row out of proportion');
  }
  return found;
}

describe('generateLevel', () => {
  it.each(Array.from({ length: MAX_RATIO_DIFFICULTY }, (_, index) => index + 1))(
    'produces proportional rounds with directional choices at difficulty %i',
    (difficulty) => {
      for (const seed of SEEDS) {
        expect(problems(generateLevel(seed, difficulty, 'band-9-12')), `seed ${String(seed)}`).toEqual([]);
      }
    },
  );

  it('includes additive traps when distinct from the true proportional answer', () => {
    const withTrap = SEEDS.map((seed) => generateLevel(seed, 2, 'band-9-12')).filter(
      (level) => level.additiveTrap !== level.answer && level.additiveTrap > level.baseB && level.additiveTrap <= 99,
    );
    expect(withTrap.length).toBeGreaterThan(50);
    expect(withTrap.some((level) => level.choices.includes(level.additiveTrap))).toBe(true);
  });

  it('is pure and rejects invalid difficulties', () => {
    expect(generateLevel(11, 5, 'band-9-12')).toEqual(generateLevel(11, 5, 'band-9-12'));
    expect(() => generateLevel(1, 0, 'band-9-12')).toThrow(/difficulty 1 to 6/);
    expect(() => generateLevel(1, MAX_RATIO_DIFFICULTY + 1, 'band-9-12')).toThrow(/difficulty 1 to 6/);
  });
});
