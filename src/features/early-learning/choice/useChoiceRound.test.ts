// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ActivityKit, FeedbackOptions } from '../../../activityShell/kit.ts';
import { createManualScheduler, type ManualScheduler } from '../../../core/activityKit/scheduler.ts';
import { createScope } from '../../../core/activityKit/scope.ts';
import { asContentBand, asLookBand } from '../../../core/bands.ts';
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

/** `turns` holds each sequence's `onStart`, so a test can say when a string's turn comes. */
function fakeKit(scheduler: ManualScheduler, band: 'band-3-5' | 'band-6-8' | 'band-9-12' = 'band-3-5') {
  const calls: KitCall[] = [];
  const turns: ((index: number) => void)[] = [];
  const kit: ActivityKit = {
    lookBand: asLookBand(band),
    contentBand: asContentBand(band),
    scope: createScope(scheduler),
    clock: scheduler,
    reducedMotion: false,
    speak: unexpected('speak'),
    speakSequence: (handles, onStart) => {
      calls.push({ call: 'say', ids: handles.map((handle) => handle.id) });
      if (onStart !== undefined) turns.push(onStart);
      return Promise.resolve();
    },
    speakLabel: unexpected('speakLabel'),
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
    recordPractice: unexpected('recordPractice'),
    onStill: unexpected('onStill'),
    get state(): never {
      throw new Error('The choice round has no state');
    },
    pictures: { list: unexpected('pictures.list'), read: unexpected('pictures.read') },
  };
  return { kit, calls, turns };
}

const button = () => document.createElement('button');
const onRight = [numberHandle(4), feedback.thatsIt];

function setup({
  onWrong,
  whyOnWrong,
  band = 'band-3-5',
  choices = 3,
  explain = [],
}: {
  onWrong?: (choice: number) => SpokenHandle[];
  whyOnWrong?: (choice: number) => SpokenHandle | readonly SpokenHandle[] | undefined;
  band?: 'band-3-5' | 'band-6-8' | 'band-9-12';
  choices?: number;
  explain?: SpokenHandle[][];
} = {}) {
  const scheduler = createManualScheduler({ wall: 0 });
  const { kit, calls, turns } = fakeKit(scheduler, band);
  const hook = renderHook(() =>
    useChoiceRound(kit, {
      answer: 4,
      choices,
      onRight,
      explain,
      ...(onWrong && { onWrong }),
      ...(whyOnWrong && { whyOnWrong }),
    }),
  );
  const choose = (choice: number, why?: SpokenHandle | readonly SpokenHandle[]) =>
    act(() => hook.result.current.choose(choice, button(), [], why));
  /** What the buttons of the three choices carry, as data attributes and `disabled`. */
  const marks = (choice: number) => {
    const { onClick: _click, ...shown } = hook.result.current.button(choice);
    return shown;
  };
  return { scheduler, calls, turns, hook, choose, marks };
}

const open = { 'data-tried': false, 'data-answer': false, 'data-hint': false, disabled: false };

