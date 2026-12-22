// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ActivityKit, FeedbackOptions } from '../../../activityShell/kit.ts';
import { createManualScheduler, type ManualScheduler } from '../../../core/activityKit/scheduler.ts';
import { createScope } from '../../../core/activityKit/scope.ts';
import type { SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { feedback, numberHandle } from '../../../core/strings/shared/index.ts';
import { useChoiceRound } from './useChoiceRound.ts';

/** What the round asked the kit to do, in order. The kit is the round's edge to the shell. */
type KitCall =
  | { call: 'correct' | 'wrong'; say: string | null }
  | { call: 'hint'; say: string | null }
  | { call: 'say'; ids: string[] }
  | { call: 'round-complete'; choices: number | undefined };

const unexpected = (name: string) => () => {
  throw new Error(`The choice round should not call kit.${name}`);
};

const said = (options?: FeedbackOptions) => options?.say?.id ?? null;

function fakeKit(scheduler: ManualScheduler): { kit: ActivityKit; calls: KitCall[] } {
  const calls: KitCall[] = [];
  const kit: ActivityKit = {
    scope: createScope(scheduler),
    clock: scheduler,
    reducedMotion: false,
    speak: unexpected('speak'),
    speakSequence: (handles: readonly SpokenHandle[]) => {
      calls.push({ call: 'say', ids: handles.map((handle) => handle.id) });
      return Promise.resolve();
    },
    setInstruction: unexpected('setInstruction'),
    play: unexpected('play'),
    startSound: unexpected('startSound'),
    feedback: {
      correct: (options) => calls.push({ call: 'correct', say: said(options) }),
      wrong: (options) => calls.push({ call: 'wrong', say: said(options) }),
    },
    hint: (say) => calls.push({ call: 'hint', say: say?.id ?? null }),
    roundComplete: (outcome) => calls.push({ call: 'round-complete', choices: outcome?.choices }),
    stepSolved: unexpected('stepSolved'),
    checkpoint: unexpected('checkpoint'),
    holdCheckpoint: () => () => undefined,
    get state(): never {
      throw new Error('The choice round has no state');
    },
    pictures: { list: unexpected('pictures.list'), read: unexpected('pictures.read') },
  };
  return { kit, calls };
}

const button = () => document.createElement('button');
const onRight = [numberHandle(4), feedback.thatsIt];

function setup(onWrong?: (choice: number) => SpokenHandle[], choices = 3) {
  const scheduler = createManualScheduler({ wall: 0 });
  const { kit, calls } = fakeKit(scheduler);
  const hook = renderHook(() => useChoiceRound(kit, { answer: 4, choices, onRight, ...(onWrong && { onWrong }) }));
  const choose = (choice: number) => act(() => hook.result.current.choose(choice, button()));
  /** What the buttons of the three choices carry, as data attributes and `disabled`. */
  const marks = (choice: number) => {
    const { onClick: _click, ...shown } = hook.result.current.button(choice);
    return shown;
  };
  return { scheduler, calls, hook, choose, marks };
}

const open = { 'data-tried': false, 'data-answer': false, 'data-hint': false, disabled: false };

describe('useChoiceRound', () => {
  it('sets a wrong choice aside with a neutral line and keeps the round going', () => {
    const { calls, hook, choose, marks } = setup();
    choose(3);
    expect(calls).toEqual([{ call: 'wrong', say: feedback.tryAnother.id }]);
    expect(marks(3)).toEqual({ ...open, 'data-tried': true, disabled: true });
    expect(marks(4)).toEqual(open);
    expect(hook.result.current.answered).toBe(false);
  });

  it('names what was picked before it asks for another, when the activity says how', () => {
    const { calls, choose } = setup((choice) => [numberHandle(choice)]);
    choose(3);
    expect(calls).toEqual([
      { call: 'wrong', say: null },
      { call: 'say', ids: [numberHandle(3).id, feedback.tryAnother.id] },
    ]);
  });

  it('ignores a choice already tried, so one mistake is counted once', () => {
    const { calls, choose } = setup();
    choose(3);
    choose(3);
    expect(calls.filter((entry) => entry.call === 'wrong')).toHaveLength(1);
  });

  it('shows the answer more plainly after two wrong tries, and counts that as a hint', () => {
    const { calls, hook, choose, marks } = setup();
    choose(3);
    choose(5);
    // The second wrong try says nothing itself, so "Here it is" is not cut off.
    expect(calls).toEqual([
      { call: 'wrong', say: feedback.tryAnother.id },
      { call: 'wrong', say: null },
      { call: 'hint', say: feedback.hereItIs.id },
    ]);
    expect(hook.result.current.hinted).toBe(true);
    expect(marks(4)).toEqual({ ...open, 'data-hint': true });
    choose(6);
    expect(calls.filter((entry) => entry.call === 'hint')).toHaveLength(1);
  });

  it('shows the answer after one wrong try when only two were offered', () => {
    const { calls, hook, choose, marks } = setup(undefined, 2);
    choose(3);
    expect(calls).toEqual([
      { call: 'wrong', say: null },
      { call: 'hint', say: feedback.hereItIs.id },
    ]);
    expect(hook.result.current.hinted).toBe(true);
    expect(marks(4)).toEqual({ ...open, 'data-hint': true });
  });

  it('confirms the right choice, says it, and ends the round after a pause', () => {
    const { scheduler, calls, hook, choose, marks } = setup();
    choose(3);
    choose(4);
    expect(calls.slice(1)).toEqual([
      { call: 'correct', say: null },
      { call: 'say', ids: onRight.map((handle) => handle.id) },
    ]);
    expect(marks(4)).toEqual({ ...open, 'data-answer': true });
    expect(marks(3)).toEqual({ ...open, 'data-tried': true, disabled: true });
    expect(marks(5)).toEqual({ ...open, disabled: true });
    expect(hook.result.current.hinted).toBe(false);
    scheduler.advance(1399);
    expect(calls.at(-1)?.call).toBe('say');
    scheduler.advance(1);
    expect(calls.at(-1)).toEqual({ call: 'round-complete', choices: 3 });
    // Nothing more happens once the answer is found.
    choose(5);
    choose(4);
    expect(calls.at(-1)).toEqual({ call: 'round-complete', choices: 3 });
  });
});
