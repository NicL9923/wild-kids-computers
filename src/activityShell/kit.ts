import type { ProfilePictures } from '../app/session/sessionStore.ts';
import type { AudioEngine, ContinuousSound } from '../audio/audioEngine.ts';
import type { ContinuousSfxName, SfxName } from '../audio/sfx/sfxNames.ts';
import type { ContentBand, LookBand } from '../core/bands.ts';
import type { KitClock } from '../core/activityKit/scheduler.ts';
import type { Scope } from '../core/activityKit/scope.ts';
import type { SpokenHandle, StringHandle } from '../core/strings/defineStrings.ts';
import { STILL_HINT_MS } from './timing.ts';

/**
 * The kit handle an activity component receives. Everything an activity does to the world goes
 * through it: time, sound, speech, feedback, saved state, and the end of a round. The shell owns
 * the replay, exit, and mute controls, so an activity cannot leave them out.
 */

/**
 * A spot on screen for feedback: an element (its center), or a point in window coordinates.
 * @public
 */
export type FeedbackSpot = { getBoundingClientRect(): DOMRectReadOnly } | { readonly x: number; readonly y: number };

export interface FeedbackOptions {
  /** Where to show the mark. Leave out to show it in the middle of the activity. */
  readonly at?: FeedbackSpot | undefined;
  /** A short line to say, such as `feedback.tryAnother`. Leave out to say nothing. */
  readonly say?: SpokenHandle | undefined;
  /** Show the mark without the sound, such as for a click on empty ground. */
  readonly silent?: boolean | undefined;
}

/** @public */
export interface KitFeedback {
  /** A gentle confirmation: a soft chime and a check mark. */
  readonly correct: (options?: FeedbackOptions) => void;
  /**
   * A neutral nudge: a low soft sound and a ring, never red, never a frown. Counts one mistake
   * for the difficulty model. A wrong action never ends the round.
   */
  readonly wrong: (options?: FeedbackOptions) => void;
}

/** @public */
export interface InstructionOptions {
  /** Speak the new instruction now. Defaults to true. */
  readonly speak?: boolean;
  /**
   * What the instruction line shows in the bands that show text. Defaults to the spoken strings.
   * Show less when the text would give the answer away, such as the letter whose sound the
   * child is asked to find.
   */
  readonly shown?: StringHandle | readonly StringHandle[];
}

/** @public */
export interface RoundOutcomeInput {
  readonly mistakes?: number;
  readonly hintsUsed?: number;
  /** How many answers the round offered, for a pick-one round. */
  readonly choices?: number;
}

export interface KitState<S> {
  /** The saved state, or the defaults until it loads. */
  readonly value: S;
  readonly loaded: boolean;
  /** Changes the state. The session saves it. */
  readonly update: (change: (current: S) => S) => void;
  /**
   * Saves what `read` returns once the child pauses, so typing is one save. A later call
   * replaces the one waiting, and `read` runs at save time, so the newest state is saved. The
   * shell also saves it when the child leaves and when the app quits or is hidden, so use this
   * and never a timer of your own. `saved` runs only after a save the pause made.
   */
  readonly saveSoon: (read: () => S, saved?: () => void) => void;
}

