// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createKit, createTally } from '../../../../activityShell/kit.ts';
import { createManualScheduler } from '../../../../core/activityKit/scheduler.ts';
import { createScope } from '../../../../core/activityKit/scope.ts';
import { asContentBand, asLookBand } from '../../../../core/bands.ts';
import { defineStrings } from '../../../../core/strings/defineStrings.ts';
import { ANSWER_PAUSE_MS } from '../../choice/rules.ts';
import { useStageSort } from './useStageSort.ts';

const testStrings = defineStrings('use-stage-sort-test', {
  longReason: { text: 'Polar bears have thick fur and blubber that keep them warm on the ice.' },
  miss: { text: 'Try again.' },
});

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function Harness({ kit, onFinished }: { kit: ReturnType<typeof createKit<never>>; onFinished: () => void }) {
  const { carry } = useStageSort<'bear', 'ice'>(kit, {
    required: ['bear'],
    targets: ['ice'],
    fits: (item, target) => item === 'bear' && target === 'ice',
    onPlaced: () => [testStrings.longReason],
    onDone: () => [testStrings.longReason],
    onMiss: () => [testStrings.miss],
    onFinished,
  });

  return (
    <div>
      <button type='button' data-item='bear' {...carry.item('bear')}>
        bear
      </button>
      <div data-target='ice' {...carry.target('ice')} />
    </div>
  );
}

describe('useStageSort', () => {
  afterEach(cleanup);

  it('waits past ANSWER_PAUSE_MS * 2 until the final spoken reason ends before calling onFinished', async () => {
    const scheduler = createManualScheduler({ wall: Date.UTC(2026, 10, 14) });
    const clip = deferred();
    const onFinished = vi.fn<() => void>();
    const kit = createKit<never>({
      lookBand: asLookBand('band-6-8'),
      contentBand: asContentBand('band-6-8'),
      scope: createScope(scheduler),
      tally: createTally(),
      state: null,
      reducedMotion: false,
      pictures: {
        list: () => Promise.reject(new Error('no pictures')),
        read: () => Promise.reject(new Error('no pictures')),
      },
      onRoundComplete: () => undefined,
      onStepSolved: () => undefined,
      onCheckpoint: () => undefined,
      onHoldCheckpoint: () => () => undefined,
      host: {
        clock: { now: () => 0, monotonic: () => 0 },
        activityId: 'animal-homes',
        audio: {
          speak: () => clip.promise,
          speakSequence: () => clip.promise,
          speakLabel: () => Promise.resolve(),
          cancelSpeech: () => undefined,
          play: () => undefined,
          startContinuous: () => ({ set: () => undefined, stop: () => undefined }),
          speechSettled: () => clip.promise,
        },
        onInstruction: () => undefined,
        onFeedback: () => undefined,
      },
    });

    render(<Harness kit={kit} onFinished={onFinished} />);

    const item = document.querySelector<HTMLElement>('[data-item="bear"]');
    const target = document.querySelector<HTMLElement>('[data-target="ice"]');
    if (item === null || target === null) throw new Error('Missing item or target');
    Object.defineProperty(item, 'getBoundingClientRect', { value: () => new DOMRect(0, 0, 100, 100) });
    Object.defineProperty(target, 'getBoundingClientRect', { value: () => new DOMRect(200, 0, 100, 100) });

    // Drag the item onto the target.
    fireEvent.pointerDown(item, { clientX: 50, clientY: 50, button: 0, buttons: 1, pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: 250, clientY: 50, buttons: 1, pointerId: 1 });
    fireEvent.pointerUp(window, { clientX: 250, clientY: 50, button: 0, buttons: 0, pointerId: 1 });

    // Advance well past the old 2.8s fixed timer while speech is still playing.
    await act(async () => {
      scheduler.advance(ANSWER_PAUSE_MS * 2 + 2000);
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(onFinished).not.toHaveBeenCalled();

    // Once the spoken reason finishes, onFinished runs.
    await act(async () => {
      clip.resolve();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(onFinished).toHaveBeenCalledTimes(1);
  });
});
