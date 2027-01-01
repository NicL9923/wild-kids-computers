import { describe, expect, it } from 'vitest';
import { steps as choiceSteps } from '../activities/robot-choices/level.ts';
import { steps as eventLoopSteps } from '../activities/robot-event-loops/level.ts';
import { steps as firstIfSteps } from '../activities/robot-first-if/level.ts';
import { boardWorld, runChoicePuzzle, type ChoicePuzzle } from './choices.ts';
import { eventLoopWorld, isEventLoopSolved, runEventLoopProgram, type EventLoopPuzzle } from './events.ts';
import { insideCanvas, samePoint, unitStep, type Segment } from './geometry.ts';
import { runProgram, type RobotState } from './interpreter.ts';
import { draft as d, type BlockDraft, type IfCondition, type PenColor, type UntilCondition } from './program.ts';
import type { ToolboxItem } from './toolbox.ts';
import { buildProgram } from './validate.ts';

function hasIfTool(toolbox: readonly ToolboxItem[]): boolean {
  return toolbox.some((item) => item.kind === 'if' || item.kind === 'if-else');
}

function leafBlocksOf(toolbox: readonly ToolboxItem[]): BlockDraft[] {
  const leaves: BlockDraft[] = [];
  for (const item of toolbox) {
    if (item.kind === 'move') leaves.push({ kind: 'move', direction: item.direction });
    else if (item.kind === 'forward') {
      for (const distance of item.distances) leaves.push(d.forward(distance));
    } else if (item.kind === 'turn') {
      for (const angle of item.angles) leaves.push({ kind: 'turn', direction: item.direction, angle });
    } else if (item.kind === 'color') {
      leaves.push(d.color(item.color));
    }
  }
  return leaves;
}

function isRedundantPair(prev: BlockDraft, next: BlockDraft): boolean {
  if (prev.kind === 'turn' && next.kind === 'turn' && prev.angle === 90 && next.angle === 90) {
    return prev.direction !== next.direction;
  }
  if (prev.kind === 'color' && next.kind === 'color') return true;
  return false;
}

function isRedundantTriple(a: BlockDraft, b: BlockDraft, c: BlockDraft): boolean {
  return (
    a.kind === 'turn' &&
    b.kind === 'turn' &&
    c.kind === 'turn' &&
    a.angle === 90 &&
    b.angle === 90 &&
    c.angle === 90 &&
    a.direction === b.direction &&
    b.direction === c.direction
  );
}

/** Enumerates every canonical program up to `maxBlocks` for small choice toolboxes with `repeat-until`. */
function enumerateChoicePrograms(
  toolbox: readonly ToolboxItem[],
  maxBlocks: number,
  repeatCounts: readonly number[],
): BlockDraft[][] {
  const leaves = leafBlocksOf(toolbox);
  const hasRepeat = toolbox.some((item) => item.kind === 'repeat');
  const untilConditions: UntilCondition[] = toolbox.flatMap((item) =>
    item.kind === 'repeat-until' ? [item.condition] : [],
  );

  const listsBySize: BlockDraft[][][] = Array.from({ length: maxBlocks + 1 }, () => []);
  listsBySize[0] = [[]];

  const blocksOfExactSize = (size: number): BlockDraft[] => {
    const out: BlockDraft[] = [];
    if (size === 1) {
      out.push(...leaves);
      return out;
    }
    const innerLists = listsBySize[size - 1] ?? [];
    if (hasRepeat) {
      for (const body of innerLists) {
        if (body.length === 1 && body[0]?.kind === 'turn' && body[0].angle === 90) continue;
        for (const count of repeatCounts) out.push(d.repeat(count, body));
      }
    }
    for (const condition of untilConditions) {
      for (const body of innerLists) out.push(d.repeatUntil(condition, body));
    }
    return out;
  };

  const singleBySize: BlockDraft[][] = Array.from({ length: maxBlocks + 1 }, () => []);
  for (let size = 1; size <= maxBlocks; size++) {
    singleBySize[size] = blocksOfExactSize(size);
    const lists: BlockDraft[][] = [];
    for (let firstSize = 1; firstSize <= size; firstSize++) {
      const restLists = listsBySize[size - firstSize] ?? [];
      for (const block of singleBySize[firstSize] ?? []) {
        for (const rest of restLists) {
          const next = rest[0];
          const second = rest[1];
          if (next !== undefined && isRedundantPair(block, next)) continue;
          if (next !== undefined && second !== undefined && isRedundantTriple(block, next, second)) continue;
          lists.push([block, ...rest]);
        }
      }
    }
    listsBySize[size] = lists;
  }

  const all: BlockDraft[][] = [];
  for (let size = 1; size <= maxBlocks; size++) {
    for (const list of listsBySize[size] ?? []) all.push(list);
  }
  return all;
}

