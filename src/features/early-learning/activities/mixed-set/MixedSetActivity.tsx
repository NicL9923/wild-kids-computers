import { useNavigate } from '@tanstack/react-router';
import {
  Component,
  createElement,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react';
import { activityIconUrl } from '../../../../activityShell/activityIcon.ts';
import '../../../../activityShell/deeper/deeper.css';
import {
  createKit,
  createRestGate,
  createTally,
  isKitSpeaking,
  onKitSpeakingChange,
  speechSettled,
  type ActivityKit,
  type ActivityProps,
  type FeedbackOptions,
  type KitHost,
  type KitState,
} from '../../../../activityShell/kit.ts';
import { AREA_PATH } from '../../../../activityShell/paths.ts';
import { ACTIVITY_LOAD_DEADLINE_MS, BETWEEN_ROUNDS_MS } from '../../../../activityShell/timing.ts';
import { useScope } from '../../../../activityShell/useScope.ts';
import { WithActivityState } from '../../../../activityShell/WithActivityState.tsx';
import { useProgress, useSettings } from '../../../../app/session/sessionHooks.ts';
import { withDeadline } from '../../../../core/activityKit/deadline.ts';
import type { ActivityDefinition } from '../../../../core/activityKit/defineActivity.ts';
import {
  eligibleMixedActivities,
  mixedRoundSetup,
  pickMixedSet,
} from '../../../../core/activityKit/deeper/mixedSet.ts';
import { isExemptFromExtraClicks } from '../../../../core/activityKit/inputAccess.ts';
import { systemScheduler } from '../../../../core/activityKit/scheduler.ts';
import type { ContentBand, LookBand } from '../../../../core/bands.ts';
import { t, type SpokenHandle, type StringHandle } from '../../../../core/strings/defineStrings.ts';
import { strings as controls } from '../../../../core/strings/shared/controls.ts';
import { allActivityModules } from '../../../../registry/activities.ts';
import type { MixedSetLevel } from './level.ts';
import { strings } from './strings.ts';
import './mixedSet.css';

type RoundsActivity = Extract<ActivityDefinition, { kind: 'rounds' }>;

type SubComponent = ComponentType<{
  readonly level: unknown;
  readonly band: LookBand;
  readonly contentBand: ContentBand;
  readonly kit: ActivityKit<unknown>;
  readonly round: number;
}>;

function isRoundsActivity(def: ActivityDefinition): def is RoundsActivity {
  return def.kind === 'rounds';
}

function isSubComponent(value: unknown): value is SubComponent {
  return typeof value === 'function';
}

function asSubComponent(value: unknown): SubComponent {
  if (!isSubComponent(value)) throw new TypeError('Activity component must default-export a component.');
  return value;
}

interface LiveSubValues {
  readonly read: () => {
    readonly state: KitState<unknown> | null;
    readonly reducedMotion: boolean;
    readonly pictures: ActivityKit['pictures'];
  };
  readonly sync: (next: {
    readonly state: KitState<unknown> | null;
    readonly reducedMotion: boolean;
    readonly pictures: ActivityKit['pictures'];
  }) => void;
}

function createLiveSubValues(initial: {
  readonly state: KitState<unknown> | null;
  readonly reducedMotion: boolean;
  readonly pictures: ActivityKit['pictures'];
}): LiveSubValues {
  let current = initial;
  return {
    read: () => current,
    sync(next) {
      current = next;
    },
  };
}

function buildSubKit(
  parts: Omit<Parameters<typeof createKit>[0], 'state' | 'reducedMotion' | 'pictures'>,
  readLive: LiveSubValues['read'],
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
 * Short mixed set (ages 6 and up): reads all activities through the registry, picks three
 * rounds games the child may see and has already played (never a hidden or restricted one),
 * and runs one round of each using the child's own look band for size and speech.
 */
class MissingSessionBoundary extends Component<
  { readonly fallback: ReactNode; readonly children: ReactNode },
  { readonly missing: boolean }
> {
  override state = { missing: false };

  static getDerivedStateFromError(error: unknown): { missing: boolean } {
    if (error instanceof Error && error.message.includes('SessionProvider')) {
      return { missing: true };
    }
    throw error;
  }

  override render() {
    return this.state.missing ? this.props.fallback : this.props.children;
  }
}

export default function MixedSetActivity(props: ActivityProps<MixedSetLevel>) {
  return (
    <MissingSessionBoundary fallback={<MixedSetUnavailable kit={props.kit} />}>
      <MixedSetWithSession {...props} />
    </MissingSessionBoundary>
  );
}

function MixedSetUnavailable({ kit }: { kit: ActivityKit }) {
  useEffect(() => {
    kit.setInstruction(strings.playThreeFirst);
  }, [kit]);

  return (
    <div className='ms-empty' data-mixed-ready='false'>
      <div className='ms-card'>
        <output className='ms-message'>{t(strings.playThreeFirst)}</output>
      </div>
    </div>
  );
}

function MixedSetWithSession({ level, band, kit }: ActivityProps<MixedSetLevel>) {
  const navigate = useNavigate();
  const { progress, recordPracticeDay } = useProgress();
  const { settings } = useSettings();

  const [picked] = useState<readonly RoundsActivity[] | null>(() => {
    const all = allActivityModules.map((module) => module.definition);
    const eligible = eligibleMixedActivities(all, band, settings, progress).filter(isRoundsActivity);
    return pickMixedSet(eligible, level.seed);
  });

  const [slot, setSlot] = useState(0);
  const [resting, setResting] = useState(false);
  const [introSettled, setIntroSettled] = useState(false);
  const totalMistakes = useRef(0);
  const totalHints = useRef(0);

  useEffect(() => {
    if (picked === null) {
      kit.setInstruction(strings.playThreeFirst);
      return undefined;
    }
    let active = true;
    void (async () => {
      // Wait one microtask so the shell's Round mount effect begins speaking mixed-set's own
      // instruction before awaiting speechSettled.
      await Promise.resolve();
      await speechSettled(kit);
      if (active && !kit.scope.disposed) setIntroSettled(true);
    })();
    return () => {
      active = false;
    };
  }, [kit, picked]);

  const handleSubComplete = useCallback(
    (activityId: string, mistakes: number, hintsUsed: number) => {
      if (picked === null) return;
      totalMistakes.current += mistakes;
      totalHints.current += hintsUsed;
      recordPracticeDay(activityId);
      setResting(true);

      const finishStep = async (): Promise<void> => {
        await speechSettled(kit);
        if (kit.scope.disposed) return;
        const nextSlot = slot + 1;
        if (nextSlot >= picked.length) {
          kit.roundComplete({ mistakes: totalMistakes.current, hintsUsed: totalHints.current });
        } else {
          setResting(false);
          setSlot(nextSlot);
        }
      };

      kit.scope.setTimeout(() => void finishStep(), BETWEEN_ROUNDS_MS);
    },
    [kit, picked, recordPracticeDay, slot],
  );

  if (picked === null) {
    return (
      <div className='ms-empty' data-mixed-ready='false'>
        <div className='ms-card'>
          <output className='ms-message'>{t(strings.playThreeFirst)}</output>
          <button
            type='button'
            className='dp-btn'
            data-mixed-back='true'
            onClick={() => void navigate({ to: AREA_PATH('early-learning') })}
          >
            {t(controls.goBack)}
          </button>
        </div>
      </div>
    );
  }

  const active = picked[slot];
  if (active === undefined) return null;

  return (
    <div
      className='ms-stage'
      data-mixed-ready='true'
      data-mixed-intro-settled={introSettled}
      data-mixed-slot={slot}
      data-sub-activity={active.id}
    >
      <ol className='ms-bar' aria-label={t(strings.setProgressLabel)}>
        {picked.map((def, index) => {
          const state = index < slot ? 'done' : index === slot ? 'current' : 'upcoming';
          return (
            <li key={def.id} className='ms-pill' data-state={state} data-mixed-item={def.id}>
              <img className='ms-pill-icon' src={activityIconUrl(def.icon)} alt='' draggable={false} />
              <span>{t(def.title)}</span>
            </li>
          );
        })}
      </ol>
      <div
        className='ms-sub-stage'
        inert={resting}
        data-mixed-resting={resting}
        data-extra-clicks-exempt={isExemptFromExtraClicks(active) ? 'true' : undefined}
      >
        {introSettled && (
          <WithActivityState key={`${active.id}-${String(slot)}`} definition={active}>
            {(subState) => (
              <MixedSubRound
                definition={active}
                lookBand={band}
                slot={slot}
                seed={level.seed}
                parentKit={kit}
                subState={subState}
                onSubComplete={handleSubComplete}
              />
            )}
          </WithActivityState>
        )}
      </div>
    </div>
  );
}

interface MixedSubRoundProps {
  readonly definition: RoundsActivity;
  readonly lookBand: LookBand;
  readonly slot: number;
  readonly seed: number;
  readonly parentKit: ActivityKit;
  readonly subState: KitState<unknown> | null;
  readonly onSubComplete: (activityId: string, mistakes: number, hintsUsed: number) => void;
}

function MixedSubRound({ definition, lookBand, slot, seed, parentKit, subState, onSubComplete }: MixedSubRoundProps) {
  const { progress } = useProgress();
  const { settings } = useSettings();
  const [attempt, setAttempt] = useState(0);
  const loadKey = `${definition.id}-${String(attempt)}`;
  const [loaded, setLoaded] = useState<
    | { readonly key: string; readonly status: 'ready'; readonly component: SubComponent }
    | { readonly key: string; readonly status: 'failed' }
    | null
  >(null);

  useEffect(() => {
    let active = true;
    async function loadComponent(): Promise<void> {
      try {
        const module = await withDeadline(
          definition.load(),
          ACTIVITY_LOAD_DEADLINE_MS,
          systemScheduler(),
          `Loading mixed set game ${definition.id}`,
        );
        if (active) setLoaded({ key: loadKey, status: 'ready', component: asSubComponent(module.default) });
      } catch {
        if (active) setLoaded({ key: loadKey, status: 'failed' });
      }
    }
    void loadComponent();
    return () => {
      active = false;
    };
  }, [definition, loadKey]);

  const setup = useMemo(
    () => mixedRoundSetup(definition, lookBand, settings.reach, progress, seed, slot),
    [definition, lookBand, settings.reach, progress, seed, slot],
  );

  const subLevel = useMemo(
    () => definition.generateLevel(setup.seed, setup.difficulty, setup.contentBand, setup.lookBand),
    [definition, setup],
  );

  if (loaded === null || loaded.key !== loadKey) return null;

  if (loaded.status === 'failed') {
    return (
      <div className='ms-empty'>
        <div className='ms-card'>
          <p className='ms-message'>{t(strings.loadFailed)}</p>
          <button type='button' className='dp-btn' onClick={() => setAttempt((n) => n + 1)}>
            {t(strings.tryAgain)}
          </button>
        </div>
      </div>
    );
  }

  return (
    <MixedSubRoundPlayer
      definition={definition}
      component={loaded.component}
      level={subLevel}
      lookBand={lookBand}
      contentBand={setup.contentBand}
      slot={slot}
      parentKit={parentKit}
      subState={subState}
      onSubComplete={onSubComplete}
    />
  );
}

interface MixedSubRoundPlayerProps {
  readonly definition: RoundsActivity;
  readonly component: SubComponent;
  readonly level: unknown;
  readonly lookBand: LookBand;
  readonly contentBand: ContentBand;
  readonly slot: number;
  readonly parentKit: ActivityKit;
  readonly subState: KitState<unknown> | null;
  readonly onSubComplete: (activityId: string, mistakes: number, hintsUsed: number) => void;
}

function MixedSubRoundPlayer({
  definition,
  component,
  level,
  lookBand,
  contentBand,
  slot,
  parentKit,
  subState,
  onSubComplete,
}: MixedSubRoundPlayerProps) {
  const scope = useScope();
  const [tally] = useState(createTally);
  const [rest] = useState(createRestGate);
  const instructionChanged = useRef(false);
  const [liveValues] = useState(() =>
    createLiveSubValues({ state: subState, reducedMotion: parentKit.reducedMotion, pictures: parentKit.pictures }),
  );
  liveValues.sync({ state: subState, reducedMotion: parentKit.reducedMotion, pictures: parentKit.pictures });

  const host = useMemo<KitHost>(
    () => ({
      audio: {
        speak: (handle) => parentKit.speak(handle),
        speakSequence: (handles, opts) => parentKit.speakSequence(handles, opts?.onStart),
        speakLabel: (label) => parentKit.speakLabel(label),
        cancelSpeech: () => undefined,
        play: (name) => parentKit.play(name),
        startContinuous: (name) => parentKit.startSound(name),
        ...(parentKit.resolveLine === undefined ? {} : { resolveLine: parentKit.resolveLine }),
        get isSpeaking() {
          return isKitSpeaking(parentKit);
        },
        onSpeakingChange: (listener) => onKitSpeakingChange(parentKit, listener),
        speechSettled: () => speechSettled(parentKit),
      },
      clock: parentKit.clock,
      activityId: definition.id,
      onInstruction(handles: readonly SpokenHandle[], speak: boolean, shown: readonly StringHandle[]) {
        instructionChanged.current = true;
        parentKit.setInstruction(handles, { speak, shown });
      },
      onFeedback(kind: 'correct' | 'wrong', options: FeedbackOptions) {
        if (kind === 'correct') parentKit.feedback.correct(options);
        else parentKit.feedback.wrong(options);
      },
    }),
    [definition.id, parentKit],
  );

  const subKit = useMemo(
    () =>
      buildSubKit(
        {
          lookBand,
          contentBand,
          scope,
          host,
          tally,
          rest,
          onRoundComplete: (outcome) => onSubComplete(definition.id, outcome.mistakes, outcome.hintsUsed),
          onStepSolved: () => undefined,
          onCheckpoint: () => parentKit.checkpoint(),
          onHoldCheckpoint: () => parentKit.holdCheckpoint(),
        },
        liveValues.read,
      ),
    [contentBand, definition.id, host, liveValues.read, lookBand, onSubComplete, parentKit, rest, scope, tally],
  );

  useEffect(() => {
    if (!instructionChanged.current) {
      parentKit.setInstruction(definition.instruction);
    }
  }, [definition.instruction, parentKit]);

  return createElement(component, {
    level,
    band: lookBand,
    contentBand,
    kit: subKit,
    round: slot,
  });
}
