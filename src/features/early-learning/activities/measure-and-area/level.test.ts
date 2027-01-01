import { describe, expect, it } from 'vitest';
import { generateLevel, MAX_MEASURE_DIFFICULTY, type MeasureLevel } from './level.ts';

const SEEDS = Array.from({ length: 200 }, (_, index) => index * 3_119 + 5);

function problems(level: MeasureLevel): string[] {
  const found: string[] = [];
  if (level.choices.filter((c) => c === level.answer).length !== 1) found.push('answer not offered once');
  if (new Set(level.choices).size !== level.choices.length) found.push('duplicate choices');
  if (level.mode === 'units') {
    if (level.answer !== level.length) found.push('units answer mismatch');
    if (level.choices.some((c) => c < 1 || c > level.maxSlots)) found.push('unit choice outside visible slots');
  }
  if (level.mode === 'ruler') {
    if (level.end - level.start !== level.answer) found.push('ruler length mismatch');
    if (level.end > level.rulerMax || level.start < 0) found.push('ruler out of bounds');
  }
  if ((level.mode === 'cover-area' || level.mode === 'compute-area') && level.width * level.height !== level.answer) {
    found.push('area mismatch');
  }
  if (level.mode === 'missing-side') {
    if (level.knownSide * level.missingSide !== level.area) found.push('missing side mismatch');
    if (level.choices.some((c) => c < 2 || c > 15)) found.push('missing side choice out of plausible range');
  }
  return found;
}

describe('generateLevel', () => {
  it.each(Array.from({ length: MAX_MEASURE_DIFFICULTY }, (_, index) => index + 1))(
    'produces solvable rounds at difficulty %i',
    (difficulty) => {
      for (const seed of SEEDS) {
        expect(problems(generateLevel(seed, difficulty, 'band-9-12')), `seed ${String(seed)}`).toEqual([]);
      }
    },
  );

  it('progresses from units to ruler (zero and offset) to area and missing side with varied real objects', () => {
    const objects = new Set(
      SEEDS.slice(0, 40).map((seed) => {
        const l = generateLevel(seed, 1, 'band-6-8');
        return l.mode === 'units' ? l.object : '';
      }),
    );
    expect([...objects].toSorted()).toEqual(['caterpillar', 'crayon', 'pencil', 'ribbon']);
    const r0 = generateLevel(1, 3, 'band-6-8');
    expect(r0.mode === 'ruler' && r0.start === 0).toBe(true);
    const rOff = generateLevel(1, 4, 'band-6-8');
    expect(rOff.mode === 'ruler' && rOff.start > 0).toBe(true);
    expect(generateLevel(1, 5, 'band-9-12').mode).toBe('cover-area');
    expect(generateLevel(1, 7, 'band-9-12').mode).toBe('compute-area');
    expect(generateLevel(1, 9, 'band-9-12').mode).toBe('missing-side');
  });

  it('is pure and rejects out-of-range difficulties', () => {
    expect(generateLevel(9, 6, 'band-9-12')).toEqual(generateLevel(9, 6, 'band-9-12'));
    expect(() => generateLevel(1, 0, 'band-6-8')).toThrow(/difficulty 1 to 9/);
    expect(() => generateLevel(1, MAX_MEASURE_DIFFICULTY + 1, 'band-9-12')).toThrow(/difficulty 1 to 9/);
  });
});
