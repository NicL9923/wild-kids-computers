// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createKit, createTally } from '../../../../activityShell/kit.ts';
import { createManualScheduler } from '../../../../core/activityKit/scheduler.ts';
import { createScope } from '../../../../core/activityKit/scope.ts';
import { asContentBand, asLookBand } from '../../../../core/bands.ts';
import type { SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { ANSWER_PAUSE_MS } from '../../choice/rules.ts';
import { generateLevel } from './level.ts';
import SplitTheRectangleActivity from './SplitTheRectangleActivity.tsx';
import { strings } from './strings.ts';

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe('SplitTheRectangleActivity speech transition', () => {
  afterEach(cleanup);

  it('waits for the partial product equation to finish speaking before switching to wholeInstruction', async () => {
    const scheduler = createManualScheduler({ wall: Date.UTC(2026, 10, 14) });
    const events: string[] = [];
    let pending: ReturnType<typeof deferred> | null = null;
    const kit = createKit<never>({
      lookBand: asLookBand('band-9-12'),
      contentBand: asContentBand('band-9-12'),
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
        activityId: 'split-the-rectangle',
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

    const level = generateLevel(4_242, 5, 'band-9-12');
    if (level.mode !== 'whole' || level.missingCellIndex === null) throw new Error('Expected missing cell at level 5');
    const missing = level.cells[level.missingCellIndex];
    if (missing === undefined) throw new Error('Missing cell');

    render(<SplitTheRectangleActivity level={level} band={asLookBand('band-9-12')} kit={kit} />);
    events.length = 0;

    const partBtn = document.querySelector<HTMLElement>(`[data-part-choice="${String(missing.product)}"]`);
    if (partBtn === null) throw new Error('Missing part choice button');
    fireEvent.click(partBtn);

    expect(document.querySelector('.sr-stage')?.getAttribute('data-phase')).toBe('part');
    expect(events.some((e) => e.startsWith('seq:'))).toBe(true);
    expect(events).not.toContain(`instruction:${strings.wholeInstruction.id}`);

    await act(async () => {
      scheduler.advance(ANSWER_PAUSE_MS + 500);
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(document.querySelector('.sr-stage')?.getAttribute('data-phase')).toBe('part');

    await act(async () => {
      const current = pending;
      pending = null;
      current?.resolve();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(document.querySelector('.sr-stage')?.getAttribute('data-phase')).toBe('total');
    expect(events).toContain(`instruction:${strings.wholeInstruction.id}`);
  });
});
