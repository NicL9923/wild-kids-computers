import { useNavigate } from '@tanstack/react-router';
import {
  Component,
  createElement,
  Fragment,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react';
import { usePictures, useProgress, useSessionLength, useSettings, useTestInfo } from '../app/session/sessionHooks.ts';
import { useReducedMotion } from '../app/theme/ThemeRoot.tsx';
import { useAudio } from '../audio/AudioProvider.tsx';
import type { ContentBand, LookBand } from '../core/bands.ts';
import type { TestInfo } from '../core/platform/testInfo.ts';
import { withDeadline } from '../core/activityKit/deadline.ts';
import type { ActivityDefinition } from '../core/activityKit/defineActivity.ts';
import { isExemptFromExtraClicks, supportsOneButtonPlay } from '../core/activityKit/inputAccess.ts';
import { systemScheduler } from '../core/activityKit/scheduler.ts';
import { clampDifficulty, nextDifficulty } from '../core/activityKit/difficulty.ts';
import { contentBandAt, levelWindow, securedAfter, subjectForActivity } from '../core/activityKit/reach.ts';
import { roundSeed } from '../core/activityKit/random.ts';
import type { Scope } from '../core/activityKit/scope.ts';
import { localDateKey } from '../core/storage/progress.ts';
import { t, type SpokenHandle, type StringHandle } from '../core/strings/defineStrings.ts';
import { Screen } from '../components/ui/Screen.tsx';
import { FeedbackLayer, defaultFeedbackText, type FeedbackMark } from './FeedbackLayer.tsx';
import { FinishScreen } from './FinishScreen.tsx';
import {
  createKit,
  createRestGate,
  createTally,
  type ActivityKit,
  type FeedbackOptions,
  type KitHost,
  type KitParts,
  type KitState,
  type RestGate,
  type RoundCompleteHandler,
  type RoundResult,
} from './kit.ts';
import { drawRound, questionOf } from '../core/activityKit/roundDraw.ts';
import { reviewAfter, startReview, wantedKeys, type ReviewQueue } from '../core/activityKit/review.ts';
import { kitScheduler } from './kitTime.ts';
import { CLOSING_PATH } from '../app/paths.ts';
import { AREA_PATH } from './paths.ts';
import { ExitControl, InstructionControl, MuteControl } from './ShellControls.tsx';
import { StepPicker } from './StepPicker.tsx';
import { strings } from './strings.ts';
import { ACTIVITY_LOAD_DEADLINE_MS, BETWEEN_ROUNDS_MS, FEEDBACK_MARK_MS, IDLE_CHECK_MS } from './timing.ts';
import { useScope } from './useScope.ts';
import { WithActivityState } from './WithActivityState.tsx';
import { ActivityNotOpened } from './ActivityNotOpened.tsx';
import { ScreenHeading } from '../components/ui/ScreenHeading.tsx';
import { strings as controls } from '../core/strings/shared/controls.ts';

type LoadedComponent = ComponentType<{
  level: unknown;
  band: LookBand;
  contentBand: ContentBand;
  kit: ActivityKit<unknown>;
}>;

function isComponent(value: unknown): value is LoadedComponent {
  return typeof value === 'function';
}

function asComponent(value: unknown): LoadedComponent {
  if (!isComponent(value)) throw new TypeError('An activity component module must default-export a component.');
  return value;
}

/** An activity's component that failed to load or did not load in time. The shell offers to try again. */
class ActivityLoadError extends Error {
  override readonly name = 'ActivityLoadError';
  constructor(activityId: string, cause: unknown) {
    super(`Activity ${activityId} did not load: ${cause instanceof Error ? cause.message : String(cause)}`, { cause });
  }
}

/**
 * One lazy component per definition, made on first use and kept, so a render never remakes it. A
 * load that answers after its deadline is dropped. A failed one stays failed, even through the
 * render React repeats after an error, until the child tries again and `forgetComponent` drops it.
 */
const components = new WeakMap<ActivityDefinition, LoadedComponent>();
const failedLoads = new WeakSet<ActivityDefinition>();
const mountedLoaders = new WeakMap<ActivityDefinition, number>();

function componentOf(definition: ActivityDefinition): LoadedComponent {
  const known = components.get(definition);
  if (known !== undefined) return known;
  const made: LoadedComponent = lazy(() =>
    withDeadline(definition.load(), ACTIVITY_LOAD_DEADLINE_MS, systemScheduler(), `Loading activity ${definition.id}`)
      .then((module) => ({ default: asComponent(module.default) }))
      .catch((error: unknown) => {
        if (components.get(definition) === made) {
          if ((mountedLoaders.get(definition) ?? 0) === 0) components.delete(definition);
          else failedLoads.add(definition);
        }
        throw new ActivityLoadError(definition.id, error);
      }),
  );
  components.set(definition, made);
  return made;
}

/** Drops a failed load, so the next render loads the component afresh. */
function forgetComponent(definition: ActivityDefinition): void {
  components.delete(definition);
  failedLoads.delete(definition);
}

/**
 * Shows the calm try-again screen, with the way out to the area, when the activity's component did
 * not load. Trying again starts the visit afresh. Any other error is a bug and goes on up.
 */
class LoadBoundary extends Component<
  { definition: ActivityDefinition; children: ReactNode },
  { failed: boolean; attempt: number }
> {
  override state = { failed: false, attempt: 0 };

  static getDerivedStateFromError(error: unknown): { failed: boolean } | null {
    if (!(error instanceof ActivityLoadError)) throw error;
    return { failed: true };
  }

  override componentDidMount(): void {
    const { definition } = this.props;
    mountedLoaders.set(definition, (mountedLoaders.get(definition) ?? 0) + 1);
  }

  override componentWillUnmount(): void {
    const { definition } = this.props;
    const remaining = (mountedLoaders.get(definition) ?? 0) - 1;
    if (remaining <= 0) mountedLoaders.delete(definition);
    else mountedLoaders.set(definition, remaining);
    // Leaving an activity whose load failed drops the rejected lazy loader so re-entering tries again.
    if (remaining <= 0 && (this.state.failed || failedLoads.has(definition))) forgetComponent(definition);
  }

  override render() {
    const { definition, children } = this.props;
    if (this.state.failed) {
      return (
        <ActivityNotOpened
          definition={definition}
          onTryAgain={() => {
            forgetComponent(definition);
            this.setState(({ attempt }) => ({ failed: false, attempt: attempt + 1 }));
          }}
        />
      );
    }
    return <Fragment key={this.state.attempt}>{children}</Fragment>;
  }
}

/** The seed a test pinned, else a fresh one. Activities never see Math.random. */
function sessionSeedFor(testInfo: TestInfo | null, activityId: string): number {
  return testInfo?.seeds?.[activityId] ?? testInfo?.seed ?? crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
}

/** Runs one activity for the active profile: the frame, the instruction, feedback, rounds or steps. */
export function ActivityRun({
  definition,
  lookBand,
  contentBand,
}: {
  definition: ActivityDefinition;
  lookBand: LookBand;
  contentBand?: ContentBand;
}) {
  const initialContentBand = contentBand ?? contentBandAt(definition, lookBand, 0);
  return (
    <WithActivityState definition={definition}>
      {(state) => (
        <ActivityRunWithState
          definition={definition}
          lookBand={lookBand}
          contentBand={initialContentBand}
          state={state}
        />
      )}
    </WithActivityState>
  );
}

/** What replay says, and what the instruction line shows. */
interface Instruction {
  readonly spoken: readonly SpokenHandle[];
  readonly shown: readonly StringHandle[];
}

/** What every runner shares: the instruction, feedback marks, and the host the kit talks to. */
interface Player {
  readonly instruction: Instruction;
  readonly marks: readonly FeedbackMark[];
  /** Clears every active feedback mark on the stage, such as when moving to a new step. */
  readonly clearMarks: () => void;
  /** A callback ref for the stage, which feedback marks are placed in. */
  readonly attachStage: (element: HTMLDivElement | null) => void;
  /** Stable for the whole visit. */
  readonly host: KitHost;
  readonly state: KitState<unknown> | null;
  readonly reducedMotion: boolean;
  readonly pictures: KitParts<unknown>['pictures'];
  /** Owns the visit's timers, such as the pause between rounds. */
  readonly visit: Scope;
  readonly replay: () => void;
  /** Puts the instruction back to the definition's first spoken string and speaks it. */
  readonly startInstruction: () => void;
  /** Speaks the definition's first spoken string without changing what replay holds. */
  readonly speakMainInstruction: () => void;
  /**
   * Runs `next` after the calm pause between rounds and after the speech in progress ends, so a
   * round never cuts off what the last one is still saying.
   */
  readonly afterRest: (next: () => void) => void;
}

function ActivityRunWithState({
  definition,
  lookBand,
  contentBand,
  state,
}: {
  definition: ActivityDefinition;
  lookBand: LookBand;
  contentBand: ContentBand;
  state: KitState<unknown> | null;
}) {
  const audio = useAudio();
  const reducedMotion = useReducedMotion();
  const pictures = usePictures();
  const visit = useScope();
  const mainInstruction = definition.instruction;
  const [instruction, setInstruction] = useState<Instruction>(() => ({
    spoken: [mainInstruction],
    shown: [mainInstruction],
  }));
  const [marks, setMarks] = useState<readonly FeedbackMark[]>([]);
  const clearMarks = useCallback(() => {
    setMarks((current) => (current.length === 0 ? current : []));
  }, []);
  // The newest mark the child has had a chance to see.
  const paintedMarkId = useRef(-1);
  useEffect(() => {
    paintedMarkId.current = marks.at(-1)?.id ?? paintedMarkId.current;
  }, [marks]);
  const stage = useRef<HTMLDivElement | null>(null);
  const attachStage = useCallback((element: HTMLDivElement | null) => {
    stage.current = element;
  }, []);
  const nextMarkId = useRef(1);
  // Updated synchronously alongside setInstruction so replay always reads the newest instruction
  // even before React commits the re-render.
  const live = useRef(instruction);
  // What the instruction says but its line leaves out, such as the letter to find. The caption
  // leaves it out too, until an answer is right.
  const unshown = useRef<ReadonlySet<string>>(new Set());
  const updateInstruction = useCallback((next: Instruction) => {
    live.current = next;
    const shownIds = new Set(next.shown.map((handle) => handle.id));
    unshown.current = new Set(next.spoken.filter((handle) => !shownIds.has(handle.id)).map((handle) => handle.id));
    setInstruction(next);
  }, []);

  const host = useMemo<KitHost>(() => {
    // A line with a part the instruction hides shows the instruction line's words instead.
    const captionFor = (handles: readonly SpokenHandle[]): readonly StringHandle[] =>
      handles.some((handle) => unshown.current.has(handle.id)) ? live.current.shown : handles;
    const speech: KitHost['audio'] = {
      speak: (handle) => audio.speak(handle, { caption: captionFor([handle]) }),
      speakSequence: (handles, options) => audio.speakSequence(handles, { ...options, caption: captionFor(handles) }),
      speakLabel: (label) => audio.speakLabel(label),
      cancelSpeech: () => audio.cancelSpeech(),
      play: (name) => audio.play(name),
      startContinuous: (name) => audio.startContinuous(name),
      get isSpeaking() {
        return audio.isSpeaking;
      },
      onSpeakingChange: (listener) => audio.onSpeakingChange(listener),
      resolveLine: (handles, options) => audio.resolveLine(handles, options),
      speechSettled: () => audio.speechSettled(),
    };
    const showMark = (kind: FeedbackMark['kind'], options: FeedbackOptions) => {
      const { x, y } = spotCenter(options.at, stage.current?.getBoundingClientRect());
      const id = nextMarkId.current;
      nextMarkId.current += 1;
      const text = options.say === undefined ? defaultFeedbackText(kind) : t(options.say);
      setMarks((current) => [...current.slice(-4), { id, kind, x, y, text }]);
      visit.setTimeout(() => setMarks((current) => current.filter((mark) => mark.id !== id)), FEEDBACK_MARK_MS);
    };
    return {
      audio: speech,
      clock: kitScheduler,
      activityId: definition.id,
      onInstruction(handles, speak, shown) {
        const changed =
          handles.length !== live.current.spoken.length ||
          handles.some((handle, index) => handle.id !== live.current.spoken[index]?.id);
        updateInstruction({ spoken: handles, shown });
        if (speak && changed) {
          // A new step makes old marks stale. A wrong try that earns a hint also changes the
          // instruction, in the same turn, and its own mark must still show.
          const painted = paintedMarkId.current;
          setMarks((current) => {
            const kept = current.filter((mark) => mark.kind === 'wrong' && mark.id > painted);
            return kept.length === current.length ? current : kept;
          });
        }
        if (speak) void audio.speakSequence(handles, { caption: shown });
      },
      onFeedback(kind, options) {
        if (options.silent !== true) audio.play(kind === 'correct' ? 'chime' : 'nudge');
        if (kind === 'correct') unshown.current = new Set();
        if (options.say !== undefined) void speech.speak(options.say);
        showMark(kind, options);
      },
    };
  }, [audio, definition.id, updateInstruction, visit]);

  // All stay the same for the whole visit, so a round's effect never restarts the round.
  const replay = useCallback(
    () => void audio.speakSequence(live.current.spoken, { caption: live.current.shown }),
    [audio],
  );
  const speakMainInstruction = useCallback(() => void audio.speakSequence([mainInstruction]), [audio, mainInstruction]);
  const startInstruction = useCallback(() => {
    clearMarks();
    updateInstruction({ spoken: [mainInstruction], shown: [mainInstruction] });
    void audio.speakSequence([mainInstruction]);
  }, [audio, clearMarks, mainInstruction, updateInstruction]);
  const afterRest = useCallback(
    (next: () => void) => {
      const goOn = async (): Promise<void> => {
        await audio.speechSettled();
        if (!visit.disposed) next();
      };
      visit.setTimeout(() => void goOn(), BETWEEN_ROUNDS_MS);
    },
    [audio, visit],
  );
  const player = useMemo<Player>(
    () => ({
      instruction,
      marks,
      clearMarks,
      attachStage,
      host,
      state,
      reducedMotion,
      pictures,
      visit,
      replay,
      startInstruction,
      speakMainInstruction,
      afterRest,
    }),
    [
      afterRest,
      attachStage,
      clearMarks,
      host,
      instruction,
      marks,
      pictures,
      reducedMotion,
      replay,
      speakMainInstruction,
      startInstruction,
      state,
      visit,
    ],
  );

  // Leaving the activity stops its voice, even mid-sentence.
  useEffect(() => () => audio.cancelSpeech(), [audio]);

  let runner: ReactNode;
  if (definition.kind === 'rounds') {
    runner = <RoundsRun definition={definition} lookBand={lookBand} player={player} />;
  } else if (definition.kind === 'sequence') {
    runner = <SequenceRun definition={definition} lookBand={lookBand} contentBand={contentBand} player={player} />;
  } else {
    runner = <FreeRun definition={definition} lookBand={lookBand} contentBand={contentBand} player={player} />;
  }
  return (
    <LoadBoundary key={definition.id} definition={definition}>
      {runner}
    </LoadBoundary>
  );
}

function spotCenter(spot: FeedbackOptions['at'], stage: DOMRect | undefined): { x: number; y: number } {
  const left = stage?.left ?? 0;
  const top = stage?.top ?? 0;
  if (spot === undefined) return { x: (stage?.width ?? 0) / 2, y: (stage?.height ?? 0) / 2 };
  if ('getBoundingClientRect' in spot) {
    const rect = spot.getBoundingClientRect();
    return { x: rect.left + rect.width / 2 - left, y: rect.top + rect.height / 2 - top };
  }
  return { x: spot.x - left, y: spot.y - top };
}

/** The frame around a playing round: exit, replay, mute, and the stage the activity fills. */
function Frame({
  definition,
  player,
  resting,
  children,
}: {
  definition: ActivityDefinition;
  player: Player;
  resting: boolean;
  children: ReactNode;
}) {
  const { attachStage } = player;
  return (
    <div
      className='wk-activity-screen'
      data-activity={definition.id}
      data-extra-clicks-exempt={isExemptFromExtraClicks(definition) ? 'true' : undefined}
      data-one-button={supportsOneButtonPlay(definition) ? 'true' : 'false'}
    >
      <Screen
        exit={<ExitControl to={AREA_PATH(definition.area)} label={controls.goBack} />}
        instruction={<InstructionControl instruction={player.instruction.shown} onReplay={player.replay} />}
        end={<MuteControl />}
      >
        <ScreenHeading className='wk-visually-hidden'>{t(definition.title)}</ScreenHeading>
        {/* While resting between rounds the stage takes no input, so a stray click counts for nothing. */}
        <div
          ref={attachStage}
          className='wk-activity-stage'
          inert={resting}
          data-resting={resting}
          onPointerDownCapture={player.clearMarks}
          onKeyDownCapture={(event) => {
            if (event.key === 'Enter' || event.key === ' ') player.clearMarks();
          }}
        >
          <Suspense fallback={<p className='wk-visually-hidden'>{t(strings.loading)}</p>}>{children}</Suspense>
          <FeedbackLayer marks={player.marks} />
        </div>
      </Screen>
    </div>
  );
}

/**
 * Holds the latest per-render values (`state`, `reducedMotion`, `pictures`) behind getters so the
 * round's kit stays referentially identical across state updates and never drops active holds.
 */
interface LiveKitValues {
  readonly read: () => {
    readonly state: KitState<unknown> | null;
    readonly reducedMotion: boolean;
    readonly pictures: KitParts<unknown>['pictures'];
  };
  readonly sync: (next: {
    readonly state: KitState<unknown> | null;
    readonly reducedMotion: boolean;
    readonly pictures: KitParts<unknown>['pictures'];
  }) => void;
}

function createLiveKitValues(initial: {
  readonly state: KitState<unknown> | null;
  readonly reducedMotion: boolean;
  readonly pictures: KitParts<unknown>['pictures'];
}): LiveKitValues {
  let current = initial;
  return {
    read: () => current,
    sync(next) {
      current = next;
    },
  };
}

interface InstructionTracker {
  readonly record: (speak: boolean) => void;
  readonly isChanged: () => boolean;
  readonly isSpoken: () => boolean;
  readonly reset: () => void;
}

function createInstructionTracker(): InstructionTracker {
  let changed = false;
  let spoken = false;
  return {
    record(speak) {
      changed = true;
      if (speak) spoken = true;
    },
    isChanged: () => changed,
    isSpoken: () => spoken,
    reset() {
      changed = false;
      spoken = false;
    },
  };
}

function buildRoundKit(
  parts: Omit<KitParts<unknown>, 'state' | 'reducedMotion' | 'pictures'>,
  readLive: LiveKitValues['read'],
): ActivityKit<unknown> {
  return createKit({
    ...parts,
    get state() {
      return readLive().state;
    },
    get reducedMotion() {
      return readLive().reducedMotion;
    },
    get pictures() {
      return readLive().pictures;
    },
  });
}

/**
 * One round's component with its own scope and kit. Remounted by key for each round, so nothing
 * carries over. The instruction is spoken when the round starts, and the round's speech stops
 * when it ends.
 */
function Round({
  definition,
  lookBand,
  contentBand,
  level,
  player,
  onRoundComplete,
  onStepSolved,
  onRecordPractice,
  session,
  rest: providedRest,
  round,
}: {
  definition: ActivityDefinition;
  lookBand: LookBand;
  contentBand: ContentBand;
  level: unknown;
  player: Player;
  onRoundComplete: RoundCompleteHandler;
  onStepSolved?: () => void;
  /** Marks the day practiced without recording a round, level, or furthest step. */
  onRecordPractice?: () => void;
  /** Free play's session checkpoint and hold. Other kinds check between rounds. */
  session?: FreeSession;
  /** Free play's resting gate so closing flips the kit resting synchronously. */
  rest?: RestGate;
  /** Zero-based round index for `rounds` activities. */
  round?: number | undefined;
}) {
  const scope = useScope();
  const [tally] = useState(createTally);
  const [defaultRest] = useState(createRestGate);
  const rest = providedRest ?? defaultRest;
  const { host, clearMarks, startInstruction, speakMainInstruction, state, reducedMotion, pictures } = player;
  const [liveValues] = useState(() => createLiveKitValues({ state, reducedMotion, pictures }));
  liveValues.sync({ state, reducedMotion, pictures });
  // Tracks whether the round component already set or spoke its own instruction during mount,
  // because child effects run before this parent effect.
  const [instructionState] = useState(createInstructionTracker);
  const roundHost = useMemo<KitHost>(
    () => ({
      ...host,
      onInstruction(handles, speak, shown) {
        instructionState.record(speak);
        host.onInstruction(handles, speak, shown);
      },
    }),
    [host, instructionState],
  );
  // Stable across renders: a new handler would rebuild the kit, and an activity effect that
  // depends on the kit would run again on every render.
  const stepSolved = useMemo(() => onStepSolved ?? noSteps(definition.id), [onStepSolved, definition.id]);
  const { checkpoint, hold } = useMemo(() => session ?? betweenRoundsOnly(definition.id), [session, definition.id]);
  const kit = useMemo(
    () =>
      buildRoundKit(
        {
          lookBand,
          contentBand,
          scope,
          host: roundHost,
          tally,
          rest,
          onRoundComplete,
          onStepSolved: stepSolved,
          onCheckpoint: checkpoint,
          onHoldCheckpoint: hold,
          ...(onRecordPractice === undefined ? {} : { onRecordPractice }),
        },
        liveValues.read,
      ),
    [
      lookBand,
      contentBand,
      scope,
      roundHost,
      tally,
      rest,
      onRoundComplete,
      stepSolved,
      checkpoint,
      hold,
      onRecordPractice,
      liveValues.read,
    ],
  );

  useEffect(() => {
    scope.own(() => host.audio.cancelSpeech());
    if (!instructionState.isChanged()) startInstruction();
    else if (!instructionState.isSpoken()) speakMainInstruction();
    return () => {
      clearMarks();
      instructionState.reset();
    };
  }, [scope, host, clearMarks, instructionState, startInstruction, speakMainInstruction]);

  return (
    <RoundComponent
      definition={definition}
      level={level}
      lookBand={lookBand}
      contentBand={contentBand}
      kit={kit}
      round={round}
    />
  );
}

/** The stepSolved handler of an activity that is not a sequence. */
function noSteps(activityId: string): () => void {
  return () => {
    throw new Error(`Activity ${activityId} has no steps: stepSolved is for sequence activities.`);
  };
}

/** What free play gives the kit for the session length. */
interface FreeSession {
  readonly checkpoint: () => void;
  readonly hold: () => () => void;
}

/** The session handlers of an activity that ends its session between rounds. */
function betweenRoundsOnly(activityId: string): FreeSession {
  return {
    checkpoint() {
      throw new Error(`Activity ${activityId} is not free play: the kit checks the session length between its rounds.`);
    },
    hold: () => () => undefined,
  };
}

/** Renders the activity's lazy component. */
function RoundComponent({
  definition,
  level,
  lookBand,
  contentBand,
  kit,
  round,
}: {
  definition: ActivityDefinition;
  level: unknown;
  lookBand: LookBand;
  contentBand: ContentBand;
  kit: ActivityKit<unknown>;
  round?: number | undefined;
}) {
  return createElement(componentOf(definition), {
    level,
    band: lookBand,
    contentBand,
    kit,
    ...(round === undefined ? {} : { round }),
  });
}

/** Runs `next` unless the session limit is reached, in which case it goes to the closing screen. */
function useLimitOrContinue(): (next: () => void) => void {
  const navigate = useNavigate();
  const session = useSessionLength();
  return useCallback(
    (next: () => void) => {
      // The session limit is checked only here, between rounds, never during one.
      if (session.isLimitReached()) void navigate({ to: CLOSING_PATH });
      else next();
    },
    [session, navigate],
  );
}

/** What carries from one round of a visit to the next. */
interface RoundsAt {
  readonly round: number;
  readonly difficulty: number;
  /** Every question asked in this visit, oldest first; the last is the one just played. */
  readonly asked: readonly string[];
  /** The level of the round just played, when any. */
  readonly previousLevel?: unknown;
  readonly review: ReviewQueue;
}

type RoundsPhase = RoundsAt &
  (
    | { readonly kind: 'playing' }
    | { readonly kind: 'resting'; readonly outcome: RoundResult }
    | { readonly kind: 'finished' }
  );

function RoundsRun({
  definition,
  lookBand,
  player,
}: {
  definition: Extract<ActivityDefinition, { kind: 'rounds' }>;
  lookBand: LookBand;
  player: Player;
}) {
  const testInfo = useTestInfo();
  const { progressOf, recordRound, recordPracticeDay } = useProgress();
  const { settings } = useSettings();
  const continueOrClose = useLimitOrContinue();
  const { session: limitSession, closing, rest: closingRest } = useSessionCheckpoint(player, { idleCheck: false });
  const reach = settings.reach[subjectForActivity(definition)];
  const [sessionSeed] = useState(() => sessionSeedFor(testInfo, definition.id));
  const [phase, setPhase] = useState<RoundsPhase>(() => {
    const saved = progressOf(definition.id);
    const window = levelWindow(definition, lookBand, reach, saved);
    const today = localDateKey(new Date(kitScheduler.now()));
    return {
      kind: 'playing',
      round: 0,
      difficulty:
        testInfo?.difficulty === undefined
          ? window.start
          : clampDifficulty(testInfo.difficulty, { min: window.min, max: window.max }),
      asked: [],
      review: startReview(definition.review === true ? (saved?.missed ?? []) : [], today),
    };
  });

  const phaseKindRef = useRef(phase.kind);
  useLayoutEffect(() => {
    phaseKindRef.current = phase.kind;
  });

  const roundsSession = useMemo<FreeSession>(
    () => ({
      checkpoint() {
        // When a round is already resting or finished, the normal round transition checks the limit.
        if (phaseKindRef.current !== 'playing') return;
        limitSession.checkpoint();
      },
      hold: limitSession.hold,
    }),
    [limitSession],
  );
  const onRecordPractice = useCallback(() => {
    recordPracticeDay(definition.id);
  }, [definition.id, recordPracticeDay]);

  const contentBand = contentBandAt(definition, lookBand, phase.difficulty);

  const { level, key, unreached } = useMemo(
    () =>
      drawRound({
        sessionSeed,
        round: phase.round,
        generate: (seed) => definition.generateLevel(seed, phase.difficulty, contentBand, lookBand),
        keyOf: (each) => questionOf(definition, each),
        asked: phase.asked,
        wanted: wantedKeys(phase.review, phase.round, phase.difficulty),
        ...(phase.previousLevel !== undefined &&
          definition.canFollow !== undefined && {
            canFollow: (each) => definition.canFollow?.(phase.previousLevel, each) ?? true,
          }),
      }),
    [
      definition,
      sessionSeed,
      phase.round,
      phase.difficulty,
      phase.asked,
      phase.previousLevel,
      phase.review,
      contentBand,
      lookBand,
    ],
  );

  // Stable, so the round's kit is made once. The effect below does the work.
  const onRoundComplete = useCallback((outcome: RoundResult) => {
    setPhase((current) => (current.kind === 'playing' ? { ...current, kind: 'resting', outcome } : current));
  }, []);

  const onRoundEnded = useEffectEvent((outcome: RoundResult) => {
    if (phase.kind !== 'resting') return;
    const played = phase.difficulty;
    const saved = progressOf(definition.id);
    const nowMs = kitScheduler.now();
    const today = localDateKey(new Date(nowMs));
    const history = saved?.recentRounds ?? [];
    const updatedRounds = [...history, { ...outcome, level: played, lookBand, at: nowMs }];
    const candidateProgress = {
      ...(saved ?? { recentRounds: [], daysPracticed: [] }),
      recentRounds: updatedRounds,
    };
    const secured = securedAfter(candidateProgress, lookBand);
    const nextWindow = levelWindow(definition, lookBand, reach, {
      ...candidateProgress,
      ...(secured === undefined ? {} : { secured }),
    });
    const next = nextDifficulty(
      played,
      updatedRounds,
      { min: nextWindow.min, max: nextWindow.max },
      lookBand,
      saved?.hadCleanRound,
    );
    const reviewed =
      definition.review === true
        ? reviewAfter(phase.review, saved?.missed ?? [], {
            key,
            round: phase.round,
            clean: outcome.mistakes === 0 && outcome.hintsUsed === 0,
            difficulty: played,
            unreached,
            today,
          })
        : null;
    recordRound(definition.id, { ...outcome, level: played, lookBand }, next, reviewed?.missed, secured);
    const roundsDone = phase.round + 1;
    const after = {
      round: roundsDone,
      difficulty: next,
      asked: [...phase.asked, key],
      previousLevel: level,
      review: reviewed?.queue ?? phase.review,
    };
    player.afterRest(() => {
      continueOrClose(() => {
        setPhase({ ...after, kind: roundsDone % definition.roundsPerSession === 0 ? 'finished' : 'playing' });
      });
    });
  });

  const ended = phase.kind === 'resting' ? phase.outcome : null;
  useEffect(() => {
    if (ended !== null) onRoundEnded(ended);
  }, [ended]);

  if (phase.kind === 'finished') {
    const playAgain = () => continueOrClose(() => setPhase({ ...phase, kind: 'playing' }));
    return <FinishScreen definition={definition} onPlayAgain={playAgain} />;
  }
  return (
    <Frame definition={definition} player={player} resting={phase.kind === 'resting' || closing}>
      <Round
        key={phase.round}
        definition={definition}
        lookBand={lookBand}
        contentBand={contentBand}
        level={level}
        player={player}
        round={phase.round}
        onRoundComplete={onRoundComplete}
        onRecordPractice={onRecordPractice}
        session={roundsSession}
        rest={closingRest}
      />
    </Frame>
  );
}

type SequencePhase =
  | { readonly kind: 'picking' }
  | { readonly kind: 'playing'; readonly step: number; readonly visit: number }
  | { readonly kind: 'resting'; readonly step: number; readonly visit: number };

function SequenceRun({
  definition,
  lookBand,
  contentBand,
  player,
}: {
  definition: Extract<ActivityDefinition, { kind: 'sequence' }>;
  lookBand: LookBand;
  contentBand: ContentBand;
  player: Player;
}) {
  const testInfo = useTestInfo();
  const { progressOf, recordStep, recordPracticeDay } = useProgress();
  const continueOrClose = useLimitOrContinue();
  const lastStep = definition.steps.length - 1;
  const furthest = Math.min(progressOf(definition.id)?.furthestStep ?? 0, lastStep);
  const [sessionSeed] = useState(() => sessionSeedFor(testInfo, definition.id));
  // A child who has only reached the first step goes straight in. Otherwise they pick.
  const [phase, setPhase] = useState<SequencePhase>(() =>
    furthest === 0 ? { kind: 'playing', step: 0, visit: 0 } : { kind: 'picking' },
  );

  const step = phase.kind === 'picking' ? null : phase.step;
  const level = useMemo(
    () => (step === null ? null : definition.generateLevel(roundSeed(sessionSeed, step), step, contentBand, lookBand)),
    [definition, sessionSeed, step, contentBand, lookBand],
  );

  const onRoundComplete = useCallback(() => {
    setPhase((current) =>
      current.kind === 'playing' ? { kind: 'resting', step: current.step, visit: current.visit } : current,
    );
  }, []);
  // Solving opens the next step at once; the record never moves back, so solving an earlier step
  // again changes nothing. Only solving the final step marks `lastStepSolved` for this contentBand.
  // Depends on the stable `recordStep` so recording progress never rebuilds the round's kit mid-step.
  const onStepSolved = useCallback(() => {
    if (step !== null) {
      recordStep(definition.id, Math.min(step + 1, lastStep), step === lastStep ? contentBand : undefined);
    }
  }, [contentBand, definition.id, lastStep, recordStep, step]);
  const onRecordPractice = useCallback(() => {
    recordPracticeDay(definition.id);
  }, [definition.id, recordPracticeDay]);

  const onStepRest = useEffectEvent(() => {
    if (phase.kind !== 'resting') return;
    const next = Math.min(phase.step + 1, lastStep);
    recordStep(definition.id, next, phase.step === lastStep ? contentBand : undefined);
    player.afterRest(() => {
      continueOrClose(() => {
        if (phase.step === lastStep) setPhase({ kind: 'picking' });
        else setPhase({ kind: 'playing', step: next, visit: phase.visit + 1 });
      });
    });
  });

  const resting = phase.kind === 'resting';
  useEffect(() => {
    if (resting) onStepRest();
  }, [resting]);

  if (phase.kind === 'picking') {
    return (
      <StepPicker
        definition={definition}
        reachable={furthest + 1}
        onPick={(picked) => continueOrClose(() => setPhase({ kind: 'playing', step: picked, visit: 0 }))}
      />
    );
  }
  return (
    <Frame definition={definition} player={player} resting={resting}>
      <Round
        key={`${String(phase.step)}-${String(phase.visit)}`}
        definition={definition}
        lookBand={lookBand}
        contentBand={contentBand}
        level={level}
        player={player}
        onRoundComplete={onRoundComplete}
        onStepSolved={onStepSolved}
        onRecordPractice={onRecordPractice}
      />
    </Frame>
  );
}

function FreeRun({
  definition,
  lookBand,
  contentBand,
  player,
}: {
  definition: Extract<ActivityDefinition, { kind: 'free' }>;
  lookBand: LookBand;
  contentBand: ContentBand;
  player: Player;
}) {
  const testInfo = useTestInfo();
  const { recordPracticeDay } = useProgress();
  const [sessionSeed] = useState(() => sessionSeedFor(testInfo, definition.id));
  const level = useMemo(
    () => definition.generateLevel(sessionSeed, contentBand, lookBand),
    [definition, sessionSeed, contentBand, lookBand],
  );
  const onRoundComplete = useCallback(() => {
    throw new Error(`Activity ${definition.id} is free play, which has no rounds to complete.`);
  }, [definition.id]);
  const onRecordPractice = useCallback(() => {
    recordPracticeDay(definition.id);
  }, [definition.id, recordPracticeDay]);
  const { session, closing, rest } = useSessionCheckpoint(player, { idleCheck: true });
  const freeSession = useMemo<FreeSession>(
    () => ({
      checkpoint() {
        onRecordPractice();
        session.checkpoint();
      },
      hold: session.hold,
    }),
    [onRecordPractice, session],
  );
  return (
    <Frame definition={definition} player={player} resting={closing}>
      <Round
        definition={definition}
        lookBand={lookBand}
        contentBand={contentBand}
        level={level}
        player={player}
        onRoundComplete={onRoundComplete}
        onRecordPractice={onRecordPractice}
        session={freeSession}
        rest={rest}
      />
    </Frame>
  );
}

/** Input that shows the child is still playing. */
const INPUT_EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel'] as const;

/**
 * Checks the session length at calm points (`kit.checkpoint()`), and in free play also after
 * IDLE_CHECK_MS with no input. A hold, such as a robot run or a carried item, makes the check
 * wait until the last hold lets go. When the limit is reached the stage rests, as between rounds,
 * and the closing screen follows. Leaving unmounts the activity, which saves its state.
 */
function useSessionCheckpoint(
  player: Player,
  { idleCheck }: { readonly idleCheck: boolean },
): { session: FreeSession; closing: boolean; rest: RestGate } {
  const navigate = useNavigate();
  const { isLimitReached } = useSessionLength();
  const { visit, afterRest } = player;
  const [closing, setClosing] = useState(false);
  const [rest] = useState(createRestGate);
  const gate = useRef({ holds: 0, waiting: false, closing: false });

  const checkpoint = useCallback(() => {
    const now = gate.current;
    if (now.closing || visit.disposed) return;
    if (now.holds > 0) {
      now.waiting = true;
      return;
    }
    now.waiting = false;
    if (!isLimitReached()) return;
    now.closing = true;
    rest.beginRest();
    setClosing(true);
    afterRest(() => void navigate({ to: CLOSING_PATH }));
  }, [afterRest, isLimitReached, navigate, rest, visit]);

  const hold = useCallback(() => {
    gate.current.holds += 1;
    let held = true;
    return () => {
      if (!held) return;
      held = false;
      gate.current.holds -= 1;
      if (gate.current.holds === 0 && gate.current.waiting) checkpoint();
    };
  }, [checkpoint]);

  // Free play's own check after a while with no input. Each input starts the wait again. No
  // clock arithmetic: the page clock reads fractions, and a quiet time measured a hair short of
  // the wait once scheduled a wait of a hair that ran again at the same instant forever.
  useEffect(() => {
    if (!idleCheck) return undefined;
    let cancel = (): void => undefined;
    const wait = (): void => {
      cancel();
      if (gate.current.closing) return;
      cancel = visit.setTimeout(() => {
        checkpoint();
        wait();
      }, IDLE_CHECK_MS);
    };
    const stops = INPUT_EVENTS.map((type) => visit.listen(window, type, wait, { capture: true, passive: true }));
    wait();
    return () => {
      for (const stop of stops) stop();
      cancel();
    };
  }, [checkpoint, idleCheck, visit]);

  const session = useMemo(() => ({ checkpoint, hold }), [checkpoint, hold]);
  return { session, closing, rest };
}