const posesKey = (poses: readonly RobotState[]) =>
  poses.map((pose) => `${String(pose.x)},${String(pose.y)},${String(pose.heading)}`).join('|');

/**
 * Searches for any `if`-free program that solves a ChoicePuzzle.
 * - Without `repeat-until`, runs an unbounded joint-state BFS over all leaf moves, proving no
 *   `if`-free program of any length or repeat structure solves every board.
 * - With `repeat-until`, exhaustively enumerates every `if`-free AST up to `puzzle.blockLimit`.
 */
function findIfFreeChoiceSolution(puzzle: ChoicePuzzle): BlockDraft[] | null {
  const withoutIf = puzzle.toolbox.filter((item) => item.kind !== 'if' && item.kind !== 'if-else');
  const hasUntil = withoutIf.some((item) => item.kind === 'repeat-until');

  if (hasUntil) {
    const maxSpan = Math.max(...puzzle.boards.map((board) => Math.max(board.canvas.width, board.canvas.height)));
    const repeatCounts = Array.from({ length: Math.max(0, maxSpan - 1) }, (_, index) => index + 2);
    for (const blocks of enumerateChoicePrograms(withoutIf, puzzle.blockLimit, repeatCounts)) {
      if (runChoicePuzzle(puzzle, buildProgram(blocks)).solved) return blocks;
    }
    return null;
  }

  const leaves = leafBlocksOf(withoutIf).map((block) => ({ block, program: buildProgram([block]) }));
  const initialPoses = puzzle.boards.map((board) => board.start);

  const visited = new Set<string>([posesKey(initialPoses)]);
  const queue: Array<{ readonly poses: readonly RobotState[]; readonly path: readonly BlockDraft[] }> = [
    { poses: initialPoses, path: [] },
  ];

  for (let head = 0; head < queue.length; head++) {
    const current = queue[head];
    if (current === undefined) break;
    for (const { block, program } of leaves) {
      const nextPoses: RobotState[] = [];
      let blocked = false;
      for (let i = 0; i < puzzle.boards.length; i++) {
        const board = puzzle.boards[i];
        const pose = current.poses[i];
        if (board === undefined || pose === undefined) continue;
        const run = runProgram(program, { ...boardWorld(board), start: pose });
        if (run.outcome !== 'finished' || run.bumps.length > 0) {
          blocked = true;
          break;
        }
        nextPoses.push(run.robot);
      }
      if (blocked) continue;
      const nextPath = [...current.path, block];
      if (
        puzzle.boards.every((board, index) => {
          const pose = nextPoses[index];
          return pose !== undefined && samePoint(pose, board.finish);
        })
      ) {
        return nextPath;
      }
      const key = posesKey(nextPoses);
      if (!visited.has(key)) {
        visited.add(key);
        queue.push({ poses: nextPoses, path: nextPath });
      }
    }
  }
  return null;
}

