import { describe, expect, it } from 'vitest';
import { robotAttemptMatches, savedRobotPuzzlesSchema, validateCustomRobotPuzzle } from './customRobotPuzzle.ts';

describe('customRobotPuzzle', () => {
  it('validates that custom robot puzzles draw at least two distinct lines inside the canvas', () => {
    expect(validateCustomRobotPuzzle({ steps: ['up'] })).toEqual({ ok: false, reason: 'too-short' });
    // Out and back draws only one unique segment.
    expect(validateCustomRobotPuzzle({ steps: ['up', 'down'] })).toEqual({ ok: false, reason: 'needs-lines' });
    // Starting at (2, 2) on a 5x5 canvas, three ups hits the top edge.
    expect(validateCustomRobotPuzzle({ steps: ['up', 'up', 'up'] })).toEqual({ ok: false, reason: 'hits-edge' });
    expect(validateCustomRobotPuzzle({ steps: ['up', 'right'] })).toEqual({ ok: true });
  });

  it('matches canonical drawings and drops invalid saved puzzles', () => {
    const target = { steps: ['up', 'right'] as const };
    expect(robotAttemptMatches(target, ['up', 'right'])).toBe(true);
    expect(robotAttemptMatches(target, ['right', 'up'])).toBe(false);

    const parsed = savedRobotPuzzlesSchema.parse({
      puzzles: [
        { id: 'good', createdAt: 1, puzzle: { steps: ['up', 'right', 'down'] } },
        { id: 'bad', createdAt: 2, puzzle: { steps: ['up', 'up', 'up'] } },
      ],
    });
    expect(parsed.puzzles.map((entry) => entry.id)).toEqual(['good']);
  });
});
