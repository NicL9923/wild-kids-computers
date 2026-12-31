import { describe, expect, it } from 'vitest';
import { DESIGN_PULLS, generateLevel } from './level.ts';
import { strings } from './strings.ts';

describe('pause-and-choose level generator', () => {
  it('is deterministic and starts gently with autoplay at 6-8 level 1', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const level = generateLevel(seed, 1, 'band-6-8');
      expect(generateLevel(seed, 1, 'band-6-8')).toEqual(level);
      expect(level.activePulls).toEqual(['autoplay']);
      expect(level.askReflect).toBe(false);
    }
  });

  it('uses all four design pulls across seeds and combines two pulls at 9-12 levels 4-6', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      const single = generateLevel(seed, 2, 'band-9-12');
      expect(single.activePulls).toHaveLength(1);
      for (const pull of single.activePulls) seen.add(pull);

      for (const diff of [4, 5, 6]) {
        const pair = generateLevel(seed, diff, 'band-9-12');
        expect(pair.activePulls).toHaveLength(2);
        expect(new Set(pair.activePulls).size).toBe(2);
        expect(pair.askReflect).toBe(true);
        expect(new Set(pair.reflectChoices).size).toBe(3);
        expect(pair.reflectChoices).toContain('right');
      }
    }
    expect(seen).toEqual(new Set(DESIGN_PULLS));
  });

  it('never blames or scares the child in any string', () => {
    for (const entry of Object.values(strings)) {
      expect(entry.text).not.toMatch(/your fault|addicted|dangerous|ruin your brain/i);
    }
  });
});
