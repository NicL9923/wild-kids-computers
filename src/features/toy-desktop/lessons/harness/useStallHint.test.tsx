// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createKit, createTally } from '../../../../activityShell/kit.ts';
import { createAudioEngine, type AudioLogEntry } from '../../../../audio/audioEngine.ts';
import { CONTINUOUS } from '../../../../audio/sfx/continuous.ts';
import { ONE_SHOTS } from '../../../../audio/sfx/oneShots.ts';
import { FakeAudioContext } from '../../../../audio/testing/fakeAudioContext.ts';
import { createManualScheduler } from '../../../../core/activityKit/scheduler.ts';
import { createScope } from '../../../../core/activityKit/scope.ts';
import { asContentBand, asLookBand } from '../../../../core/bands.ts';
import { feedback } from '../../../../core/strings/shared/index.ts';
import { voiceClipName } from '../../../../core/strings/voice.ts';
import { offerScreenKeys, resetInputKind } from '../../../computer-skills/shared/inputKind.ts';
import { generateLevel as inOutLevel } from '../in-and-out/level.ts';
import InAndOutActivity from '../in-and-out/InAndOutActivity.tsx';
import { strings as inOutStrings } from '../in-and-out/strings.ts';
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

async function settleAudio(): Promise<void> {
  for (let i = 0; i < 20; i += 1) await Promise.resolve();
}

