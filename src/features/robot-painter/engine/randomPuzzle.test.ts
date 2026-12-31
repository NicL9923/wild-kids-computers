import { describe, expect, it } from 'vitest';
import { drawRound, questionOf } from '../../../core/activityKit/roundDraw.ts';
import newPicturesActivity from '../activities/robot-new-pictures/activity.ts';
import { allBlocks, countBlocks, toDraft, type BlockDraft } from './program.ts';
import { checkRun, runPuzzle } from './puzzle.ts';
import { generateRandomRobotPuzzle } from './randomPuzzle.ts';
import { checkFit } from './toolbox.ts';

function flatCount(blocks: readonly BlockDraft[]): number {
  return blocks.reduce((sum, block) => {
    if (block.kind === 'repeat') return sum + block.count * flatCount(block.body);
    return sum + 1;
  }, 0);
}

function turnsInPlan(difficulty: number): number {
  const puzzle = generateRandomRobotPuzzle(7, difficulty, 'band-3-5');
  const dirs = toDraft(puzzle.solution).blocks.map((b) => (b.kind === 'move' ? b.direction : ''));
  let turns = 0;
  for (let i = 1; i < dirs.length; i++) if (dirs[i] !== dirs[i - 1]) turns++;
  return turns;
}

describe('generateRandomRobotPuzzle', () => {
  it('produces valid, solvable 2-to-5 arrow puzzles with real steps across band-3-5 levels 1..5', () => {
    const byLevel = new Map<number, Set<number>>();
    const signatures = new Set<string>();
    for (let difficulty = 1; difficulty <= 5; difficulty++) {
      const lengths = new Set<number>();
      for (let seed = 1; seed <= 40; seed++) {
        const puzzle = generateRandomRobotPuzzle(seed, difficulty, 'band-3-5');
        expect(checkFit(puzzle.solution, puzzle.toolbox, puzzle.blockLimit)).toEqual([]);
        expect(checkRun(puzzle, runPuzzle(puzzle, puzzle.solution))).toEqual({ solved: true });
        lengths.add(countBlocks(puzzle.solution));
        signatures.add(JSON.stringify(puzzle.target));
      }
      byLevel.set(difficulty, lengths);
    }
    expect([...(byLevel.get(1) ?? [])]).toEqual([2]);
    expect([...(byLevel.get(2) ?? [])]).toEqual([3]);
    expect([...(byLevel.get(3) ?? [])]).toEqual([3]);
    expect([...(byLevel.get(4) ?? [])]).toEqual([4]);
    expect([...(byLevel.get(5) ?? [])]).toEqual([5]);
    // Level 2 has 1 turn while level 3 has 2 turns.
    expect(turnsInPlan(2)).toBe(1);
    expect(turnsInPlan(3)).toBe(2);
    expect(signatures.size).toBeGreaterThan(20);
  });

  it('produces valid repeat puzzles with real steps across band-6-8 levels 1..6', () => {
    const signatures = new Set<string>();
    for (let difficulty = 1; difficulty <= 6; difficulty++) {
      for (let seed = 1; seed <= 35; seed++) {
        const puzzle = generateRandomRobotPuzzle(seed, difficulty, 'band-6-8');
        expect(checkFit(puzzle.solution, puzzle.toolbox, puzzle.blockLimit)).toEqual([]);
        expect(checkRun(puzzle, runPuzzle(puzzle, puzzle.solution))).toEqual({ solved: true });
        const draft = toDraft(puzzle.solution);
        expect(draft.blocks[0]?.kind).toBe('repeat');
        expect(flatCount(draft.blocks)).toBeGreaterThan(puzzle.blockLimit);
        signatures.add(JSON.stringify(puzzle.target));
      }
    }
    // Level 3 uses 2 colors; level 6 uses pen-up.
    const l3 = generateRandomRobotPuzzle(5, 3, 'band-6-8');
    expect(new Set(l3.target.map((s) => s.color)).size).toBe(2);
    const l6 = generateRandomRobotPuzzle(5, 6, 'band-6-8');
    expect([...allBlocks(l6.solution)].some((b) => b.kind === 'pen-up')).toBe(true);
    expect(signatures.size).toBeGreaterThan(15);
  });

  it('produces turns, nested loops, and size puzzles across band-9-12 levels 1..10 (including past)', () => {
    const signatures = new Set<string>();
    for (let difficulty = 1; difficulty <= 10; difficulty++) {
      for (let seed = 1; seed <= 25; seed++) {
        const puzzle = generateRandomRobotPuzzle(seed, difficulty, 'band-9-12');
        expect(checkFit(puzzle.solution, puzzle.toolbox, puzzle.blockLimit)).toEqual([]);
        expect(checkRun(puzzle, runPuzzle(puzzle, puzzle.solution))).toEqual({ solved: true });
        signatures.add(JSON.stringify(puzzle.target));
      }
    }
    // Levels 1..3: single turtle repeat with turns.
    const l1 = generateRandomRobotPuzzle(3, 1, 'band-9-12');
    expect([...allBlocks(l1.solution)].some((b) => b.kind === 'turn')).toBe(true);
    // Levels 4..6: nested loops.
    for (const diff of [4, 5, 6]) {
      const p = generateRandomRobotPuzzle(3, diff, 'band-9-12');
      const hasNested = [...allBlocks(p.solution)].some(
        (b) => b.kind === 'repeat' && b.body.some((inner) => inner.kind === 'repeat'),
      );
      expect(hasNested).toBe(true);
    }
    // Levels 7..10: size variable.
    for (const diff of [7, 8, 9, 10]) {
      const p = generateRandomRobotPuzzle(3, diff, 'band-9-12');
      const kinds = new Set([...allBlocks(p.solution)].map((b) => b.kind));
      expect(kinds.has('forward-size')).toBe(true);
      expect(kinds.has('change-size')).toBe(true);
    }
    expect(signatures.size).toBeGreaterThan(30);
  });

  it('is deterministic for the same seed, difficulty, and band', () => {
    const a = generateRandomRobotPuzzle(42, 5, 'band-9-12');
    const b = generateRandomRobotPuzzle(42, 5, 'band-9-12');
    expect(a.target).toEqual(b.target);
    expect(toDraft(a.solution)).toEqual(toDraft(b.solution));
  });

  it('gives distinct ids across seeds, difficulties, and bands even modulo 100000', () => {
    const a = generateRandomRobotPuzzle(1, 5, 'band-3-5');
    const b = generateRandomRobotPuzzle(100001, 1, 'band-3-5');
    const c = generateRandomRobotPuzzle(1, 1, 'band-6-8');
    const d = generateRandomRobotPuzzle(1, 8, 'band-9-12');
    expect(new Set([a.id, b.id, c.id, d.id]).size).toBe(4);
  });

  it('never draws the same visible picture twice in a row in robot-new-pictures', () => {
    const roundsActivity = newPicturesActivity;
    if (roundsActivity.kind !== 'rounds') throw new Error('Expected rounds activity');
    const cases: readonly (readonly ['band-3-5' | 'band-6-8' | 'band-9-12', number])[] = [
      ['band-3-5', 1],
      ['band-3-5', 4],
      ['band-6-8', 1],
      ['band-6-8', 5],
      ['band-9-12', 1],
      ['band-9-12', 5],
      ['band-9-12', 8],
    ];
    for (const [band, difficulty] of cases) {
      for (let sessionSeed = 1; sessionSeed <= 20; sessionSeed++) {
        const asked: string[] = [];
        let prevShape: string | null = null;
        for (let round = 0; round < 5; round++) {
          const drawn = drawRound({
            sessionSeed,
            round,
            generate: (seed) => generateRandomRobotPuzzle(seed, difficulty, band),
            keyOf: (level) => questionOf(roundsActivity, level),
            asked,
          });
          const shape = JSON.stringify(
            drawn.level.target.map((seg) => ({
              fx: seg.from.x - drawn.level.world.start.x,
              fy: seg.from.y - drawn.level.world.start.y,
              tx: seg.to.x - drawn.level.world.start.x,
              ty: seg.to.y - drawn.level.world.start.y,
              color: seg.color,
            })),
          );
          expect(shape).not.toBe(prevShape);
          prevShape = shape;
          asked.push(drawn.key);
        }
      }
    }
  });
});