export interface ActivityKit<S = never> {
  /** The child's own band: targets, text, speech, hints, and scale. */
  readonly lookBand: LookBand;
  /** The band that picked this round's level content. */
  readonly contentBand: ContentBand;
  /** Owns timers, frames, listeners, and sounds. Leaving the round or the activity cancels them. */
  readonly scope: Scope;
  readonly clock: KitClock;
  /** True when movement should stop. CSS already follows --wk-motion-scale. */
  readonly reducedMotion: boolean;
  /** Speaks one string. A new speak stops the one playing. Leaving stops it. */
  readonly speak: (handle: SpokenHandle) => Promise<void>;
  /**
   * Speaks strings one after another, such as a sentence and a number. `onStart` is told each
   * string's index as its turn comes.
   */
  readonly speakSequence: (handles: readonly SpokenHandle[], onStart?: (index: number) => void) => Promise<void>;
  /**
   * Names what the pointer is over or the keyboard has focused. It stays quiet while an
   * instruction or feedback plays. A click that chooses must say the name itself with
   * `speakSequence` or feedback, since a finger has no hover.
   */
  readonly speakLabel: (label: SpokenHandle | readonly SpokenHandle[]) => Promise<void>;
  /**
   * Changes what the replay control says for the rest of the round, and speaks it unless
   * `speak: false`. The round starts with the definition's first spoken string.
   */
  readonly setInstruction: (instruction: SpokenHandle | readonly SpokenHandle[], options?: InstructionOptions) => void;
  /**
   * Resolves spoken handles through the audio engine's clip check and English fallback so visible
   * text matches what is spoken and captioned.
   */
  readonly resolveLine?: AudioEngine['resolveLine'];
  /** Plays a short sound effect. */
  readonly play: (name: SfxName) => void;
  /** Starts a sound the child's action drives, such as a brush. The scope stops it on leave. */
  readonly startSound: (name: ContinuousSfxName) => ContinuousSound;
  readonly feedback: KitFeedback;
  /** Counts one hint for the difficulty model, and says `say` when given. */
  readonly hint: (say?: SpokenHandle) => void;
  /**
   * Ends the round. With no argument the kit uses the mistakes it counted from `feedback.wrong`
   * and the hints from `hint`. A second call in the same round does nothing.
   */
  readonly roundComplete: (outcome?: RoundOutcomeInput) => void;
  /**
   * For a `sequence` activity: the child solved this step, so the next step opens now, even if
   * the child stays here and then leaves. It does not end the step; `roundComplete` does. Throws
   * for any other kind of activity.
   */
  readonly stepSolved: () => void;
  /**
   * A calm moment with nothing moving, half typed, or open, where the shell may end the session
   * when the parent's session length is used up. Free play uses this alongside its idle check;
   * rounds activities with open-ended modes (such as Make one for someone) call it after calm
   * actions like saving or solving a custom puzzle. While a hold is on, the check waits until the
   * last hold lets go. Throws for sequence activities, which check between steps.
   */
  readonly checkpoint: () => void;
  /**
   * Keeps the session check off while something the child started is still going, such as a
   * robot run or a carried item, and returns the release. Leaving the round releases it too.
   * Outside free play it does nothing, since the session ends only between rounds there.
   */
  readonly holdCheckpoint: () => () => void;
  /**
   * Marks the day practiced without recording a round, level, or furthest step, so free play and
   * unfinished lessons still appear in the parent corner.
   */
  readonly recordPractice: () => void;
  /**
   * Runs `callback` once after `STILL_HINT_MS` (20 seconds) of stillness in this round, respecting
   * the pinned test clock. Input and speech in progress restart the wait; leaving, resting, or
   * calling the returned cancel function stops it for good. Does not call `kit.hint()` itself.
   */
  readonly onStill: (callback: () => void) => () => void;
  /** The activity's saved state. Throws when the definition declares no `state`. */
  readonly state: KitState<S>;
  /** The profile's gallery pictures, for activities that use them, such as a jigsaw. */
  readonly pictures: Pick<ProfilePictures, 'list' | 'read'>;
}

/** The props of every activity component: `export default function XActivity(props: ActivityProps<Level>)`. */
export interface ActivityProps<L, S = never> {
  readonly level: L;
  /** The child's own band: targets, text, speech, hints, and scale. */
  readonly band: LookBand;
  /** The band that picked this round's level content. */
  readonly contentBand?: ContentBand;
  readonly kit: ActivityKit<S>;
  /** The zero-based round index for a `rounds` activity. */
  readonly round?: number | undefined;
}

/** What the shell does with the kit's calls. The activity runner builds one per visit. */
export interface KitHost {
  readonly audio: Pick<
    AudioEngine,
    'speak' | 'speakSequence' | 'speakLabel' | 'cancelSpeech' | 'play' | 'startContinuous'
  > & {
    readonly isSpeaking?: boolean;
    readonly onSpeakingChange?: (listener: () => void) => () => void;
    readonly speechSettled?: () => Promise<void>;
    readonly resolveLine?: AudioEngine['resolveLine'];
  };
  readonly clock: KitClock;
  readonly activityId: string;
  /** The instruction changed. `speak` says whether to say it now; `shown` is the text to show. */
  onInstruction(handles: readonly SpokenHandle[], speak: boolean, shown: readonly StringHandle[]): void;
  onFeedback(kind: 'correct' | 'wrong', options: FeedbackOptions): void;
}

/** Called once when a round ends, with the outcome the difficulty model reads. */
/** What a finished round tells the shell. */
export interface RoundResult {
  readonly mistakes: number;
  readonly hintsUsed: number;
  readonly choices?: number;
}

export type RoundCompleteHandler = (outcome: RoundResult) => void;

/**
 * What one round has counted so far. It outlives a kit rebuilt within the round, such as when
 * the saved state changes, so the counts are never lost.
 */
export interface RoundTally {
  mistakes: number;
  hintsUsed: number;
  complete: boolean;
}

export function createTally(): RoundTally {
  return { mistakes: 0, hintsUsed: 0, complete: false };
}

/**
 * Coordinates the transition into the resting or closing pause for one round or free-play visit.
 * Speech already started before rest begins is left alone to finish naturally.
 */
export interface RestGate {
  readonly isResting: () => boolean;
  /** Marks the round or visit resting once and notifies subscribers synchronously. */
  readonly beginRest: () => void;
  readonly onRest: (listener: () => void) => () => void;
}

