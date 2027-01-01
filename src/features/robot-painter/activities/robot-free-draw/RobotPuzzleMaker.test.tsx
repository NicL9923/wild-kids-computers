// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { useMemo, useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit, type FakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { MAX_ROBOT_PUZZLE_STEPS } from '../../engine/customRobotPuzzle.ts';
import type { MoveDirection } from '../../engine/program.ts';
import type { RobotWork } from '../../savedWork.ts';
import { RobotPuzzleMaker } from './RobotPuzzleMaker.tsx';
import { strings } from './strings.ts';

afterEach(cleanup);

function open() {
  const shelf: { work: RobotWork; fake: FakeKit<RobotWork> | null } = {
    work: { programs: {}, walks: {} },
    fake: null,
  };
  function Harness() {
    const [, redraw] = useState(0);
    const fake = useMemo(
      () =>
        createFakeKit<RobotWork>({
          state: {
            get value() {
              return shelf.work;
            },
            loaded: true,
            update: (change) => {
              shelf.work = change(shelf.work);
              redraw((count) => count + 1);
            },
          },
        }),
      [],
    );
    shelf.fake = fake;
    return <RobotPuzzleMaker kit={fake.kit} />;
  }
  const { container } = render(<Harness />);
  const find = (selector: string) => {
    const button = container.querySelector<HTMLButtonElement>(selector);
    if (button === null) throw new Error(`Missing ${selector}`);
    return button;
  };
  const press = (selector: string) => fireEvent.click(find(selector));
  const make = (...steps: readonly MoveDirection[]) => {
    for (const step of steps) press(`[data-maker-dir="${step}"]`);
  };
  const play = (...steps: readonly MoveDirection[]) => {
    for (const step of steps) press(`[data-play-dir="${step}"]`);
  };
  const error = () => container.querySelector('[data-make-error="true"]')?.textContent;
  const calls = (name: string) => shelf.fake?.calls.filter(({ call }) => call === name) ?? [];
  return { container, shelf, calls, error, find, make, play, press };
}

describe('RobotPuzzleMaker', () => {
  it.each([
    ['one arrow', ['up'], strings.tooShort],
    ['a robot that walks off the paper', ['up', 'up', 'up', 'up', 'up'], strings.hitsEdge],
    ['a picture of one line', ['up', 'down'], strings.needsLines],
  ] as const)('keeps %s off the shelf and says why, without counting a mistake', (_name, steps, reason) => {
    const { shelf, calls, error, make, press } = open();
    make(...steps);
    press('[data-make-check="true"]');
    expect(error()).toBe(reason.text);
    expect(shelf.work.customPuzzles?.puzzles ?? []).toHaveLength(0);
    expect(calls('wrong')).toHaveLength(0);
  });

  it('takes back the last arrow, clears them all, and stops at the most a puzzle holds', () => {
    const { container, find, make, press } = open();
    const pills = () => container.querySelectorAll('.rpd-step-pill').length;
    make('up', 'right');
    press('[data-maker-undo="true"]');
    expect(pills()).toBe(1);
    make('left');
    press('[data-maker-clear="true"]');
    expect(pills()).toBe(0);
    for (let step = 0; step < MAX_ROBOT_PUZZLE_STEPS; step += 1) make(step % 2 === 0 ? 'up' : 'down');
    expect(find('[data-maker-dir="up"]').disabled).toBe(true);
  });

  it('saves a good puzzle, lets someone miss it, and is solved by another way to draw it', () => {
    const { container, shelf, calls, make, play, press } = open();
    make('up', 'right');
    press('[data-make-check="true"]');
    expect(shelf.work.customPuzzles?.puzzles.map(({ puzzle }) => puzzle.steps)).toEqual([['up', 'right']]);

    press('[data-make-play="true"]');
    play('up');
    press('[data-play-check="true"]');
    expect(container.querySelector('[data-make-solved="true"]')).toBeNull();
    expect(calls('say').at(-1)).toEqual({ call: 'say', ids: [strings.notMatchYet.id] });
    expect(calls('wrong')).toHaveLength(0);

    // Going over a line twice draws the same picture.
    play('down', 'up', 'right');
    press('[data-play-check="true"]');
    expect(container.querySelector('[data-make-solved="true"]')).not.toBeNull();
  });
});