/** Splits an axis-aligned integer segment into canonical undirected unit edges. */
function unitEdgesOf(segment: Segment): Array<{ readonly key: string; readonly color: PenColor }> {
  const x1 = Math.round(segment.from.x);
  const y1 = Math.round(segment.from.y);
  const x2 = Math.round(segment.to.x);
  const y2 = Math.round(segment.to.y);
  const dx = Math.sign(x2 - x1);
  const dy = Math.sign(y2 - y1);
  const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1));
  const out: Array<{ readonly key: string; readonly color: PenColor }> = [];
  for (let i = 0; i < steps; i++) {
    const ax = x1 + dx * i;
    const ay = y1 + dy * i;
    const bx = ax + dx;
    const by = ay + dy;
    const forward = ax < bx || (ax === bx && ay <= by);
    const key = forward
      ? `${String(ax)},${String(ay)}-${String(bx)},${String(by)}`
      : `${String(bx)},${String(by)}-${String(ax)},${String(ay)}`;
    out.push({ key, color: segment.color });
  }
  return out;
}

interface TriggerTransition {
  readonly nextState: number;
  /** Compact sorted `[edgeIndex, colorCode]` pairs painted by running this program from the state. */
  readonly paints: readonly (readonly [number, number])[];
}

interface TriggerBehavior {
  readonly blocks: readonly BlockDraft[];
  readonly transitions: readonly (TriggerTransition | null)[];
  readonly signature: string;
  readonly startsValid: boolean;
  readonly touchesColors: number;
}

function composeTransition(
  first: TriggerTransition | null | undefined,
  secondTable: readonly (TriggerTransition | null)[],
): TriggerTransition | null {
  if (first === null || first === undefined) return null;
  const second = secondTable[first.nextState];
  if (second === null || second === undefined) return null;
  if (first.paints.length === 0) return second;
  if (second.paints.length === 0) return { nextState: second.nextState, paints: first.paints };
  const merged = new Map<number, number>();
  for (const [idx, code] of first.paints) merged.set(idx, code);
  for (const [idx, code] of second.paints) merged.set(idx, code);
  return {
    nextState: second.nextState,
    paints: [...merged.entries()].toSorted((a, b) => a[0] - b[0]),
  };
}

function makeBehavior(
  blocks: readonly BlockDraft[],
  transitions: readonly (TriggerTransition | null)[],
  startStateIndex: number,
  stateColors: readonly number[],
): TriggerBehavior | null {
  let anyValid = false;
  let touchesColors = 0;
  const sigParts: string[] = [];
  for (const entry of transitions) {
    if (entry === null) {
      sigParts.push('x');
      continue;
    }
    anyValid = true;
    const endColor = stateColors[entry.nextState];
    if (endColor !== undefined) touchesColors |= 1 << endColor;
    for (const [, code] of entry.paints) touchesColors |= 1 << code;
    sigParts.push(`${String(entry.nextState)}:${entry.paints.map(([i, c]) => `${String(i)}=${String(c)}`).join(',')}`);
  }
  if (!anyValid) return null;
  return {
    blocks,
    transitions,
    signature: sigParts.join(';'),
    startsValid: transitions[startStateIndex] !== null,
    touchesColors,
  };
}

function checkConditionAt(puzzle: EventLoopPuzzle, state: RobotState, condition: IfCondition): boolean {
  switch (condition) {
    case 'rock-ahead': {
      const step = unitStep(state.heading);
      const ahead = { x: Math.round(state.x + step.x), y: Math.round(state.y + step.y) };
      return (puzzle.rocks ?? []).some((rock) => samePoint(rock, ahead));
    }
    case 'tile-red':
      return (puzzle.redTiles ?? []).some((tile) => samePoint(tile, state));
    case 'edge-ahead': {
      const step = unitStep(state.heading);
      return !insideCanvas({ x: state.x + step.x, y: state.y + step.y }, puzzle.canvas);
    }
  }
}

/**
 * Exhaustively searches every `(robot, second)` program pair allowed by `puzzle.toolbox` minus
 * `excludedKinds` up to `puzzle.blockLimit`, across any trigger firing sequence of any length.
 * Uses bottom-up observational-equivalence synthesis so every behavior up to `blockLimit` is
 * covered exactly in milliseconds.
 */