function realAudioKit(mode: 'sound' | 'muted' | 'no-clip') {
  const scheduler = createManualScheduler({ wall: Date.UTC(2026, 10, 14) });
  const context = new FakeAudioContext();
  let clock = 1000;
  const engine = createAudioEngine({
    environment: {
      createContext: () => context.asAudioContext(),
      clipUrl: (clip) => (mode === 'no-clip' ? undefined : `app://bundle/assets/${clip}`),
      fetchClip: (url) => Promise.resolve(new TextEncoder().encode(url).buffer),
      now: () => (clock += 10),
    },
    sfx: { oneShots: ONE_SHOTS, continuous: CONTINUOUS },
    testLog: true,
    volume: { voice: 1, effects: 0.6, muted: mode === 'muted' },
  });
  const tally = createTally();
  const kit = createKit<never>({
    lookBand: asLookBand('band-6-8'),
    contentBand: asContentBand('band-6-8'),
    scope: createScope(scheduler),
    tally,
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
      audio: engine,
      onInstruction: (handles, speak) => {
        if (speak) void engine.speakSequence(handles);
      },
      onFeedback: (_kind, options) => {
        if (options.say !== undefined) void engine.speak(options.say);
      },
    },
  });
  const finishPlaying = async () => {
    await settleAudio();
    for (const source of context.sources) {
      if (source.started && !source.stopped) source.end();
    }
    await settleAudio();
  };
  const voiceLog = (): readonly AudioLogEntry[] => (engine.testLog ?? []).filter((entry) => entry.kind === 'voice');
  return { kit, scheduler, engine, context, tally, finishPlaying, voiceLog };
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
    const view = render(<InAndOutActivity level={level} band={asLookBand('band-6-8')} kit={made.kit} />);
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
    const view = render(<WakeChargeSleepActivity level={level} band={asLookBand('band-6-8')} kit={made.kit} />);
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

  it.each(['sound', 'muted', 'no-clip'] as const)(
    'resumes stall hints with real audio on the first two sorting cards in In and out (%s)',
    async (mode) => {
      const made = realAudioKit(mode);
      const level = inOutLevel(1, 1, 'band-6-8');
      const view = render(<InAndOutActivity level={level} band={asLookBand('band-6-8')} kit={made.kit} />);
      const choice = view.container.querySelector<HTMLButtonElement>(`[data-warmup-choice="${level.warmup.answer}"]`);
      if (choice === null) throw new Error('missing warmup answer');
      fireEvent.click(choice);

      await act(async () => {
        await made.finishPlaying();
        made.scheduler.advance(1_000);
      });
      await act(async () => {
        await made.finishPlaying();
      });

      const firstCard = level.cards[0];
      if (firstCard === undefined) throw new Error('missing first card');
      const card0 = () => view.container.querySelector<HTMLButtonElement>(`[data-io-card="${firstCard.id}"]`);
      const bin0 = () => view.container.querySelector<HTMLButtonElement>(`[data-io-bin="${firstCard.answer}"]`);
      expect(card0()).not.toBeNull();
      expect(card0()?.getAttribute('data-highlight')).toBe('false');

      const logBefore0 = made.voiceLog().length;
      const sourcesBefore0 = made.context.sources.length;
      await act(async () => {
        made.scheduler.advance(STALL_HINT_MS);
        await settleAudio();
      });
      const hintEntries0 = made.voiceLog().slice(logBefore0);
      const hintEntry0 = hintEntries0.find((entry) => entry.name === feedback.hereItIs.id);
      expect(hintEntry0?.found).toBe(mode !== 'no-clip');
      const started0 = made.context.sources.slice(sourcesBefore0).map((source) => source.bufferLabel);
      const expectedSources0 =
        mode === 'sound' ? [`app://bundle/assets/${voiceClipName(feedback.hereItIs.speech)}`] : [];
      expect(started0).toEqual(expectedSources0);
      expect(card0()?.getAttribute('data-highlight')).toBe('true');

      // Pick up card 0 to verify the correct bin highlights, then drop it.
      const card0El = card0();
      const bin0El = bin0();
      if (card0El === null || bin0El === null) throw new Error('missing card or bin 0');
      fireEvent.keyDown(card0El, { key: 'Enter' });
      expect(bin0()?.getAttribute('data-highlight')).toBe('true');
      if (bin0()?.getAttribute('data-carry-over') !== 'true') {
        fireEvent.keyDown(card0El, { key: 'ArrowRight' });
      }
      fireEvent.keyDown(card0El, { key: 'Enter' });
      await act(async () => {
        await made.finishPlaying();
      });

      const secondCard = level.cards[1];
      if (secondCard === undefined) throw new Error('missing second card');
      const card1 = () => view.container.querySelector<HTMLButtonElement>(`[data-io-card="${secondCard.id}"]`);
      const bin1 = () => view.container.querySelector<HTMLButtonElement>(`[data-io-bin="${secondCard.answer}"]`);
      expect(card1()).not.toBeNull();
      expect(card1()?.getAttribute('data-highlight')).toBe('false');

      const logBefore1 = made.voiceLog().length;
      const sourcesBefore1 = made.context.sources.length;
      await act(async () => {
        made.scheduler.advance(STALL_HINT_MS);
        await settleAudio();
      });
      const hintEntries1 = made.voiceLog().slice(logBefore1);
      const hintEntry1 = hintEntries1.find((entry) => entry.name === feedback.hereItIs.id);
      expect(hintEntry1?.found).toBe(mode !== 'no-clip');
      const started1 = made.context.sources.slice(sourcesBefore1).map((source) => source.bufferLabel);
      const expectedSources1 =
        mode === 'sound' ? [`app://bundle/assets/${voiceClipName(feedback.hereItIs.speech)}`] : [];
      expect(started1).toEqual(expectedSources1);
      expect(card1()?.getAttribute('data-highlight')).toBe('true');
      const card1El = card1();
      if (card1El === null || bin1() === null) throw new Error('missing card or bin 1');
      fireEvent.keyDown(card1El, { key: 'Enter' });
      expect(bin1()?.getAttribute('data-highlight')).toBe('true');
      expect(made.tally.hintsUsed).toBe(2);
    },
  );

  it('keeps the highlight and counts the hint without talking over the second wrong explanation (F25 finding 5)', async () => {
    const made = realAudioKit('sound');
    const level = inOutLevel(1, 1, 'band-6-8');
    const view = render(<InAndOutActivity level={level} band={asLookBand('band-6-8')} kit={made.kit} />);
    const choice = view.container.querySelector<HTMLButtonElement>(`[data-warmup-choice="${level.warmup.answer}"]`);
    if (choice === null) throw new Error('missing warmup answer');
    fireEvent.click(choice);

    await act(async () => {
      await made.finishPlaying();
      made.scheduler.advance(1_000);
      await made.finishPlaying();
    });

    const speaker = level.cards[0];
    if (speaker?.id !== 'speaker') throw new Error(`expected speaker card first, got ${String(speaker?.id)}`);
    const placeWrong = () => {
      const cardEl = view.container.querySelector<HTMLButtonElement>('[data-io-card="speaker"]');
      const binEl = view.container.querySelector<HTMLButtonElement>('[data-io-bin="in"]');
      if (cardEl === null || binEl === null) throw new Error('missing speaker card or in bin');
      fireEvent.keyDown(cardEl, { key: 'Enter' });
      if (binEl.getAttribute('data-carry-over') !== 'true') {
        fireEvent.keyDown(cardEl, { key: 'ArrowRight' });
      }
      fireEvent.keyDown(cardEl, { key: 'Enter' });
    };

    placeWrong();
    await act(async () => {
      await made.finishPlaying();
    });

    const sourcesBefore = made.context.sources.length;
    placeWrong();
    await act(async () => {
      await settleAudio();
    });

    const playing = made.context.sources
      .slice(sourcesBefore)
      .filter((source) => source.started && !source.stopped)
      .map((source) => source.bufferLabel);
    expect(playing).toEqual([`app://bundle/assets/${voiceClipName(inOutStrings.whySpeaker.speech)}`]);
    expect(view.container.querySelector('[data-io-card="speaker"]')?.getAttribute('data-highlight')).toBe('true');
    expect(made.tally.hintsUsed).toBe(1);
    expect(made.tally.mistakes).toBe(2);
  });
});