export function createRestGate(): RestGate {
  let resting = false;
  const listeners = new Set<() => void>();
  return {
    isResting: () => resting,
    beginRest() {
      if (resting) return;
      resting = true;
      for (const listener of listeners) listener();
      listeners.clear();
    },
    onRest(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

interface KitRestControl {
  readonly isResting: () => boolean;
  readonly onRest: (listener: () => void) => () => void;
}

interface KitSpeechControl {
  readonly isSpeaking: () => boolean;
  readonly onSpeakingChange: (listener: () => void) => () => void;
  readonly speechSettled: () => Promise<void>;
}

const restControls = new WeakMap<object, KitRestControl>();
const speechControls = new WeakMap<object, KitSpeechControl>();

/** True once the round has ended or free play has entered its closing pause. */
export function isKitResting(kit: object): boolean {
  return restControls.get(kit)?.isResting() ?? false;
}

/**
 * Calls `listener` once if the kit enters its resting or closing pause. Returns an unsubscribe
 * function. Listeners added after rest already began are not called automatically; check
 * `isKitResting(kit)` first when registering lazily.
 */
export function onKitRest(kit: object, listener: () => void): () => void {
  return restControls.get(kit)?.onRest(listener) ?? (() => undefined);
}

/** True while the kit's non-label speech is loading or playing. */
export function isKitSpeaking(kit: object): boolean {
  return speechControls.get(kit)?.isSpeaking() ?? false;
}

/** Calls `listener` whenever the kit's non-label speech starts or stops. */
export function onKitSpeakingChange(kit: object, listener: () => void): () => void {
  return speechControls.get(kit)?.onSpeakingChange(listener) ?? (() => undefined);
}

/** Resolves once the kit's current non-label speech (and any speech started meanwhile) finishes. */
export function speechSettled(kit: object): Promise<void> {
  return speechControls.get(kit)?.speechSettled() ?? Promise.resolve();
}

export interface KitParts<S> {
  readonly lookBand: LookBand;
  readonly contentBand: ContentBand;
  /** The round's scope: when it is disposed, every kit call becomes a no-op. */
  readonly scope: Scope;
  readonly host: KitHost;
  readonly tally: RoundTally;
  /** Optional resting gate shared with the shell, e.g. free play entering its closing pause. */
  readonly rest?: RestGate;
  readonly onRoundComplete: RoundCompleteHandler;
  /** Saves that the step after this one is open. Throws outside a sequence. */
  readonly onStepSolved: () => void;
  /** A calm moment in free play. Throws outside free play. */
  readonly onCheckpoint: () => void;
  /** Holds the free-play session check off, and returns the release. */
  readonly onHoldCheckpoint: () => () => void;
  /** Marks the day practiced without recording a round, level, or furthest step. */
  readonly onRecordPractice?: () => void;
  /** The saved state now, or null when the definition declares none. */
  readonly state: KitState<S> | null;
  readonly reducedMotion: boolean;
  readonly pictures: Pick<ProfilePictures, 'list' | 'read'>;
}

const NOTHING = (): void => undefined;
const SILENT_CONTINUOUS: ContinuousSound = Object.freeze({ set: NOTHING, stop: NOTHING });
const STILL_INPUT_EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel'] as const;

function count(value: number | undefined, fallback: number, name: string): number {
  if (value === undefined) return fallback;
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`roundComplete needs ${name} as a whole number from 0, not ${String(value)}.`);
  }
  return value;
}

/**
 * Builds the kit for one round. The shell rebuilds it when the state, motion, or pictures change,
 * with the same tally, and cancels the round's speech when the round ends.
 */
export function createKit<S>(parts: KitParts<S>): ActivityKit<S> {
  const { scope, host, tally, onRoundComplete } = parts;
  // Each round gets its own rest gate so finishing one round never permanently rests a shared
  // visit-level closing gate, while a visit-level closing gate still rests this round at once.
  const localRest = createRestGate();
  const isResting = (): boolean => tally.complete || localRest.isResting() || (parts.rest?.isResting() ?? false);
  const onRest = (listener: () => void): (() => void) => {
    let fired = false;
    let stopLocal = NOTHING;
    let stopOuter = NOTHING;
    const once = (): void => {
      if (fired) return;
      fired = true;
      stopLocal();
      stopOuter();
      listener();
    };
    stopLocal = localRest.onRest(once);
    stopOuter = parts.rest?.onRest(once) ?? NOTHING;
    return () => {
      fired = true;
      stopLocal();
      stopOuter();
    };
  };
  const isInactive = (): boolean => scope.disposed || isResting();
  const speakSequence = (handles: readonly SpokenHandle[], onStart?: (index: number) => void): Promise<void> =>
    isInactive() ? Promise.resolve() : host.audio.speakSequence(handles, { onStart });

  const kit: ActivityKit<S> = {
    lookBand: parts.lookBand,
    contentBand: parts.contentBand,
    scope,
    clock: host.clock,
    get reducedMotion(): boolean {
      return parts.reducedMotion;
    },
    speak: (handle) => (isInactive() ? Promise.resolve() : host.audio.speak(handle)),
    speakSequence,
    speakLabel: (label) => (isInactive() ? Promise.resolve() : host.audio.speakLabel(label)),
    ...(host.audio.resolveLine === undefined ? {} : { resolveLine: host.audio.resolveLine }),
    setInstruction(instruction, options) {
      if (isInactive()) return;
      const handles: readonly SpokenHandle[] = Array.isArray(instruction) ? instruction : [instruction];
      if (handles.length === 0) throw new Error('setInstruction needs at least one string.');
      const shown: readonly StringHandle[] =
        options?.shown === undefined ? handles : Array.isArray(options.shown) ? options.shown : [options.shown];
      if (shown.length === 0) throw new Error('setInstruction needs at least one string to show.');
      host.onInstruction(handles, options?.speak ?? true, shown);
    },
    play(name) {
      if (!isInactive()) host.audio.play(name);
    },
    startSound(name) {
      if (isInactive()) return SILENT_CONTINUOUS;
      const sound = host.audio.startContinuous(name);
      let stopped = false;
      const stop = scope.own(() => {
        stopped = true;
        sound.stop();
      });
      return {
        set(intensity) {
          if (stopped || scope.disposed) return;
          sound.set(intensity);
        },
        stop,
      };
    },
    feedback: {
      correct(options = {}) {
        if (isInactive()) return;
        host.onFeedback('correct', options);
      },
      wrong(options = {}) {
        if (isInactive()) return;
        tally.mistakes += 1;
        host.onFeedback('wrong', options);
      },
    },
    hint(say) {
      if (isInactive()) return;
      tally.hintsUsed += 1;
      if (say !== undefined) void host.audio.speak(say);
    },
    stepSolved() {
      if (!scope.disposed) parts.onStepSolved();
    },
    checkpoint() {
      if (!scope.disposed) parts.onCheckpoint();
    },
    holdCheckpoint() {
      if (scope.disposed) return () => undefined;
      return scope.own(parts.onHoldCheckpoint());
    },
    recordPractice() {
      if (!scope.disposed) parts.onRecordPractice?.();
    },
    onStill(callback) {
      if (isInactive()) return () => undefined;
      let done = false;
      let cancelTimer = NOTHING;
      const stop = (): void => {
        if (done) return;
        done = true;
        cancelTimer();
        cancelTimer = NOTHING;
        for (const unlisten of cleanups) unlisten();
        cleanups.length = 0;
      };
      const arm = (): void => {
        cancelTimer();
        cancelTimer = NOTHING;
        if (done || isInactive() || host.audio.isSpeaking === true) return;
        cancelTimer = scope.setTimeout(() => {
          if (done || isInactive()) return;
          if (host.audio.isSpeaking === true) return;
          stop();
          callback();
        }, STILL_HINT_MS);
      };
      const cleanups: (() => void)[] = [];
      if (host.audio.onSpeakingChange !== undefined) {
        cleanups.push(host.audio.onSpeakingChange(arm));
      }
      if (typeof window !== 'undefined') {
        for (const type of STILL_INPUT_EVENTS) {
          cleanups.push(scope.listen(window, type, arm, { capture: true, passive: true }));
        }
      }
      cleanups.push(onRest(stop));
      cleanups.push(scope.own(stop));
      arm();
      return stop;
    },
    roundComplete(outcome) {
      if (isInactive()) return;
      const result = {
        mistakes: count(outcome?.mistakes, tally.mistakes, 'mistakes'),
        hintsUsed: count(outcome?.hintsUsed, tally.hintsUsed, 'hintsUsed'),
        ...(outcome?.choices === undefined ? {} : { choices: count(outcome.choices, 0, 'choices') }),
      };
      tally.complete = true;
      localRest.beginRest();
      onRoundComplete(result);
    },
    get state(): KitState<S> {
      const state = parts.state;
      if (state === null) {
        throw new Error(`Activity ${host.activityId} uses kit.state but declares no state in activity.ts.`);
      }
      return state;
    },
    get pictures(): Pick<ProfilePictures, 'list' | 'read'> {
      return parts.pictures;
    },
  };
  restControls.set(kit, {
    isResting,
    onRest,
  });
  speechControls.set(kit, {
    isSpeaking: () => host.audio.isSpeaking === true,
    onSpeakingChange: (listener) => host.audio.onSpeakingChange?.(listener) ?? (() => undefined),
    speechSettled: () => host.audio.speechSettled?.() ?? Promise.resolve(),
  });
  return kit;
}