function findEventLoopSolutionWithout(
  puzzle: EventLoopPuzzle,
  excludedKinds: readonly ToolboxItem['kind'][],
  options: { readonly maxFires?: number } = {},
): { readonly robot: readonly BlockDraft[]; readonly second: readonly BlockDraft[]; readonly order: string[] } | null {
  const subset = puzzle.toolbox.filter((item) => !excludedKinds.includes(item.kind));
  if (subset.some((item) => item.kind === 'pen-up' || item.kind === 'pen-down')) {
    throw new Error('Event-loop search assumes pen stays down on target vertices.');
  }

  const colors: PenColor[] = [puzzle.start.color];
  for (const item of subset) {
    if (item.kind === 'color' && !colors.includes(item.color)) colors.push(item.color);
  }
  const colorCode = (color: PenColor) => colors.indexOf(color) + 1;

  const edgeIndex = new Map<string, number>();
  const targetEdgeColors: number[] = [];
  const vertexMap = new Map<string, { readonly x: number; readonly y: number }>();
  const addVertex = (x: number, y: number) => {
    const key = `${String(x)},${String(y)}`;
    if (!vertexMap.has(key)) vertexMap.set(key, { x, y });
  };
  addVertex(puzzle.start.x, puzzle.start.y);
  for (const segment of puzzle.target) {
    for (const edge of unitEdgesOf(segment)) {
      let index = edgeIndex.get(edge.key);
      if (index === undefined) {
        index = targetEdgeColors.length;
        edgeIndex.set(edge.key, index);
        targetEdgeColors.push(colorCode(edge.color));
      } else {
        targetEdgeColors[index] = colorCode(edge.color);
      }
      const [a, b] = edge.key.split('-');
      for (const pair of [a, b]) {
        const [sx, sy] = (pair ?? '0,0').split(',');
        addVertex(Number(sx), Number(sy));
      }
    }
  }
  if (targetEdgeColors.some((code) => code === 0)) return null;

  const headings = [0, 90, 180, 270] as const;
  const vertices = [...vertexMap.values()];
  const states: RobotState[] = [];
  const stateColors: number[] = [];
  const stateIndex = new Map<string, number>();
  for (const vertex of vertices) {
    for (const heading of headings) {
      for (const color of colors) {
        const index = states.length;
        states.push({ x: vertex.x, y: vertex.y, heading, penDown: true, color });
        stateColors.push(colorCode(color));
        stateIndex.set(`${String(vertex.x)},${String(vertex.y)},${String(heading)},${color}`, index);
      }
    }
  }
  const startStateIndex = stateIndex.get(
    `${String(puzzle.start.x)},${String(puzzle.start.y)},${String(puzzle.start.heading)},${puzzle.start.color}`,
  );
  if (startStateIndex === undefined) throw new Error('Missing start state index.');

  const identityTransitions: TriggerTransition[] = states.map((_, idx) => ({ nextState: idx, paints: [] }));

  // Size-1 leaf behaviors computed once via interpreter.
  const leafBehaviors: TriggerBehavior[] = [];
  for (const leaf of leafBlocksOf(subset)) {
    const program = buildProgram([leaf]);
    const transitions: (TriggerTransition | null)[] = states.map((state) => {
      const run = runProgram(program, eventLoopWorld(puzzle, state));
      if (run.outcome !== 'finished' || run.bumps.length > 0) return null;
      const nextIndex = stateIndex.get(
        `${String(Math.round(run.robot.x))},${String(Math.round(run.robot.y))},${String(run.robot.heading)},${run.robot.color}`,
      );
      if (nextIndex === undefined) return null;
      const finalPaint = new Map<number, number>();
      for (const segment of run.segments) {
        for (const edge of unitEdgesOf(segment)) {
          const idx = edgeIndex.get(edge.key);
          if (idx === undefined) return null;
          finalPaint.set(idx, colorCode(edge.color));
        }
      }
      return { nextState: nextIndex, paints: [...finalPaint.entries()].toSorted((a, b) => a[0] - b[0]) };
    });
    const behavior = makeBehavior([leaf], transitions, startStateIndex, stateColors);
    if (behavior !== null) leafBehaviors.push(behavior);
  }

  const hasRepeat = subset.some((item) => item.kind === 'repeat');
  const ifConditions: IfCondition[] = subset.flatMap((item) => (item.kind === 'if' ? [item.condition] : []));
  const ifElseConditions: IfCondition[] = subset.flatMap((item) => (item.kind === 'if-else' ? [item.condition] : []));
  const maxSpan = Math.max(puzzle.canvas.width, puzzle.canvas.height) + 4;
  const repeatCounts = Array.from({ length: Math.max(0, maxSpan) }, (_, index) => index + 2);

  // Bottom-up synthesis: keep each unique transition table at its minimum block size.
  const globalSeen = new Map<string, number>();
  const bySize: TriggerBehavior[][] = Array.from({ length: puzzle.blockLimit + 1 }, () => []);
  const allBehaviors: TriggerBehavior[] = [];

  const register = (size: number, behavior: TriggerBehavior | null) => {
    if (behavior === null) return;
    const knownSize = globalSeen.get(behavior.signature);
    if (knownSize !== undefined && knownSize <= size) return;
    globalSeen.set(behavior.signature, size);
    bySize[size]?.push(behavior);
    allBehaviors.push(behavior);
  };

  for (const leaf of leafBehaviors) register(1, leaf);

  for (let size = 2; size <= puzzle.blockLimit; size++) {
    // 1. Sequences: split size = leftSize + rightSize.
    for (let leftSize = 1; leftSize < size; leftSize++) {
      const rightSize = size - leftSize;
      for (const left of bySize[leftSize] ?? []) {
        for (const right of bySize[rightSize] ?? []) {
          const composed = left.transitions.map((t) => composeTransition(t, right.transitions));
          register(size, makeBehavior([...left.blocks, ...right.blocks], composed, startStateIndex, stateColors));
        }
      }
    }

    // 2. Single-body containers wrapping size - 1: repeat(k, body) and if(cond, body).
    const innerList = bySize[size - 1] ?? [];
    if (hasRepeat) {
      for (const body of innerList) {
        let acc = body.transitions;
        for (let count = 2; count <= (repeatCounts.at(-1) ?? 2); count++) {
          acc = acc.map((t) => composeTransition(t, body.transitions));
          if (acc.every((t) => t === null)) break;
          register(size, makeBehavior([d.repeat(count, body.blocks)], acc, startStateIndex, stateColors));
        }
      }
    }
    for (const condition of ifConditions) {
      const condTruth = states.map((state) => checkConditionAt(puzzle, state, condition));
      for (const body of innerList) {
        const transitions = states.map((_, idx) =>
          condTruth[idx] === true ? (body.transitions[idx] ?? null) : (identityTransitions[idx] ?? null),
        );
        register(size, makeBehavior([d.ifBlock(condition, body.blocks)], transitions, startStateIndex, stateColors));
      }
    }
    for (const condition of ifElseConditions) {
      const condTruth = states.map((state) => checkConditionAt(puzzle, state, condition));
      for (let thenSize = 0; thenSize <= size - 1; thenSize++) {
        const elseSize = size - 1 - thenSize;
        if (thenSize === 0 && elseSize === 0) continue;
        const thenList =
          thenSize === 0
            ? [{ blocks: [] as readonly BlockDraft[], transitions: identityTransitions }]
            : (bySize[thenSize] ?? []);
        const elseList =
          elseSize === 0
            ? [{ blocks: [] as readonly BlockDraft[], transitions: identityTransitions }]
            : (bySize[elseSize] ?? []);
        for (const thenB of thenList) {
          for (const elseB of elseList) {
            const transitions = states.map((_, idx) =>
              condTruth[idx] === true ? (thenB.transitions[idx] ?? null) : (elseB.transitions[idx] ?? null),
            );
            register(
              size,
              makeBehavior(
                [d.ifElse(condition, thenB.blocks, elseB.blocks)],
                transitions,
                startStateIndex,
                stateColors,
              ),
            );
          }
        }
      }
    }
  }

  let requiredColorMask = 0;
  for (const code of targetEdgeColors) requiredColorMask |= 1 << code;
  const targetColorsKey = targetEdgeColors.join('');
  const emptyEdges = Array.from({ length: targetEdgeColors.length }, () => 0);

  for (let i = 0; i < allBehaviors.length; i++) {
    const a = allBehaviors[i];
    if (a === undefined) continue;
    for (let j = i; j < allBehaviors.length; j++) {
      const b = allBehaviors[j];
      if (b === undefined) continue;
      if (!a.startsValid && !b.startsValid) continue;
      if (((a.touchesColors | b.touchesColors) & requiredColorMask) !== requiredColorMask) continue;

      const visited = new Set<string>();
      const startKey = `${String(startStateIndex)}|${emptyEdges.join('')}|0`;
      visited.add(startKey);
      const queue: Array<{
        readonly pose: number;
        readonly edges: readonly number[];
        readonly fired: number;
        readonly order: readonly ('robot' | 'second')[];
      }> = [{ pose: startStateIndex, edges: emptyEdges, fired: 0, order: [] }];

      for (let head = 0; head < queue.length; head++) {
        const node = queue[head];
        if (node === undefined) break;
        if (options.maxFires !== undefined && node.order.length >= options.maxFires) continue;
        const triggers: readonly [TriggerBehavior, 'robot' | 'second', number][] = [
          [a, 'robot', 1],
          [b, 'second', 2],
        ];
        for (const [behavior, name, bit] of triggers) {
          const step = behavior.transitions[node.pose];
          if (step === null || step === undefined) continue;
          const nextEdges = [...node.edges];
          for (const [idx, code] of step.paints) nextEdges[idx] = code;
          const nextFired = node.fired | bit;
          const edgeKey = nextEdges.join('');
          if (nextFired === 3 && edgeKey === targetColorsKey) {
            const witness = { robot: a.blocks, second: b.blocks, order: [...node.order, name] };
            const verified = runEventLoopProgram(
              { ...puzzle, fireOrder: witness.order },
              { robot: buildProgram(witness.robot), second: buildProgram(witness.second) },
            );
            if (isEventLoopSolved(puzzle, verified)) return witness;
          }
          const stateKey = `${String(step.nextState)}|${edgeKey}|${String(nextFired)}`;
          if (!visited.has(stateKey)) {
            visited.add(stateKey);
            queue.push({ pose: step.nextState, edges: nextEdges, fired: nextFired, order: [...node.order, name] });
          }
        }
      }
    }
  }
  return null;
}

