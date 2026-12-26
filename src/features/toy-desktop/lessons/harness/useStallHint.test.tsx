// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createKit, createTally } from '../../../../activityShell/kit.ts';
import { createManualScheduler } from '../../../../core/activityKit/scheduler.ts';
import { createScope } from '../../../../core/activityKit/scope.ts';
import { offerScreenKeys, resetInputKind } from '../../../computer-skills/shared/inputKind.ts';
import { generateLevel as inOutLevel } from '../in-and-out/level.ts';
import InAndOutActivity from '../in-and-out/InAndOutActivity.tsx';
import { generateLevel as wakeLevel } from '../wake-charge-sleep/level.ts';
import WakeChargeSleepActivity from '../wake-charge-sleep/WakeChargeSleepActivity.tsx';
import { STALL_HINT_MS, useStallHint } from './useStallHint.ts';

afterEach(() => {
  cleanup();
  resetInputKind();
});

function speakingKit(activityId: string) {
  const scheduler = createManualScheduler({ wall: Date.UTC(2026, 10, 14) });
  let speaking = false;
  const listeners = new Set<() => void>();
  const hints: (string | null)[] = [];
  const kit = createKit<never>({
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
      activityId,
      audio: {
        speak: () => Promise.resolve(),
        speakSequence: () => Promise.resolve(),
        speakLabel: () => Promise.resolve(),
        cancelSpeech: () => undefined,
        play: () => undefined,
        startContinuous: () => ({ set: () => undefined, stop: () => undefined }),
        get isSpeaking() {
          return speaking;
        },
        onSpeakingChange: (listener) => {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
      },
      onInstruction: () => undefined,
      onFeedback: () => undefined,
    },
  });
  const setSpeaking = (next: boolean) => {
    speaking = next;
    for (const listener of listeners) listener();
  };
  vi.spyOn(kit, 'hint').mockImplementation((say) => {
    hints.push(say?.id ?? null);
  });
  return { kit, scheduler, hints, setSpeaking };
}

function StallProbe({
  step,
  kit,
  onPoint,
}: {
  step: string | null;
  kit: ReturnType<typeof speakingKit>['kit'];
  onPoint: () => void;
}) {
  useStallHint(kit, step, onPoint);
  return null;
}

