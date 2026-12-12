import { describe, expect, it } from 'vitest';
import { SENSE_PART, SENSE_PARTS, SENSES, SKIN_TONES } from '../../parts.ts';
import { generateLevel, MAX_DIFFICULTY } from './level.ts';

const COUNTS = [2, 3, 4, 5] as const;

describe('five senses', () => {
  it('adds one picture at each difficulty, up to all five parts', () => {
    expect(MAX_DIFFICULTY).toBe(COUNTS.length);
    for (const [index, count] of COUNTS.entries()) {
      expect(generateLevel(3, index + 1, 'band-3-5').choices).toHaveLength(count);
    }
  });

  it('asks for the part that does the sense, and only offers sense parts', () => {
    const senses = new Set<string>();
    for (let seed = 0; seed < 80; seed += 1) {
      const level = generateLevel(seed, MAX_DIFFICULTY, 'band-6-8');
      senses.add(level.sense);
      expect(level.answer).toBe(SENSE_PART[level.sense]);
      expect(level.choices.filter((choice) => choice === level.answer)).toHaveLength(1);
      expect(level.choices.every((choice) => (SENSE_PARTS as readonly string[]).includes(choice))).toBe(true);
      expect(new Set(level.choices).size).toBe(level.choices.length);
      expect(level.tone).toBeGreaterThanOrEqual(0);
      expect(level.tone).toBeLessThan(SKIN_TONES);
    }
    expect([...senses].toSorted()).toEqual([...SENSES].toSorted());
  });

  it('does not change with the band, and rejects a difficulty it does not have', () => {
    expect(generateLevel(11, 2, 'band-3-5')).toEqual(generateLevel(11, 2, 'band-9-12'));
    expect(() => generateLevel(1, 0, 'band-3-5')).toThrow(/difficulty 1 to 4, not 0/);
    expect(() => generateLevel(1, 5, 'band-3-5')).toThrow(/not 5/);
  });
});
