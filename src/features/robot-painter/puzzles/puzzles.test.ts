import { describe, expect, it } from 'vitest';
import { puzzlesForTier, robotPuzzleModules, robotPuzzles } from '../../../registry/robotPuzzles.ts';
import { checkRun, PUZZLE_INTROS, runPuzzle, TIERS, type Puzzle } from '../engine/puzzle.ts';
import { allBlocks, countBlocks, draft as d, toDraft, type BlockDraft, type Program } from '../engine/program.ts';
import { checkFit } from '../engine/toolbox.ts';
import { buildProgram, validateProgram } from '../engine/validate.ts';
import longLine from './tier-2/longLine.ts';
import repeatStairs from './tier-2/repeatStairs.ts';
import dashedLine from './tier-2/dashedLine.ts';
import castleWall from './tier-2/castleWall.ts';
import turtleSquare from './tier-3/turtleSquare.ts';
import triangle from './tier-3/triangle.ts';
import hexagon from './tier-3/hexagon.ts';
import fivePointStar from './tier-3/fivePointStar.ts';
import rowOfSquares from './tier-3/rowOfSquares.ts';
import squareFlower from './tier-3/squareFlower.ts';
import twoHouses from './tier-3/twoHouses.ts';
import petalFlower from './tier-3/petalFlower.ts';
import flowerGarden from './tier-3/flowerGarden.ts';
import growingLines from './tier-3/growingLines.ts';
import squareSpiral from './tier-3/squareSpiral.ts';
import biggerSteps from './tier-3/biggerSteps.ts';
import triangleSpiral from './tier-3/triangleSpiral.ts';
import growingFence from './tier-3/growingFence.ts';
import fixSwappedArrows from './tier-1/fixSwappedArrows.ts';

const EMPTY = (() => {
  const result = validateProgram({ blocks: [], definitions: [] });
  if (!result.ok) throw new Error('the empty program must be valid');
  return result.program;
})();

/**
 * How many blocks differ between two programs of the same shape, or null when the shapes
 * differ. A repeat with another count is one changed block. This is what "one wrong block"
 * means for a fix puzzle.
 */
function changedBlocks(a: Program, b: Program): number | null {
  const list = (x: readonly BlockDraft[], y: readonly BlockDraft[]): number | null => {
    if (x.length !== y.length) return null;
    let changed = 0;
    for (const [index, p] of x.entries()) {
      const q = y[index];
      if (q === undefined) return null;
      if (p.kind === 'repeat' && q.kind === 'repeat') {
        const inner = list(p.body, q.body);
        if (inner === null) return null;
        changed += inner + (p.count === q.count ? 0 : 1);
      } else if (p.kind === 'repeat' || q.kind === 'repeat') {
        return null;
      } else if (JSON.stringify(p) !== JSON.stringify(q)) {
        changed++;
      }
    }
    return changed;
  };
  const x = toDraft(a);
  const y = toDraft(b);
  if (x.definitions.length !== y.definitions.length) return null;
  let total = list(x.blocks, y.blocks);
  x.definitions.forEach((definition, index) => {
    const other = y.definitions[index];
    const inner = other === undefined || other.name !== definition.name ? null : list(definition.body, other.body);
    total = total === null || inner === null ? null : total + inner;
  });
  return total;
}

/** How many times a run of the solution calls a defined block, counting repeats. */
function callsRun(puzzle: Puzzle): number {
  const { blocks, definitions } = toDraft(puzzle.solution);
  const count = (list: readonly BlockDraft[], times: number): number =>
    list.reduce((sum, block) => {
      if (block.kind === 'repeat') return sum + count(block.body, times * block.count);
      if (block.kind !== 'call') return sum;
      const body = definitions.find((definition) => definition.name === block.name)?.body ?? [];
      return sum + times + count(body, times);
    }, 0);
  return count(blocks, 1);
}