describe('useStallHint speech and solved-step guards (F19 defect 6)', () => {
  it('waits until speech finishes before firing and restarts the quiet wait', () => {
    const made = speakingKit('probe');
    const point = vi.fn<() => void>();
    render(<StallProbe step='s1' kit={made.kit} onPoint={point} />);

    act(() => made.scheduler.advance(STALL_HINT_MS - 1_300));
    act(() => made.setSpeaking(true));
    act(() => made.scheduler.advance(1_300));
    expect(point).not.toHaveBeenCalled();

    act(() => made.setSpeaking(false));
    act(() => made.scheduler.advance(STALL_HINT_MS - 1));
    expect(point).not.toHaveBeenCalled();
    act(() => made.scheduler.advance(1));
    expect(point).toHaveBeenCalledTimes(1);
  });

  it('disarms the stall hint in In and out once the warmup is solved', () => {
    const level = inOutLevel(1, 1, 'band-6-8');
    const made = speakingKit('in-and-out');
    const view = render(<InAndOutActivity level={level} band='band-6-8' kit={made.kit} />);
    act(() => made.scheduler.advance(STALL_HINT_MS - 1_300));
    const choice = view.container.querySelector<HTMLButtonElement>(`[data-warmup-choice="${level.warmup.answer}"]`);
    if (choice === null) throw new Error('missing warmup answer');
    fireEvent.click(choice);
    act(() => made.scheduler.advance(STALL_HINT_MS));
    expect(made.hints).toEqual([]);
  });

  it('disarms the stall hint in Wake, charge, and sleep once plugged in', () => {
    offerScreenKeys();
    const level = wakeLevel(1, 2, 'band-6-8');
    const made = speakingKit('wake-charge-sleep');
    const view = render(<WakeChargeSleepActivity level={level} band='band-6-8' kit={made.kit} />);
    const wakeBtn = view.container.querySelector<HTMLButtonElement>('[data-wake-button]');
    if (wakeBtn === null) throw new Error('missing wake button');
    fireEvent.click(wakeBtn);

    act(() => made.scheduler.advance(STALL_HINT_MS - 1_300));
    const plug = view.container.querySelector<HTMLButtonElement>('[data-plug]');
    if (plug === null) throw new Error('missing plug');
    fireEvent.keyDown(plug, { key: 'Enter' });
    fireEvent.keyDown(plug, { key: 'Enter' });

    act(() => made.scheduler.advance(STALL_HINT_MS));
    expect(made.hints).toEqual([]);
  });

  it.each([
    ['sound on', true],
    ['muted', false],
    ['no clip', false],
  ])('resumes stall hints on the first two sorting cards in In and out after warmup (%s)', async (_label, delayed) => {
    const scheduler = createManualScheduler({ wall: Date.UTC(2026, 10, 14) });
    let finishClip: (() => void) | null = null;
    let speaking = false;
    const listeners = new Set<() => void>();
    const hints: (string | null)[] = [];
    const kit = createKit<never>({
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
        activityId: 'in-and-out',
        audio: {
          speak: () => {
            if (!delayed) return Promise.resolve();
            speaking = true;
            for (const listener of listeners) listener();
            return new Promise<void>((resolve) => {
              finishClip = () => {
                speaking = false;
                for (const listener of listeners) listener();
                resolve();
              };
            });
          },
          speakSequence: () => Promise.resolve(),
          speakLabel: () => Promise.resolve(),
          cancelSpeech: () => undefined,
          play: () => undefined,
          startContinuous: () => ({ set: () => undefined, stop: () => undefined }),
          get isSpeaking() {
            return speaking;
          },
          onSpeakingChange: (listener) => {
            listeners.add(listener);
            return () => listeners.delete(listener);
          },
        },
        onInstruction: () => undefined,
        onFeedback: () => undefined,
      },
    });
    vi.spyOn(kit, 'hint').mockImplementation((say) => {
      hints.push(say?.id ?? null);
    });

    const level = inOutLevel(1, 1, 'band-6-8');
    const view = render(<InAndOutActivity level={level} band='band-6-8' kit={kit} />);
    const choice = view.container.querySelector<HTMLButtonElement>(`[data-warmup-choice="${level.warmup.answer}"]`);
    if (choice === null) throw new Error('missing warmup answer');
    fireEvent.click(choice);

    await act(async () => {
      scheduler.advance(1_000);
      finishClip?.();
      await Promise.resolve();
      await Promise.resolve();
    });

    // First sorting card gets a stall hint after STALL_HINT_MS.
    const firstCard = level.cards[0];
    if (firstCard === undefined) throw new Error('missing first card');
    expect(view.container.querySelector(`[data-io-card="${firstCard.id}"]`)).not.toBeNull();
    act(() => scheduler.advance(STALL_HINT_MS));
    expect(hints).toHaveLength(1);

    // Place card 0 into its right bin using keyboard carry.
    const cardBtn = view.container.querySelector<HTMLButtonElement>(`[data-io-card="${firstCard.id}"]`);
    const binBtn = view.container.querySelector<HTMLButtonElement>(`[data-io-bin="${firstCard.answer}"]`);
    if (cardBtn === null || binBtn === null) throw new Error('missing card or bin');
    fireEvent.keyDown(cardBtn, { key: 'Enter' });
    if (binBtn.getAttribute('data-carry-over') !== 'true') {
      fireEvent.keyDown(cardBtn, { key: 'ArrowRight' });
    }
    fireEvent.keyDown(cardBtn, { key: 'Enter' });

    // Second sorting card also gets a stall hint after STALL_HINT_MS.
    const secondCard = level.cards[1];
    if (secondCard === undefined) throw new Error('missing second card');
    expect(view.container.querySelector(`[data-io-card="${secondCard.id}"]`)).not.toBeNull();
    act(() => scheduler.advance(STALL_HINT_MS));
    expect(hints).toHaveLength(2);
  });
});
