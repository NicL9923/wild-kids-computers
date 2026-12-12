import { describe, expect, it } from 'vitest';
import type { Band } from '../../../../core/bands.ts';
import { EXTERNAL, SKIN_TONES, type ExternalId } from '../../parts.ts';
import { generateLevel, MAX_DIFFICULTY } from './level.ts';

const BANDS: readonly Band[] = ['band-3-5', 'band-6-8', 'band-9-12'];
const YOUNG: readonly ExternalId[] = ['head', 'eyes', 'mouth', 'hand', 'tummy', 'foot'];
const COUNTS = [2, 2, 3, 3, 4, 4] as const;

describe('find the part', () => {
  it('offers the pinned number of pictures at each difficulty', () => {
    expect(MAX_DIFFICULTY).toBe(COUNTS.length);
    for (const [index, count] of COUNTS.entries()) {
      const level = generateLevel(4, index + 1, 'band-3-5');
      expect(level.choices).toHaveLength(count);
    }
  });

  it('keeps the youngest rounds to parts a child can point to, and later rounds use the wider set', () => {
    const later = new Set<string>();
    for (let seed = 0; seed < 80; seed += 1) {
      for (const difficulty of [1, 3, 5]) {
        const level = generateLevel(seed, difficulty, 'band-3-5');
        expect(level.choices.every((choice) => YOUNG.includes(choice))).toBe(true);
      }
      for (const difficulty of [2, 4, 6]) {
        const wider = generateLevel(seed, difficulty, 'band-6-8');
        expect(wider.choices.every((choice) => (EXTERNAL as readonly string[]).includes(choice))).toBe(true);
        for (const choice of wider.choices) later.add(choice);
      }
    }
    for (const part of ['hair', 'ears', 'nose', 'arm', 'leg']) expect(later.has(part)).toBe(true);
  });

  it('shows the answer once, with no repeated picture, for many seeds at both ends', () => {
    for (const band of BANDS) {
      for (const difficulty of [1, MAX_DIFFICULTY]) {
        for (let seed = 0; seed < 50; seed += 1) {
          const level = generateLevel(seed, difficulty, band);
          expect(level.choices.filter((choice) => choice === level.answer)).toHaveLength(1);
          expect(new Set(level.choices).size).toBe(level.choices.length);
          expect(level.tone).toBeGreaterThanOrEqual(0);
          expect(level.tone).toBeLessThan(SKIN_TONES);
        }
      }
    }
  });

  it('uses every familiar part as the answer, and does not park the answer in one spot', () => {
    const answers = new Set<string>();
    const indexes = new Set<number>();
    for (let seed = 0; seed < 200; seed += 1) {
      const level = generateLevel(seed, 1, 'band-3-5');
      answers.add(level.answer);
      indexes.add(level.choices.indexOf(level.answer));
    }
    expect([...answers].toSorted()).toEqual([...YOUNG].toSorted());
    expect(indexes.size).toBeGreaterThan(1);
  });

  it('does not change with the band, and rejects a difficulty it does not have', () => {
    expect(generateLevel(9, 4, 'band-3-5')).toEqual(generateLevel(9, 4, 'band-9-12'));
    expect(() => generateLevel(1, 0, 'band-3-5')).toThrow(/difficulty 1 to 6, not 0/);
    expect(() => generateLevel(1, 7, 'band-3-5')).toThrow(/not 7/);
  });
});
