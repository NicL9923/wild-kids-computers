import { describe, expect, it } from 'vitest';
import { createToyClipboard } from '../../../../app/inputGuards.ts';
import { nodeAtPath } from '../../model/fileSystem.ts';
import { playSteps } from '../harness/playSteps.ts';
import activity from './activity.ts';
import { generateLevel } from './level.ts';
import { oneClickSteps } from './steps.ts';

describe('one-click-or-two level', () => {
  it('stays deterministic and enables doubleClickToOpen', () => {
    if (activity.kind !== 'rounds') throw new Error('expected rounds activity');
    for (const band of activity.bands) {
      const range = activity.difficulty[band];
      if (range === undefined) continue;
      for (const difficulty of [range.min, range.max]) {
        const level = generateLevel(7, difficulty, band);
        expect(level).toEqual(generateLevel(7, difficulty, band));
        expect(level.parts?.doubleClickToOpen).toBe(true);
        expect(level.files).toContain(level.target);
      }
    }
  });

  it('completes after picking then opening the target file on mouse', () => {
    const level = generateLevel(12, 2, 'band-6-8');
    const node = nodeAtPath(level.desktop.fs, level.target);
    if (node === undefined) throw new Error('missing target file');
    const steps = oneClickSteps(level, false);
    const result = playSteps(
      level.desktop,
      steps,
      [
        () => ({ type: 'explorer', windowId: 'w1', action: { type: 'select', nodeId: node.id } }),
        () => ({ type: 'open-file', fileId: node.id }),
      ],
      { clipboard: createToyClipboard() },
    );
    expect(result.done).toBe(steps.length);
    expect(result.wrong).toBe(0);
  });

  it('completes in one tap on touch', () => {
    const level = generateLevel(12, 2, 'band-6-8');
    const node = nodeAtPath(level.desktop.fs, level.target);
    if (node === undefined) throw new Error('missing target file');
    const steps = oneClickSteps(level, true);
    const result = playSteps(level.desktop, steps, [() => ({ type: 'open-file', fileId: node.id })], {
      clipboard: createToyClipboard(),
    });
    expect(result.done).toBe(steps.length);
    expect(result.wrong).toBe(0);
  });
});