describe('the puzzle files', () => {
  it('has the expected puzzles in each tier', () => {
    expect(TIERS.map((tier) => puzzlesForTier(tier).length)).toEqual([16, 14, 22]);
  });

  it('names each file after its puzzle id, in the directory of its tier', () => {
    for (const [path, module] of Object.entries(robotPuzzleModules)) {
      expect(path).toBe(`../features/robot-painter/puzzles/${module.default.tier}/${module.default.id}.ts`);
    }
  });

  it('gives every puzzle a unique id', () => {
    const ids = robotPuzzles.map((puzzle) => puzzle.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(TIERS)('orders %s 1, 2, 3 and so on, with no gaps or ties', (tier) => {
    const orders = puzzlesForTier(tier).map((puzzle) => puzzle.order);
    expect(orders).toEqual(orders.map((_, index) => index + 1));
  });
});

describe.each(robotPuzzles.map((puzzle) => [`${puzzle.tier}/${puzzle.id}`, puzzle] as const))('%s', (_, puzzle) => {
  it('is solved by its reference solution, which fits the toolbox and the block limit', () => {
    expect(checkFit(puzzle.solution, puzzle.toolbox, puzzle.blockLimit)).toEqual([]);
    expect(checkRun(puzzle, runPuzzle(puzzle, puzzle.solution))).toEqual({ solved: true });
  });

  it('is not solved by the empty program', () => {
    expect(checkRun(puzzle, runPuzzle(puzzle, EMPTY)).solved).toBe(false);
  });
});

const withStartingProgram = robotPuzzles.flatMap((puzzle) =>
  puzzle.startingProgram === undefined || puzzle.kind === 'predict'
    ? []
    : [[puzzle.id, puzzle, puzzle.startingProgram] as const],
);

describe.each(withStartingProgram)('%s, from its starting program', (_, puzzle, starting) => {
  it('is not already solved, and the starting program fits the toolbox', () => {
    expect(checkFit(starting, puzzle.toolbox, puzzle.blockLimit)).toEqual([]);
    expect(checkRun(puzzle, runPuzzle(puzzle, starting)).solved).toBe(false);
  });
});

const orderPuzzles = robotPuzzles.filter((puzzle) => puzzle.kind === 'order');
const predictPuzzles = robotPuzzles.filter((puzzle) => puzzle.kind === 'predict');

describe('scrambled (order) and predict puzzles across all tiers', () => {
  it('includes order and predict puzzles in every tier', () => {
    for (const tier of TIERS) {
      expect(puzzlesForTier(tier).filter((p) => p.kind === 'order').length).toBeGreaterThanOrEqual(2);
      expect(puzzlesForTier(tier).filter((p) => p.kind === 'predict').length).toBeGreaterThanOrEqual(2);
    }
  });

  it.each(orderPuzzles.map((puzzle) => [puzzle.id, puzzle] as const))(
    '%s starts with the exact same top-level blocks as its solution in a different order',
    (_id, puzzle) => {
      if (puzzle.startingProgram === undefined) throw new Error('Order puzzle must have startingProgram');
      const startList = toDraft(puzzle.startingProgram)
        .blocks.map((b) => JSON.stringify(b))
        .toSorted();
      const solList = toDraft(puzzle.solution)
        .blocks.map((b) => JSON.stringify(b))
        .toSorted();
      expect(startList).toEqual(solList);
      expect(checkRun(puzzle, runPuzzle(puzzle, puzzle.startingProgram)).solved).toBe(false);
      expect(checkRun(puzzle, runPuzzle(puzzle, puzzle.solution)).solved).toBe(true);
    },
  );

  it.each(predictPuzzles.map((puzzle) => [puzzle.id, puzzle] as const))(
    '%s has a valid prediction setup and its reference program runs cleanly',
    (_id, puzzle) => {
      expect(puzzle.predict).toBeDefined();
      expect(puzzle.startingProgram).toBeDefined();
      expect(checkRun(puzzle, runPuzzle(puzzle, puzzle.solution))).toEqual({ solved: true });
    },
  );
});

const fixes = withStartingProgram.filter(([, puzzle]) => puzzle.kind === 'fix');

it.each(fixes.filter(([, puzzle]) => puzzle.id !== fixSwappedArrows.id))(
  'starts %s one block away from its solution',
  (_, puzzle, starting) => {
    expect(changedBlocks(starting, puzzle.solution)).toBe(1);
  },
);

it('starts fixSwappedArrows one swap of two adjacent blocks away from its solution', () => {
  const start = toDraft(fixSwappedArrows.startingProgram ?? EMPTY).blocks;
  const sol = toDraft(fixSwappedArrows.solution).blocks;
  const swapped = [...start];
  const a = swapped[1];
  const b = swapped[2];
  if (a === undefined || b === undefined) throw new Error('Expected two blocks to swap');
  swapped[1] = b;
  swapped[2] = a;
  expect(swapped).toEqual(sol);
});

describe('what each tier teaches', () => {
  it('starts tier 1 with direct presses, then sequences of two to four arrows', () => {
    const tier = puzzlesForTier('tier-1');
    const kinds = tier.map((puzzle) => puzzle.kind);
    expect(kinds.slice(0, 4)).toEqual(['direct', 'direct', 'direct', 'direct']);
    const sequences = tier.filter((puzzle) => puzzle.kind === 'build').map((puzzle) => countBlocks(puzzle.solution));
    expect(sequences).toEqual([2, 2, 3, 3, 4, 4]);
    expect(tier.every((puzzle) => puzzle.toolbox.every((item) => item.kind === 'move'))).toBe(true);
  });

  it('has at least three find-the-wrong-block puzzles in tier 2', () => {
    expect(puzzlesForTier('tier-2').filter((puzzle) => puzzle.kind === 'fix').length).toBeGreaterThanOrEqual(3);
  });

  it('uses repeat, pen up, and two or three colors in tier 2', () => {
    const kinds = new Set(
      puzzlesForTier('tier-2').flatMap((puzzle) => [...allBlocks(puzzle.solution)].map((b) => b.kind)),
    );
    expect([...kinds].toSorted((a, b) => a.localeCompare(b))).toEqual([
      'color',
      'move',
      'pen-down',
      'pen-up',
      'repeat',
    ]);
    const colorCounts = puzzlesForTier('tier-2').map((puzzle) => new Set(puzzle.target.map((s) => s.color)).size);
    expect(colorCounts).toContain(2);
    expect(colorCounts).toContain(3);
  });

  it('has at least three tier 3 puzzles whose solution calls a defined block more than once', () => {
    const counts = puzzlesForTier('tier-3').map(callsRun);
    expect(counts.filter((count) => count > 1).length).toBeGreaterThanOrEqual(3);
  });

  it('has nested repeats and turns other than 90 in tier 3', () => {
    const blocks = puzzlesForTier('tier-3').flatMap((puzzle) => [...allBlocks(puzzle.solution)]);
    expect(blocks.some((b) => b.kind === 'repeat' && b.body.some((inner) => inner.kind === 'repeat'))).toBe(true);
    const angles = new Set(blocks.flatMap((b) => (b.kind === 'turn' && b.angle !== 90 ? [b.angle] : [])));
    expect(angles.size).toBeGreaterThanOrEqual(3);
  });

  it('solves petalFlower and flowerGarden whether the stems or petals are drawn first', () => {
    const petalFlowerDef = toDraft(petalFlower.solution).definitions;
    const petalFlowerPetals = toDraft(petalFlower.solution).blocks.find((block) => block.kind === 'repeat');
    if (petalFlowerPetals === undefined) throw new Error('petalFlower repeats a petal');
    const petalFlowerStemFirst = buildProgram(
      [
        d.color('green'),
        d.turnRight(180),
        d.forward(7),
        d.penUp(),
        d.turnRight(180),
        d.forward(7),
        d.penDown(),
        d.color('red'),
        petalFlowerPetals,
        d.penUp(),
        d.turnRight(90),
        d.forward(12),
        d.turnRight(90),
        d.color('green'),
        d.penDown(),
        d.forward(7),
        d.penUp(),
        d.turnRight(180),
        d.forward(7),
        d.penDown(),
        d.color('orange'),
        petalFlowerPetals,
      ],
      petalFlowerDef,
    );
    expect(checkRun(petalFlower, runPuzzle(petalFlower, petalFlower.solution))).toEqual({ solved: true });
    expect(checkRun(petalFlower, runPuzzle(petalFlower, petalFlowerStemFirst))).toEqual({ solved: true });

    const gardenDefs = toDraft(flowerGarden.solution).definitions;
    const gardenStemFirst = buildProgram(
      [
        d.color('green'),
        d.turnRight(180),
        d.forward(9),
        d.penUp(),
        d.turnLeft(90),
        d.forward(12),
        d.turnLeft(90),
        d.penDown(),
        d.forward(9),
        d.color('purple'),
        d.call('flower'),
        d.penUp(),
        d.turnLeft(90),
        d.forward(12),
        d.turnRight(90),
        d.penDown(),
        d.color('red'),
        d.call('flower'),
      ],
      gardenDefs,
    );
    expect(checkRun(flowerGarden, runPuzzle(flowerGarden, flowerGarden.solution))).toEqual({ solved: true });
    expect(checkRun(flowerGarden, runPuzzle(flowerGarden, gardenStemFirst))).toEqual({ solved: true });
  });
});

/** Expands repeat blocks up to `maxDepth` (all of them when omitted) to measure block counts without them. */
function expandRepeats(list: readonly BlockDraft[], maxDepth = Number.POSITIVE_INFINITY, depth = 0): BlockDraft[] {
  return list.flatMap((block): BlockDraft[] => {
    if (block.kind !== 'repeat') return [block];
    if (depth >= maxDepth) {
      const flatInner = expandRepeats(block.body, maxDepth, depth + 1);
      return Array.from({ length: block.count }, () => flatInner).flat();
    }
    return [{ ...block, body: expandRepeats(block.body, maxDepth, depth + 1) }];
  });
}

function inlineDefinitions(program: Program): { blocks: BlockDraft[]; definitions: [] } {
  const { blocks, definitions } = toDraft(program);
  const expand = (list: readonly BlockDraft[]): BlockDraft[] =>
    list.flatMap((block): BlockDraft[] => {
      if (block.kind === 'repeat') return [{ ...block, body: expand(block.body) }];
      if (block.kind !== 'call') return [block];
      const def = definitions.find((each) => each.name === block.name);
      return def === undefined ? [] : expand(def.body);
    });
  return { blocks: expand(blocks), definitions: [] };
}

function countDraftBlocks(list: readonly BlockDraft[]): number {
  return list.reduce((sum, block) => sum + 1 + (block.kind === 'repeat' ? countDraftBlocks(block.body) : 0), 0);
}

const pointsNear = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y) < 1e-4;

/**
 * Connected components of segments that share an endpoint (within tolerance), so disconnected
 * ink strokes require pen-up/pen-down transitions between them.
 */
function inkComponents(puzzle: Puzzle): number {
  const segs = puzzle.target;
  const seen = new Set<number>();
  let count = 0;
  for (let i = 0; i < segs.length; i++) {
    if (seen.has(i)) continue;
    count++;
    const stack = [i];
    seen.add(i);
    while (stack.length > 0) {
      const current = segs[stack.pop() ?? 0];
      if (current === undefined) continue;
      for (let j = 0; j < segs.length; j++) {
        if (seen.has(j)) continue;
        const other = segs[j];
        if (other === undefined) continue;
        if (
          pointsNear(current.from, other.from) ||
          pointsNear(current.from, other.to) ||
          pointsNear(current.to, other.from) ||
          pointsNear(current.to, other.to)
        ) {
          seen.add(j);
          stack.push(j);
        }
      }
    }
  }
  return count;
}

/** Distinct infinite lines holding segments in a puzzle's target. No forward can jump between two distinct lines. */
function distinctLines(puzzle: Puzzle): number {
  const lines: { ux: number; uy: number; offset: number }[] = [];
  for (const segment of puzzle.target) {
    const dx = segment.to.x - segment.from.x;
    const dy = segment.to.y - segment.from.y;
    const len = Math.hypot(dx, dy);
    let ux = dx / len;
    let uy = dy / len;
    if (ux < -1e-6 || (Math.abs(ux) <= 1e-6 && uy < 0)) {
      ux = -ux;
      uy = -uy;
    }
    const offset = ux * segment.from.y - uy * segment.from.x;
    if (
      !lines.some((l) => Math.abs(l.ux - ux) < 1e-5 && Math.abs(l.uy - uy) < 1e-5 && Math.abs(l.offset - offset) < 1e-4)
    ) {
      lines.push({ ux, uy, offset });
    }
  }
  return lines.length;
}

/**
 * Total drawn Manhattan length of a grid puzzle's target. Each arrow move block travels exactly
 * one grid unit, so no repeat-free arrow program can have fewer move blocks than this.
 */
function arrowUnitLength(puzzle: Puzzle): number {
  return Math.round(
    puzzle.target.reduce(
      (sum, segment) => sum + Math.hypot(segment.to.x - segment.from.x, segment.to.y - segment.from.y),
      0,
    ),
  );
}

describe('repeat and define puzzles require the idea they teach', () => {
  const singleRepeatPuzzles = [
    longLine,
    repeatStairs,
    dashedLine,
    castleWall,
    turtleSquare,
    triangle,
    hexagon,
    fivePointStar,
  ] as const;

  it.each(singleRepeatPuzzles.map((puzzle) => [puzzle.id, puzzle] as const))(
    '%s solves with its repeat solution and cannot fit flattened',
    (_id, puzzle) => {
      expect(countBlocks(puzzle.solution)).toBeLessThanOrEqual(puzzle.blockLimit);
      expect(checkRun(puzzle, runPuzzle(puzzle, puzzle.solution))).toEqual({ solved: true });
      const flat = expandRepeats(toDraft(puzzle.solution).blocks, 0);
      expect(countDraftBlocks(flat)).toBeGreaterThan(puzzle.blockLimit);
    },
  );

  it.each([longLine, repeatStairs, dashedLine, castleWall].map((puzzle) => [puzzle.id, puzzle] as const))(
    '%s has a repeat-free arrow lower bound above blockLimit',
    (_id, puzzle) => {
      const draws = arrowUnitLength(puzzle);
      const components = inkComponents(puzzle);
      // Connecting k disjoint drawn pieces needs at least k - 1 pen-up moves, pen-up, and pen-down blocks.
      const gaps = Math.max(0, components - 1);
      const lowerBound = draws + gaps * 3;
      expect(lowerBound).toBeGreaterThan(puzzle.blockLimit);
    },
  );

  it.each([turtleSquare, triangle, hexagon, fivePointStar].map((puzzle) => [puzzle.id, puzzle] as const))(
    '%s has a repeat-free turtle lower bound above blockLimit',
    (_id, puzzle) => {
      const edges = puzzle.target.length;
      const lines = distinctLines(puzzle);
      // Every edge lies on its own line, so moving from one edge to another requires a turn (or a pen jump, which costs more).
      expect(lines).toBe(edges);
      expect(edges + (lines - 1)).toBeGreaterThan(puzzle.blockLimit);
    },
  );

  it('requires nested repeats in rowOfSquares and squareFlower even after folding turns', () => {
    for (const puzzle of [rowOfSquares, squareFlower]) {
      expect(countBlocks(puzzle.solution)).toBeLessThanOrEqual(puzzle.blockLimit);
      expect(checkRun(puzzle, runPuzzle(puzzle, puzzle.solution))).toEqual({ solved: true });
      // Flatten only the inner repeat (depth >= 1), leaving one outer repeat.
      const oneLevel = expandRepeats(toDraft(puzzle.solution).blocks, 1);
      expect(countDraftBlocks(oneLevel)).toBeGreaterThan(puzzle.blockLimit);
    }

    // Even merging consecutive right turns (90 + 45 = 135) does not fit squareFlower with one repeat.
    const foldedSquareFlower = buildProgram([
      d.color('purple'),
      d.repeat(8, [
        d.forward(4),
        d.turnRight(90),
        d.forward(4),
        d.turnRight(90),
        d.forward(4),
        d.turnRight(90),
        d.forward(4),
        d.turnRight(135),
      ]),
    ]);
    expect(checkRun(squareFlower, runPuzzle(squareFlower, foldedSquareFlower))).toEqual({ solved: true });
    expect(countBlocks(foldedSquareFlower)).toBeGreaterThan(squareFlower.blockLimit);

    // Even merging consecutive right turns (90 + 90 = 180) does not fit rowOfSquares with one repeat.
    const foldedRowOfSquares = buildProgram([
      d.repeat(4, [
        d.forward(3),
        d.turnRight(90),
        d.forward(3),
        d.turnRight(90),
        d.forward(3),
        d.turnRight(90),
        d.forward(3),
        d.turnRight(180),
        d.forward(3),
        d.turnLeft(90),
      ]),
    ]);
    expect(checkRun(rowOfSquares, runPuzzle(rowOfSquares, foldedRowOfSquares))).toEqual({ solved: true });
    expect(countBlocks(foldedRowOfSquares)).toBeGreaterThan(rowOfSquares.blockLimit);
  });

  it('requires defined blocks in twoHouses and the two-flower petalFlower', () => {
    for (const puzzle of [twoHouses, petalFlower]) {
      expect(countBlocks(puzzle.solution)).toBeLessThanOrEqual(puzzle.blockLimit);
      expect(checkRun(puzzle, runPuzzle(puzzle, puzzle.solution))).toEqual({ solved: true });
      const inlined = inlineDefinitions(puzzle.solution);
      expect(countDraftBlocks(inlined.blocks)).toBeGreaterThan(puzzle.blockLimit);
    }
    expect(callsRun(petalFlower)).toBe(10);
    // Two distinct flower colors prevent solving petalFlower with a single color-sharing repeat.
    const flowerColors = new Set(petalFlower.target.map((segment) => segment.color));
    expect([...flowerColors].toSorted()).toEqual(['green', 'orange', 'red']);
  });

  it('uses every defined intro key on its puzzle', () => {
    const used = new Set(robotPuzzles.flatMap((puzzle) => (puzzle.intro === undefined ? [] : [puzzle.intro])));
    expect([...used].toSorted()).toEqual([...PUZZLE_INTROS].toSorted());
  });
});

describe('variable puzzles require the growing size block', () => {
  const sizePuzzles = [growingLines, squareSpiral, biggerSteps, triangleSpiral, growingFence] as const;

  it.each(sizePuzzles.map((puzzle) => [puzzle.id, puzzle] as const))(
    '%s solves with its variable solution and fails if change-size is removed',
    (_id, puzzle) => {
      expect(checkFit(puzzle.solution, puzzle.toolbox, puzzle.blockLimit)).toEqual([]);
      expect(checkRun(puzzle, runPuzzle(puzzle, puzzle.solution))).toEqual({ solved: true });
      const stripChange = (list: readonly BlockDraft[]): BlockDraft[] =>
        list.flatMap((block): BlockDraft[] => {
          if (block.kind === 'change-size') return [];
          if (block.kind === 'repeat') return [{ ...block, body: stripChange(block.body) }];
          return [block];
        });
      const withoutChange = buildProgram(stripChange(toDraft(puzzle.solution).blocks));
      expect(checkRun(puzzle, runPuzzle(puzzle, withoutChange)).solved).toBe(false);
    },
  );

  it.each(sizePuzzles.map((puzzle) => [puzzle.id, puzzle] as const))(
    '%s needs more fixed-forward segments than blockLimit allows',
    (_id, puzzle) => {
      const distinctLengths = new Set(
        puzzle.target.map((seg) => Math.round(Math.hypot(seg.to.x - seg.from.x, seg.to.y - seg.from.y) * 100) / 100),
      );
      const gaps = Math.max(0, inkComponents(puzzle) - 1);
      // Without forward-size, each distinct segment length needs its own forward block plus turns/pen-up jumps.
      const lowerBound = distinctLengths.size + Math.max(0, distinctLengths.size - 1) + gaps * 3;
      expect(lowerBound).toBeGreaterThan(puzzle.blockLimit);
    },
  );
});