describe('every puzzle that teaches if cannot be solved without an if block', () => {
  const firstIfWithIf = firstIfSteps.filter((puzzle) => hasIfTool(puzzle.toolbox));
  const choicesWithIf = choiceSteps.filter((puzzle) => hasIfTool(puzzle.toolbox));
  const eventLoopsWithIf = eventLoopSteps.filter((puzzle) => hasIfTool(puzzle.toolbox));

  it('covers all three robot activities that teach if', () => {
    expect(firstIfWithIf.length).toBeGreaterThan(0);
    expect(choicesWithIf.length).toBeGreaterThan(0);
    expect(eventLoopsWithIf.length).toBeGreaterThan(0);
  });

  it.each(firstIfWithIf.map((puzzle) => [puzzle.id, puzzle] as const))(
    'robot-first-if/%s has no if-free solution',
    (_id, puzzle) => {
      expect(findIfFreeChoiceSolution(puzzle)).toBeNull();
    },
  );

  it.each(choicesWithIf.map((puzzle) => [puzzle.id, puzzle] as const))(
    'robot-choices/%s has no if-free solution',
    (_id, puzzle) => {
      expect(findIfFreeChoiceSolution(puzzle)).toBeNull();
    },
  );

  it.each(eventLoopsWithIf.map((puzzle) => [puzzle.id, puzzle] as const))(
    'robot-event-loops/%s needs if (under any firing order) and needs repeat (in two trigger fires)',
    (_id, puzzle) => {
      expect(findEventLoopSolutionWithout(puzzle, ['if', 'if-else'])).toBeNull();
      expect(
        findEventLoopSolutionWithout(puzzle, ['repeat', 'repeat-until'], { maxFires: puzzle.fireOrder.length }),
      ).toBeNull();
    },
  );
});
