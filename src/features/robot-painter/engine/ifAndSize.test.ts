import { describe, expect, it } from 'vitest';
import { MAX_STEPS, runProgram, type World } from './interpreter.ts';
import { draft as d } from './program.ts';
import { buildProgram, validateProgram } from './validate.ts';

const baseWorld: World = {
  canvas: { width: 10, height: 10 },
  start: { x: 2, y: 5, heading: 90, penDown: true, color: 'blue' },
};

describe('if blocks and rocks/red tiles', () => {
  it('validates if blocks and rejects unknown conditions', () => {
    const valid = validateProgram({
      blocks: [{ id: 'a', kind: 'if', condition: 'rock-ahead', body: [{ id: 'b', kind: 'forward', distance: 1 }] }],
      definitions: [],
    });
    expect(valid.ok).toBe(true);

    const invalid = validateProgram({
      blocks: [{ id: 'a', kind: 'if', condition: 'laser-beam', body: [] }],
      definitions: [],
    });
    expect(invalid.ok).toBe(false);
  });

  it('stops a robot that tries to walk into a rock and records a bump', () => {
    const world: World = { ...baseWorld, rocks: [{ x: 3, y: 5 }] };
    const result = runProgram(buildProgram([d.forward(2)]), world);
    expect(result.bumps).toHaveLength(1);
    expect(result.robot.x).toBe(2);
    expect(result.robot.y).toBe(5);
  });

  it('runs the body of if-rock-ahead only when a rock is immediately ahead', () => {
    const turnAway = buildProgram([d.ifBlock('rock-ahead', [d.turnRight(90)]), d.forward(1)]);
    const clear = runProgram(turnAway, baseWorld);
    expect(clear.robot).toMatchObject({ x: 3, y: 5, heading: 90 });

    const blocked = runProgram(turnAway, { ...baseWorld, rocks: [{ x: 3, y: 5 }] });
    expect(blocked.robot).toMatchObject({ x: 2, y: 6, heading: 180 });
    expect(blocked.bumps).toHaveLength(0);
  });

  it('runs the body of if-tile-red only when standing on a red tile', () => {
    const program = buildProgram([d.ifBlock('tile-red', [d.turnLeft(90)]), d.forward(1)]);
    const plain = runProgram(program, baseWorld);
    expect(plain.robot).toMatchObject({ x: 3, y: 5, heading: 90 });

    const red = runProgram(program, { ...baseWorld, redTiles: [{ x: 2, y: 5 }] });
    expect(red.robot).toMatchObject({ x: 2, y: 4, heading: 0 });
  });

  it('always terminates when repeats wrap an if whose condition is always false', () => {
    const spin = buildProgram([
      d.repeat(36, [d.repeat(36, [d.repeat(36, [d.ifBlock('rock-ahead', [d.forward(1)])])])]),
    ]);
    const result = runProgram(spin, baseWorld);
    expect(result.outcome).toBe('step-limit');
    expect(result.steps).toBe(MAX_STEPS);
  });

  it('always terminates when repeats wrap an empty if block', () => {
    const spin = buildProgram([d.repeat(36, [d.repeat(36, [d.repeat(36, [d.ifBlock('tile-red', [])])])])]);
    const result = runProgram(spin, baseWorld);
    expect(result.outcome).toBe('step-limit');
    expect(result.steps).toBe(MAX_STEPS);
  });
});

describe('size variable blocks', () => {
  it('validates set-size, change-size, and forward-size and rejects bad values', () => {
    expect(
      validateProgram({
        blocks: [
          { id: 'a', kind: 'set-size', value: 3 },
          { id: 'b', kind: 'change-size', delta: 2 },
          { id: 'c', kind: 'forward-size' },
        ],
        definitions: [],
      }).ok,
    ).toBe(true);

    expect(
      validateProgram({
        blocks: [{ id: 'a', kind: 'set-size', value: 0 }],
        definitions: [],
      }).ok,
    ).toBe(false);

    expect(
      validateProgram({
        blocks: [{ id: 'a', kind: 'change-size', delta: 99 }],
        definitions: [],
      }).ok,
    ).toBe(false);
  });

  it('grows size inside a repeat and moves by the current size', () => {
    const program = buildProgram([d.setSize(1), d.repeat(3, [d.forwardSize(), d.changeSize(1)])]);
    const result = runProgram(program, baseWorld);
    expect(result.robot.size).toBe(4);
    expect(result.robot.x).toBe(2 + 1 + 2 + 3);
    expect(result.segments).toHaveLength(3);
  });

  it('clamps size to [1, 20]', () => {
    const shrink = runProgram(buildProgram([d.setSize(1), d.changeSize(-1)]), baseWorld);
    expect(shrink.robot.size).toBe(1);

    const grow = runProgram(buildProgram([d.setSize(19), d.changeSize(3)]), baseWorld);
    expect(grow.robot.size).toBe(20);
  });
});
