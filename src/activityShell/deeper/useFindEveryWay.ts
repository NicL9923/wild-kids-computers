import { useState } from 'react';
import {
  checkDone,
  createFindEveryWayState,
  tryWay,
  type FindEveryWayState,
} from '../../core/activityKit/deeper/findEveryWay.ts';
import type { SpokenHandle } from '../../core/strings/defineStrings.ts';
import { feedback } from '../../core/strings/shared/index.ts';
import type { FeedbackSpot } from '../kit.ts';
import type { DeeperKit } from './deeperKit.ts';
import { strings } from './strings.ts';

const COMPLETE_PAUSE_MS = 1000;

function isSingleSpoken(value: SpokenHandle | readonly SpokenHandle[]): value is SpokenHandle {
  return !Array.isArray(value);
}

function toSpokenList(value: SpokenHandle | readonly SpokenHandle[]): readonly SpokenHandle[] {
  return isSingleSpoken(value) ? [value] : value;
}

export interface UseFindEveryWayOptions<Id extends string = string> {
  readonly expectedIds: readonly Id[];
  /** Optional custom spoken hint for a specific missed way (never a remaining count). */
  readonly hintFor?: (missingId: string) => SpokenHandle | readonly SpokenHandle[];
  /** Optional spoken line when a valid way is found. */
  readonly onFoundSay?: (id: Id) => SpokenHandle | readonly SpokenHandle[];
  /** Optional spoken line when a choice is not a valid way. */
  readonly onInvalidSay?: (id: Id) => SpokenHandle | readonly SpokenHandle[];
  /** Optional override when completed (defaults to calling `kit.roundComplete()`). */
  readonly onComplete?: () => void;
}

export interface FindEveryWayController<Id extends string = string> {
  readonly state: FindEveryWayState;
  readonly hintLine: readonly SpokenHandle[] | null;
  readonly submitWay: (id: Id, at?: FeedbackSpot) => 'found' | 'already-found' | 'not-valid' | 'already-complete';
  readonly pressDone: (at?: FeedbackSpot) => void;
}

/**
 * Connects the pure Find every way state machine to an ActivityKit: gentle speech and feedback
 * marks, never showing a score or count of what is left.
 */
export function useFindEveryWay<Id extends string = string>(
  kit: DeeperKit,
  options: UseFindEveryWayOptions<Id>,
): FindEveryWayController<Id> {
  const [state, setState] = useState<FindEveryWayState>(() => createFindEveryWayState(options.expectedIds));
  const [hintLine, setHintLine] = useState<readonly SpokenHandle[] | null>(null);

  function submitWay(id: Id, at?: FeedbackSpot): 'found' | 'already-found' | 'not-valid' | 'already-complete' {
    const outcome = tryWay(state, id);
    if (outcome.result === 'already-complete') return 'already-complete';
    if (outcome.result === 'already-found') {
      kit.play('tap');
      void kit.speak(strings.alreadyFound);
      return 'already-found';
    }
    if (outcome.result === 'not-valid') {
      const say = options.onInvalidSay?.(id);
      if (say === undefined) {
        kit.feedback.wrong({ at, say: feedback.tryAnother });
      } else {
        kit.feedback.wrong({ at });
        void kit.speakSequence(toSpokenList(say));
      }
      return 'not-valid';
    }
    setState(outcome.state);
    if (outcome.state.hintedId === null) setHintLine(null);
    kit.feedback.correct({ at });
    const say = options.onFoundSay?.(id);
    if (say !== undefined) void kit.speakSequence(toSpokenList(say));
    else void kit.speak(feedback.thatsIt);
    return 'found';
  }

  function pressDone(at?: FeedbackSpot): void {
    const outcome = checkDone(state);
    setState(outcome.state);
    if (outcome.result === 'complete') {
      setHintLine(null);
      kit.feedback.correct({ at, say: feedback.youDidIt });
      if (options.onComplete !== undefined) {
        options.onComplete();
      } else {
        kit.scope.setTimeout(() => kit.roundComplete(), COMPLETE_PAUSE_MS);
      }
      return;
    }

    const custom = options.hintFor?.(outcome.missingId);
    const spoken: readonly SpokenHandle[] =
      outcome.result === 'reveal'
        ? [strings.tryGlowing]
        : custom === undefined
          ? [strings.stillAnother]
          : toSpokenList(custom);
    setHintLine(spoken);
    kit.hint();
    void kit.speakSequence(spoken);
  }

  return { state, hintLine, submitWay, pressDone };
}
