/**
 * A real activity kit for jsdom tests of the lessons that draw their own screen. Audio and the
 * shell are the kit's I/O edge, so they are recorded instead: what was said, what the replay
 * control would say, what the child's tries got back, and whether the round ended.
 */
import { createKit, createTally } from '../../../../activityShell/kit.ts';
import { createManualScheduler } from '../../../../core/activityKit/scheduler.ts';
import { createScope } from '../../../../core/activityKit/scope.ts';
import { asContentBand, asLookBand, type Band } from '../../../../core/bands.ts';
import type { SpokenHandle } from '../../../../core/strings/defineStrings.ts';

export function screenKit(activityId: string, bands?: { readonly lookBand?: Band; readonly contentBand?: Band }) {
  const scheduler = createManualScheduler({ wall: Date.UTC(2026, 10, 14) });
  const heard = {
    said: [] as string[],
    labels: [] as string[],
    instruction: [] as readonly string[],
    wrong: 0,
    hints: 0,
    rounds: 0,
  };
  const kit = createKit<never>({
    lookBand: asLookBand(bands?.lookBand ?? 'band-6-8'),
    contentBand: asContentBand(bands?.contentBand ?? 'band-6-8'),
    scope: createScope(scheduler),
    tally: createTally(),
    state: null,
    reducedMotion: false,
    pictures: {
      list: () => Promise.reject(new Error('This lesson lists no pictures')),
      read: () => Promise.reject(new Error('This lesson reads no pictures')),
    },
    onRoundComplete: (result) => {
      heard.rounds += 1;
      heard.hints = result.hintsUsed;
    },
    onStepSolved: () => undefined,
    onCheckpoint: () => undefined,
    onHoldCheckpoint: () => () => undefined,
    host: {
      clock: { now: () => 0, monotonic: () => 0 },
      activityId,
      audio: {
        speak: (handle) => {
          heard.said.push(handle.id);
          return Promise.resolve();
        },
        speakSequence: () => Promise.resolve(),
        speakLabel: (label: SpokenHandle | readonly SpokenHandle[]) => {
          const items: readonly SpokenHandle[] = Array.isArray(label) ? label : [label];
          heard.labels.push(...items.map((item) => item.id));
          return Promise.resolve();
        },
        cancelSpeech: () => undefined,
        play: () => undefined,
        startContinuous: () => ({ set: () => undefined, stop: () => undefined }),
      },
      onInstruction: (handles) => {
        heard.instruction = handles.map((handle) => handle.id);
      },
      onFeedback: (kind, options) => {
        if (kind === 'wrong') heard.wrong += 1;
        if (options.say !== undefined) heard.said.push(options.say.id);
      },
    },
  });
  return { kit, heard, scheduler };
}
