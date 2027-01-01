// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createKit, createTally } from '../../../../activityShell/kit.ts';
import { createManualScheduler } from '../../../../core/activityKit/scheduler.ts';
import { createScope } from '../../../../core/activityKit/scope.ts';
import { asContentBand, asLookBand } from '../../../../core/bands.ts';
import type { SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import HomeRowBridgeActivity, { REST_READY_PAUSE_MS } from './HomeRowBridgeActivity.tsx';
import { generateLevel } from './level.ts';
import { strings } from './strings.ts';

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe('HomeRowBridgeActivity speech transitions', () => {
  afterEach(cleanup);

  it('lets restReady finish past REST_READY_PAUSE_MS before switching to typing phase', async () => {
    const scheduler = createManualScheduler({ wall: Date.UTC(2026, 10, 14) });
    const events: string[] = [];
    let pending: ReturnType<typeof deferred> | null = null;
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
        activityId: 'home-row-bridge',
        audio: {
          speak: (handle: SpokenHandle) => {
            events.push(`speak:${handle.id}`);
            pending = deferred();
            return pending.promise;
          },
          speakSequence: (handles: readonly SpokenHandle[]) => {
            events.push(`seq:${handles.map((h) => h.id).join(',')}`);
            pending = deferred();
            return pending.promise;
          },
          speakLabel: () => Promise.resolve(),
          cancelSpeech: () => undefined,
          play: () => undefined,
          startContinuous: () => ({ set: () => undefined, stop: () => undefined }),
          speechSettled: () => pending?.promise ?? Promise.resolve(),
        },
        onInstruction: (handles, speak) => {
          if (speak) events.push(`instruction:${handles.map((h) => h.id).join(',')}`);
        },
        onFeedback: () => undefined,
      },
    });

    const level = generateLevel(10, 1, 'band-6-8');
    expect(level.restFirst).toBe(true);
    render(<HomeRowBridgeActivity level={level} band={asLookBand('band-6-8')} kit={kit} />);

    events.length = 0;
    fireEvent.keyDown(window, { key: 'f', code: 'KeyF' });
    fireEvent.keyDown(window, { key: 'j', code: 'KeyJ' });

    expect(events).toEqual([`speak:${strings.restReady.id}`]);
    expect(document.querySelector('.hrb-stage')?.getAttribute('data-phase')).toBe('rest');

    // Past the 700ms pause, phase still waits for restReady to finish speaking.
    await act(async () => {
      scheduler.advance(REST_READY_PAUSE_MS + 1000);
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(document.querySelector('.hrb-stage')?.getAttribute('data-phase')).toBe('rest');

    await act(async () => {
      const current = pending;
      pending = null;
      current?.resolve();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(document.querySelector('.hrb-stage')?.getAttribute('data-phase')).toBe('type');
  });
});
