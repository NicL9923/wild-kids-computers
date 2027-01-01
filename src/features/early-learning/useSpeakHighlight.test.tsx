// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createKit, createTally } from '../../activityShell/kit.ts';
import { createManualScheduler } from '../../core/activityKit/scheduler.ts';
import { createScope } from '../../core/activityKit/scope.ts';
import { asContentBand, asLookBand } from '../../core/bands.ts';
import type { SpokenHandle } from '../../core/strings/defineStrings.ts';
import CountToTwentyActivity from './activities/count-to-twenty/CountToTwentyActivity.tsx';
import { generateLevel as generateCountLevel } from './activities/count-to-twenty/level.ts';
import HearItBlendItActivity from './activities/hear-it-blend-it/HearItBlendItActivity.tsx';
import { generateLevel as generateBlendLevel } from './activities/hear-it-blend-it/level.ts';
import ReadAndFindOutActivity from './activities/read-and-find-out/ReadAndFindOutActivity.tsx';
import { generateLevel as generateReadOutLevel } from './activities/read-and-find-out/level.ts';
import ReadAndHearActivity from './activities/read-and-hear/ReadAndHearActivity.tsx';
import { generateLevel as generateReadHearLevel } from './activities/read-and-hear/level.ts';

interface PendingSequence {
  readonly handles: readonly SpokenHandle[];
  readonly onStart?: ((index: number) => void) | undefined;
  readonly resolve: () => void;
}

function sequenceKit(activityId: string) {
  const scheduler = createManualScheduler({ wall: Date.UTC(2026, 10, 14) });
  const sequences: PendingSequence[] = [];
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
        speakSequence: (handles, options) =>
          new Promise<void>((resolve) => {
            sequences.push({ handles, onStart: options?.onStart, resolve });
          }),
        speakLabel: () => Promise.resolve(),
        cancelSpeech: () => undefined,
        play: () => undefined,
        startContinuous: () => ({ set: () => undefined, stop: () => undefined }),
      },
      onInstruction: () => undefined,
      onFeedback: () => undefined,
    },
  });
  return { kit, scheduler, sequences };
}

describe('useSpeakHighlight across reading and counting activities', () => {
  afterEach(cleanup);

  it('clears the last stone highlight in CountToTwenty when counting finishes, without clearing a newer run', async () => {
    const { kit, sequences } = sequenceKit('count-to-twenty');
    const level = generateCountLevel(11, 1, 'band-3-5');
    render(<CountToTwentyActivity level={level} band={asLookBand('band-3-5')} kit={kit} />);

    const btn = document.querySelector<HTMLElement>('[data-action="count-along"]');
    if (btn === null) throw new Error('Missing count-along button');
    fireEvent.click(btn);
    expect(sequences).toHaveLength(1);

    const first = sequences[0];
    if (first === undefined) throw new Error('Missing first sequence');
    act(() => {
      first.onStart?.(first.handles.length - 1);
    });
    expect(document.querySelectorAll('[data-lit="true"]')).toHaveLength(1);

    // Start a second run before the first resolves; resolving the superseded first must not clear the second.
    fireEvent.click(btn);
    const second = sequences[1];
    if (second === undefined) throw new Error('Missing second sequence');
    act(() => {
      second.onStart?.(0);
    });
    await act(async () => {
      first.resolve();
      await Promise.resolve();
    });
    expect(document.querySelectorAll('[data-lit="true"]')).toHaveLength(1);

    // Finishing the newest run clears the highlight completely.
    await act(async () => {
      second.resolve();
      await Promise.resolve();
    });
    expect(document.querySelectorAll('[data-lit="true"]')).toHaveLength(0);
  });

  it('clears data-playing in ReadAndHear when the spoken word finishes', async () => {
    const { kit, sequences } = sequenceKit('read-and-hear');
    const level = generateReadHearLevel(12, 1, 'band-6-8');
    render(<ReadAndHearActivity level={level} band={asLookBand('band-6-8')} kit={kit} />);

    const word = level.speakers[0];
    if (word === undefined) throw new Error('Missing speaker word');
    const btn = document.querySelector<HTMLElement>(`[data-hear="${word}"]`);
    if (btn === null) throw new Error('Missing hear button');
    fireEvent.click(btn);

    const seq = sequences[0];
    if (seq === undefined) throw new Error('Missing sequence');
    act(() => {
      seq.onStart?.(0);
    });
    expect(document.querySelectorAll('[data-playing="true"]')).toHaveLength(1);

    await act(async () => {
      seq.resolve();
      await Promise.resolve();
    });
    expect(document.querySelectorAll('[data-playing="true"]')).toHaveLength(0);
  });

  it('clears the last dot highlight in HearItBlendIt when replay finishes', async () => {
    const { kit, sequences } = sequenceKit('hear-it-blend-it');
    const level = generateBlendLevel(13, 1, 'band-3-5');
    if (level.mode !== 'blend') throw new Error('Expected blend mode at difficulty 1');
    render(<HearItBlendItActivity level={level} band={asLookBand('band-3-5')} kit={kit} />);

    const btn = document.querySelector<HTMLElement>('[data-control="hear"]');
    if (btn === null) throw new Error('Missing hear button');
    fireEvent.click(btn);

    const seq = sequences.at(-1);
    if (seq === undefined) throw new Error('Missing sequence');
    act(() => {
      seq.onStart?.(seq.handles.length - 1);
    });
    expect(document.querySelectorAll('.hb-dot[data-lit="true"]')).toHaveLength(1);

    await act(async () => {
      seq.resolve();
      await Promise.resolve();
    });
    expect(document.querySelectorAll('.hb-dot[data-lit="true"]')).toHaveLength(0);
  });

  it('clears the last sentence highlight in ReadAndFindOut when Read aloud finishes', async () => {
    const { kit, sequences } = sequenceKit('read-and-find-out');
    const level = generateReadOutLevel(14, 1, 'band-6-8');
    render(<ReadAndFindOutActivity level={level} band={asLookBand('band-6-8')} kit={kit} />);

    const btn = document.querySelector<HTMLElement>('[data-action="read"]');
    if (btn === null) throw new Error('Missing read button');
    fireEvent.click(btn);

    const seq = sequences.at(-1);
    if (seq === undefined) throw new Error('Missing sequence');
    act(() => {
      seq.onStart?.(seq.handles.length - 1);
    });
    expect(document.querySelectorAll('.rf-story [data-lit="true"]')).toHaveLength(1);

    await act(async () => {
      seq.resolve();
      await Promise.resolve();
    });
    expect(document.querySelectorAll('.rf-story [data-lit="true"]')).toHaveLength(0);
  });
});