describe('useChoiceRound', () => {
  it('sets a wrong choice aside with a neutral line and keeps the round going', () => {
    const { calls, hook, choose, marks } = setup();
    choose(3);
    expect(calls).toEqual([
      { call: 'wrong', say: null },
      { call: 'say', ids: [feedback.tryAnother.id] },
    ]);
    expect(marks(3)).toEqual({ ...open, 'data-tried': true, disabled: true });
    expect(marks(4)).toEqual(open);
    expect(hook.result.current.answered).toBe(false);
  });

  it('names what was picked before it asks for another, when the activity says how', () => {
    const { calls, choose } = setup({ onWrong: (choice) => [numberHandle(choice)] });
    choose(3);
    expect(calls).toEqual([
      { call: 'wrong', say: null },
      { call: 'say', ids: [numberHandle(3).id, feedback.tryAnother.id] },
    ]);
  });

  it('names a pick by what its button says, since a finger never hears the hover, then explains', () => {
    const explain = [[numberHandle(1)], [numberHandle(2)]];
    const { calls, turns, hook } = setup({ explain });
    const tap = (choice: number) => act(() => hook.result.current.choose(choice, button(), [numberHandle(choice)]));
    tap(3);
    expect(calls.at(-1)).toEqual({ call: 'say', ids: [numberHandle(3).id, feedback.tryAnother.id] });
    tap(5);
    expect(calls.at(-1)).toEqual({
      call: 'say',
      ids: [feedback.hereItIs, ...explain.flat()].map((handle) => handle.id),
    });
    // The stage points at nothing until the explanation itself begins.
    const steps = [0, 1, 2].map((index) => {
      act(() => turns[0]?.(index));
      return hook.result.current.explaining;
    });
    expect(steps).toEqual([null, 0, 1]);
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
    // One line, so neither the name nor "Here it is" cuts the other off.
    expect(calls.slice(2)).toEqual([
      { call: 'wrong', say: null },
      { call: 'hint', say: null },
      { call: 'say', ids: [feedback.hereItIs.id] },
    ]);
    expect(hook.result.current.hinted).toBe(true);
    expect(marks(4)).toEqual({ ...open, 'data-hint': true });
    choose(6);
    expect(calls.filter((entry) => entry.call === 'hint')).toHaveLength(1);
  });

  it('shows the answer after one wrong try when only two were offered', () => {
    const { calls, hook, choose, marks } = setup({ choices: 2 });
    choose(3);
    expect(calls).toEqual([
      { call: 'wrong', say: null },
      { call: 'hint', say: null },
      { call: 'say', ids: [feedback.hereItIs.id] },
    ]);
    expect(hook.result.current.hinted).toBe(true);
    expect(marks(4)).toEqual({ ...open, 'data-hint': true });
  });

  it('explains the answer after "Here it is", naming the step being said', () => {
    const explain = [[numberHandle(1)], [numberHandle(2), numberHandle(3)]];
    const { calls, turns, hook, choose } = setup({ explain });
    choose(3);
    choose(5);
    expect(calls.at(-1)).toEqual({
      call: 'say',
      ids: [feedback.hereItIs, ...explain.flat()].map((handle) => handle.id),
    });
    const [turn] = turns;
    const stepAt = (index: number) => {
      act(() => turn?.(index));
      return hook.result.current.explaining;
    };
    expect([0, 1, 2, 3].map(stepAt)).toEqual([null, 0, 1, 1]);
    // Tapping the answer ends the explanation.
    choose(4);
    expect(hook.result.current.explaining).toBeNull();
  });

  it('confirms the right choice, says it, and ends the round after a pause', () => {
    const { scheduler, calls, hook, choose, marks } = setup();
    choose(3);
    choose(4);
    expect(calls.slice(2)).toEqual([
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

  it('speaks a choice why on the first miss from age 6, and stays quiet about why for ages 3 to 5', () => {
    const why = numberHandle(9);

    const young = setup({ band: 'band-3-5', choices: 4 });
    young.choose(3, why);
    expect(young.calls).toEqual([
      { call: 'wrong', say: null },
      { call: 'say', ids: [feedback.tryAnother.id] },
    ]);

    const mid = setup({ band: 'band-6-8', choices: 4, onWrong: (choice) => [numberHandle(choice)] });
    mid.choose(3, why);
    expect(mid.calls).toEqual([
      { call: 'wrong', say: null },
      { call: 'say', ids: [numberHandle(3).id, why.id, feedback.tryAnother.id] },
    ]);

    // Also supports whyOnWrong option for age 9-12.
    const older = setup({ band: 'band-9-12', choices: 4, whyOnWrong: () => [why] });
    older.choose(3);
    expect(older.calls).toEqual([
      { call: 'wrong', say: null },
      { call: 'say', ids: [why.id, feedback.tryAnother.id] },
    ]);
  });
});
