import { createQuitWorkRegistry, type QuitWorkRegistry } from '../../app/kiosk/quitWork.ts';
import { createManualScheduler, type ManualScheduler } from '../../core/activityKit/scheduler.ts';
import { createScope, type OwnedScope } from '../../core/activityKit/scope.ts';
import { asContentBand, asLookBand, type Band } from '../../core/bands.ts';
import type { StringHandle } from '../../core/strings/defineStrings.ts';
import { createHeldSave } from '../heldSave.ts';
import type { ActivityKit, KitState, RoundOutcomeInput } from '../kit.ts';

/** What an activity asked the kit to do, in order. The kit is the activity's edge to the shell. */
type KitCall =
  | { readonly call: 'say'; readonly ids: readonly string[] }
  | { readonly call: 'label'; readonly ids: readonly string[] }
  | {
      readonly call: 'instruction';
      readonly ids: readonly string[];
      readonly speak?: boolean;
      readonly shown?: readonly string[];
    }
  | { readonly call: 'play'; readonly name: string }
  | { readonly call: 'correct' | 'wrong'; readonly say: string | null }
  | { readonly call: 'hint'; readonly say: string | null }
  | { readonly call: 'round-complete'; readonly outcome: RoundOutcomeInput | null }
  | { readonly call: 'checkpoint' }
  | { readonly call: 'practice' };

export interface FakeKit<S> {
  readonly kit: ActivityKit<S>;
  readonly calls: KitCall[];
  /** The kit's time. Advance it to run the activity's timers. */
  readonly scheduler: ManualScheduler;
  /** The kit's scope. Disposing it is what leaving the activity does. */
  readonly scope: OwnedScope;
  /** How many session holds are on now, such as while something is carried or a robot runs. */
  readonly holds: () => number;
  /** What quitting and app hide finish, such as a state save that is waiting. */
  readonly work: QuitWorkRegistry;
}

/** The saved state a test gives the kit, which adds `saveSoon` as the shell does. */
export type FakeKitState<S> = Omit<KitState<S>, 'saveSoon'>;

const unexpected = (name: string) => () => {
  throw new Error(`This test did not expect kit.${name}`);
};

const ids = (handles: StringHandle | readonly StringHandle[]) =>
  (Array.isArray(handles) ? handles : [handles]).map((handle: StringHandle) => handle.id);

/**
 * A kit for component tests: it records every call, runs on a manual clock, and throws on what
 * the test did not set up, such as saved state or the gallery, so a surprise fails loudly.
 */
export function createFakeKit<S = never>(
  options: { state?: FakeKitState<S>; lookBand?: Band; contentBand?: Band } = {},
): FakeKit<S> {
  const calls: KitCall[] = [];
  const scheduler = createManualScheduler({ wall: 0 });
  const scope = createScope(scheduler);
  const { state } = options;
  const lookBand = asLookBand(options.lookBand ?? 'band-3-5');
  const contentBand = asContentBand(options.contentBand ?? options.lookBand ?? 'band-3-5');
  let holds = 0;
  const work = createQuitWorkRegistry();
  const saver = state === undefined ? null : createHeldSave<S>(state.update, scheduler, work);
  if (saver !== null) scope.own(saver.hold());
  const kit: ActivityKit<S> = {
    lookBand,
    contentBand,
    scope,
    clock: scheduler,
    reducedMotion: false,
    speak: (handle) => {
      calls.push({ call: 'say', ids: [handle.id] });
      return Promise.resolve();
    },
    // Every turn comes at once, so a test sees the end of what the sequence points at.
    speakSequence: (handles, onStart) => {
      calls.push({ call: 'say', ids: ids(handles) });
      for (const index of handles.keys()) onStart?.(index);
      return Promise.resolve();
    },
    speakLabel: (label) => {
      calls.push({ call: 'label', ids: ids(label) });
      return Promise.resolve();
    },
    setInstruction: (instruction, opts) =>
      calls.push({
        call: 'instruction',
        ids: ids(instruction),
        ...(opts?.speak === undefined ? {} : { speak: opts.speak }),
        ...(opts?.shown === undefined ? {} : { shown: ids(opts.shown) }),
      }),
    play: (name) => calls.push({ call: 'play', name }),
    startSound: unexpected('startSound'),
    feedback: {
      correct: (feedback) => calls.push({ call: 'correct', say: feedback?.say?.id ?? null }),
      wrong: (feedback) => calls.push({ call: 'wrong', say: feedback?.say?.id ?? null }),
    },
    hint: (say) => calls.push({ call: 'hint', say: say?.id ?? null }),
    roundComplete: (outcome) => calls.push({ call: 'round-complete', outcome: outcome ?? null }),
    stepSolved: unexpected('stepSolved'),
    checkpoint: () => calls.push({ call: 'checkpoint' }),
    recordPractice: () => calls.push({ call: 'practice' }),
    onStill: () => () => undefined,
    holdCheckpoint: () => {
      holds += 1;
      let held = true;
      return () => {
        if (held) holds -= 1;
        held = false;
      };
    },
    get state(): KitState<S> {
      if (state === undefined || saver === null) throw new Error('This test gave the kit no saved state');
      return {
        get value() {
          return state.value;
        },
        loaded: state.loaded,
        update: state.update,
        saveSoon: saver.saveSoon,
      };
    },
    pictures: { list: unexpected('pictures.list'), read: unexpected('pictures.read') },
  };
  return { kit, calls, scheduler, scope, holds: () => holds, work };
}
