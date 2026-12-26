import { describe, expect, it } from 'vitest';
import type { Band } from '../../../../core/bands.ts';
import activity from './activity.ts';
import {
  BOARD,
  DIFFICULTY,
  generateLevel,
  LAYOUTS,
  PARTS,
  SCENE_PARTS,
  SCENES,
  type Box,
  type PartsLevel,
} from './level.ts';
import { PART_NAMES, promptFor } from './prompts.ts';
import { strings } from './strings.ts';

const SEEDS = Array.from({ length: 200 }, (_, index) => index * 7_919 + 11);

function rangeOf(band: Band): { min: number; max: number } {
  if (activity.kind !== 'rounds') throw new Error('parts-of-a-computer is a rounds activity');
  const range = activity.difficulty[band];
  if (range === undefined) throw new Error(`no range for ${band}`);
  return range;
}

/** Board units per CSS pixel on the smallest review screen, 1280 by 800, with room for the top bar. */
const SMALLEST_BOARD_SCALE = 560 / BOARD.height;
const YOUNGEST_TARGET = 72;

function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

/** What makes a round fair: the target is on the desk once, and every part is distinct and placed. */
function problems(level: PartsLevel): string[] {
  const found: string[] = [];
  if (level.parts.filter((part) => part === level.target).length !== 1)
    found.push('the target is not on the desk once');
  if (new Set(level.parts).size !== level.parts.length) found.push('a part repeats');
  if (!level.parts.includes('screen')) found.push('no screen');
  for (const part of level.parts) {
    if (LAYOUTS[level.scene][part] === undefined) found.push(`${part} has no box in ${level.scene}`);
  }
  return found;
}

describe.each(['band-3-5', 'band-6-8'] as const)('parts of a computer for %s', (band) => {
  const { min, max } = rangeOf(band);

  it.each([min, max])('is fair at difficulty %i for every seed', (difficulty) => {
    for (const seed of SEEDS) expect(problems(generateLevel(seed, difficulty, band)), `seed ${seed}`).toEqual([]);
  });

  it('reaches every scene and every part across seeds at its hardest', () => {
    const levels = SEEDS.map((seed) => generateLevel(seed, max, band));
    expect(new Set(levels.map((level) => level.scene))).toEqual(new Set(SCENES));
    const asked = new Set(levels.map((level) => level.target));
    const reachable = new Set(SCENES.flatMap((scene) => SCENE_PARTS[scene].slice(0, DIFFICULTY[max - 1]?.parts ?? 0)));
    expect(asked).toEqual(reachable);
  });
});

describe('parts of a computer difficulty', () => {
  it('grows parts on each scene, then asks by clue', () => {
    expect(DIFFICULTY.map((row) => `${String(row.parts)}:${row.mode}:${String(row.easyOnly)}`)).toEqual([
      '3:name:false',
      '4:name:false',
      '5:name:false',
      '6:name:false',
      '8:clue:true',
      '8:clue:false',
    ]);
  });

  it('keeps the youngest band on names, and starts band-6-8 where the youngest stops', () => {
    for (let difficulty = 1; difficulty <= 4; difficulty += 1) {
      expect(generateLevel(1, difficulty, 'band-3-5').mode).toBe('name');
    }
    expect(rangeOf('band-6-8').min).toBeLessThanOrEqual(rangeOf('band-3-5').max);
  });
});

describe('parts of a computer layout', () => {
  it.each(SCENES)('keeps every part apart from the others in the %s scene', (scene) => {
    const parts = SCENE_PARTS[scene];
    const layout = LAYOUTS[scene];
    const touching = parts.flatMap((part) =>
      parts
        .filter((other) => {
          const a = layout[part];
          const b = layout[other];
          return other > part && a !== undefined && b !== undefined && overlaps(a, b);
        })
        .map((other) => `${part} ${other}`),
    );
    expect(touching).toEqual([]);
  });

  it.each(SCENES)('keeps every part on the board and big enough for the youngest hands in the %s scene', (scene) => {
    const layout = LAYOUTS[scene];
    for (const part of SCENE_PARTS[scene]) {
      const box = layout[part];
      if (box === undefined) throw new Error(`missing box for ${part} in ${scene}`);
      expect(box.x >= 0 && box.y >= 0, `${scene} ${part}`).toBe(true);
      expect(box.x + box.width <= BOARD.width && box.y + box.height <= BOARD.height, `${scene} ${part}`).toBe(true);
      expect(Math.min(box.width, box.height) * SMALLEST_BOARD_SCALE, `${scene} ${part}`).toBeGreaterThanOrEqual(
        YOUNGEST_TARGET,
      );
    }
  });
});

describe('prompts', () => {
  it('says the name or the clue for the target', () => {
    expect(promptFor({ scene: 'desktop', parts: PARTS, target: 'mouse', mode: 'name' })).toBe(strings.findMouse);
    expect(promptFor({ scene: 'desktop', parts: PARTS, target: 'mouse', mode: 'clue' })).toBe(strings.clueMouse);
    expect(promptFor({ scene: 'desktop', parts: PARTS, target: 'camera', mode: 'clue' })).toBe(strings.clueCamera);
    expect(promptFor({ scene: 'laptop', parts: PARTS, target: 'headphones', mode: 'name' })).toBe(
      strings.findHeadphones,
    );
    expect(promptFor({ scene: 'tablet', parts: PARTS, target: 'charger', mode: 'clue' })).toBe(strings.clueCharger);
    expect(PART_NAMES.trackpad).toBe(strings.trackpad);
  });

  it('distinguishes the speaker clue from headphones (finding 18)', () => {
    const level = generateLevel(8, 5, 'band-6-8');
    expect(level.target).toBe('speaker');
    expect(level.parts).toContain('headphones');
    const clue = promptFor(level);
    expect(clue.text.toLowerCase()).toContain('out loud');
  });
});
