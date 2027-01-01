import { describe, expect, it } from 'vitest';
import { validateFindTheSlipPuzzle } from '../../../core/activityKit/deeper/findTheSlip.ts';
import { canonicalDrawing } from './drawing.ts';
import { runProgram } from './interpreter.ts';
import { buildProgram } from './validate.ts';
import { generateRobotSlip, ROBOT_SLIP_WORLD } from './robotSlip.ts';

describe('robotSlip', () => {
  it('generates valid coding slip puzzles where only the right fix draws the target picture', () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const challenge = generateRobotSlip(seed);
      expect(validateFindTheSlipPuzzle(challenge.puzzle)).toEqual([]);
      expect(JSON.stringify(challenge.slippedSegments)).not.toBe(JSON.stringify(challenge.targetSegments));
      for (const seg of [...challenge.targetSegments, ...challenge.slippedSegments]) {
        expect(seg.from.x).toBeGreaterThanOrEqual(0);
        expect(seg.from.x).toBeLessThanOrEqual(ROBOT_SLIP_WORLD.canvas.width);
        expect(seg.from.y).toBeGreaterThanOrEqual(0);
        expect(seg.from.y).toBeLessThanOrEqual(ROBOT_SLIP_WORLD.canvas.height);
        expect(seg.to.x).toBeGreaterThanOrEqual(0);
        expect(seg.to.x).toBeLessThanOrEqual(ROBOT_SLIP_WORLD.canvas.width);
        expect(seg.to.y).toBeGreaterThanOrEqual(0);
        expect(seg.to.y).toBeLessThanOrEqual(ROBOT_SLIP_WORLD.canvas.height);
      }

      const slipIndex = challenge.puzzle.steps.findIndex((s) => s.id === challenge.puzzle.slipStepId);
      const baseShown = challenge.puzzle.steps.map((s) => s.meta?.shown ?? 'up');
      const targetKey = JSON.stringify(challenge.targetSegments);

      for (const fix of challenge.puzzle.fixes) {
        const applied = baseShown.map((dir, i) => (i === slipIndex ? (fix.meta?.direction ?? dir) : dir));
        const drawn = canonicalDrawing(
          runProgram(buildProgram(applied.map((direction) => ({ kind: 'move', direction }))), ROBOT_SLIP_WORLD)
            .segments,
        );
        expect(JSON.stringify(drawn) === targetKey).toBe(fix.id === challenge.puzzle.correctFixId);
      }
    }
  });
});
