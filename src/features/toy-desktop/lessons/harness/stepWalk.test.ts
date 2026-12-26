import { describe, expect, it } from 'vitest';
import { createToyClipboard } from '../../../../app/inputGuards.ts';
import { buildDesktop } from '../../model/build.ts';
import { reduce, type DesktopAction } from '../../model/desktop.ts';
import type { LessonStep } from './lesson.ts';
import { startSteps, stepAfter } from './stepWalk.ts';

const makeFolder: DesktopAction = { type: 'command', windowId: 'w1', command: 'new-folder' };
const closeWindow: DesktopAction = { type: 'close-window', windowId: 'w1' };

const makeStep: LessonStep = {
  done: (_state, events) => events.some((event) => event.type === 'folder-created'),
};
/** A step that needs the window, which the child can close. */
const windowStep: LessonStep = {
  done: () => false,
  possible: (state) => state.windows.length > 0,
};

/** Makes the folder, which finishes the first step, then closes the window the second step needs. */
function makeThenClose(steps: readonly LessonStep[]) {
  const clipboard = createToyClipboard();
  const round = buildDesktop({ windows: [{ app: 'file-explorer' }] });
  const made = reduce(round, makeFolder, { clipboard });
  const first = stepAfter(steps, startSteps(round), made, makeFolder, clipboard);
  const closed = reduce(made.state, closeWindow, { clipboard });
  const second = stepAfter(steps, first.progress, closed, closeWindow, clipboard);
  return { round, made: made.state, closed: closed.state, first, second };
}

describe('a step the child made impossible', () => {
  it('goes back to the desktop as that step began, and keeps what the earlier step did', () => {
    const { round, made, first, second } = makeThenClose([makeStep, windowStep]);
    expect(first).toMatchObject({ kind: 'done', putBack: false, progress: { step: 1 } });
    expect(made).not.toEqual(round);
    expect(second.kind).toBe('restore');
    expect(second.progress.step).toBe(1);
    expect(second.progress.start).toBe(made);
  });

  it('goes back to an earlier step on the desktop as it is now, when the step says so', () => {
    const { closed, second } = makeThenClose([makeStep, { ...windowStep, backToStep: () => 0 }]);
    expect(second.kind).toBe('restore');
    expect(second.progress.step).toBe(0);
    expect(second.progress.start).toBe(closed);
  });
});
