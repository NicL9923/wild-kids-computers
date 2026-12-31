import { describe, expect, it, vi } from 'vitest';
import { createKit, createTally } from '../../../../activityShell/kit.ts';
import { createManualScheduler } from '../../../../core/activityKit/scheduler.ts';
import { createScope } from '../../../../core/activityKit/scope.ts';
import { asContentBand, asLookBand } from '../../../../core/bands.ts';
import { defineStrings } from '../../../../core/strings/defineStrings.ts';
import { afterSpeech } from './afterSpeech.ts';

const testStrings = defineStrings('after-speech-test', {
  line: { text: 'Test line.' },
});

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function makeKit(options: { speak: () => Promise<void>; speechSettled?: () => Promise<void> }) {
  const scheduler = createManualScheduler({ wall: Date.UTC(2026, 10, 14) });
  const scope = createScope(scheduler);
  const kit = createKit<never>({
    lookBand: asLookBand('band-6-8'),
    contentBand: asContentBand('band-6-8'),
    scope,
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
      activityId: 'after-speech-test',
      audio: {
        speak: options.speak,
        speakSequence: options.speak,
        speakLabel: () => Promise.resolve(),
        cancelSpeech: () => undefined,
        play: () => undefined,
        startContinuous: () => ({ set: () => undefined, stop: () => undefined }),
        ...(options.speechSettled === undefined ? {} : { speechSettled: options.speechSettled }),
      },
      onInstruction: () => undefined,
      onFeedback: () => undefined,
    },
  });
  return { kit, scope, scheduler };
}

async function flush() {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

describe('afterSpeech', () => {
  it('waits past pauseMs while speech is still playing, then advances once speech ends', async () => {
    const clip = deferred();
    const { kit, scheduler } = makeKit({ speak: () => clip.promise });
    const onDone = vi.fn<() => void>();

    afterSpeech(kit, testStrings.line, 2000, onDone);
    scheduler.advance(4000);
    await flush();
    expect(onDone).not.toHaveBeenCalled();

    clip.resolve();
    await flush();
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('waits the readable pauseMs when muted or when no clip exists', async () => {
    const { kit, scheduler } = makeKit({ speak: () => Promise.resolve() });
    const onDone = vi.fn<() => void>();

    afterSpeech(kit, testStrings.line, 2000, onDone);
    await flush();
    expect(onDone).not.toHaveBeenCalled();

    scheduler.advance(1999);
    await flush();
    expect(onDone).not.toHaveBeenCalled();

    scheduler.advance(1);
    await flush();
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('waits for a replay started while the first clip was playing', async () => {
    const first = deferred();
    const replay = deferred();
    const { kit, scheduler } = makeKit({
      speak: () => first.promise,
      speechSettled: () => replay.promise,
    });
    const onDone = vi.fn<() => void>();

    afterSpeech(kit, testStrings.line, 2000, onDone);
    scheduler.advance(2000);
    await flush();
    expect(onDone).not.toHaveBeenCalled();

    // Replay cancels the first utterance while the new speech keeps speechSettled pending.
    first.resolve();
    await flush();
    expect(onDone).not.toHaveBeenCalled();

    replay.resolve();
    await flush();
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('waits for a replay started during the pause after the first clip ended', async () => {
    let settled = deferred();
    settled.resolve();
    const { kit, scheduler } = makeKit({
      speak: () => Promise.resolve(),
      speechSettled: () => settled.promise,
    });
    const onDone = vi.fn<() => void>();

    afterSpeech(kit, testStrings.line, 2000, onDone);
    await flush();
    expect(onDone).not.toHaveBeenCalled();

    // Replay starts while waiting for the readable pause to end.
    settled = deferred();
    scheduler.advance(2000);
    await flush();
    expect(onDone).not.toHaveBeenCalled();

    settled.resolve();
    await flush();
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('cancels without calling onDone when the round scope is disposed', async () => {
    const clip = deferred();
    const { kit, scope, scheduler } = makeKit({ speak: () => clip.promise });
    const onDone = vi.fn<() => void>();

    afterSpeech(kit, testStrings.line, 2000, onDone);
    scope.dispose();
    scheduler.advance(5000);
    clip.resolve();
    await flush();
    expect(onDone).not.toHaveBeenCalled();
  });
});
