import { useState } from 'react';
import {
  createFindTheSlipState,
  pickSlipFix,
  pickSlipStep,
  type FindTheSlipPuzzle,
  type FindTheSlipState,
  type SlipCharacterId,
} from '../../core/activityKit/deeper/findTheSlip.ts';
import type { SpokenHandle } from '../../core/strings/defineStrings.ts';
import { feedback } from '../../core/strings/shared/index.ts';
import type { FeedbackSpot } from '../kit.ts';
import type { DeeperKit } from './deeperKit.ts';
import { strings } from './strings.ts';

const COMPLETE_PAUSE_MS = 1200;

function isSingleSpoken(value: SpokenHandle | readonly SpokenHandle[]): value is SpokenHandle {
  return !Array.isArray(value);
}

function asSequence(value: SpokenHandle | readonly SpokenHandle[]): readonly SpokenHandle[] {
  return isSingleSpoken(value) ? [value] : value;
}

export const CHARACTER_THANKS: Readonly<Record<SlipCharacterId, SpokenHandle>> = {
  fox: strings.thanksFox,
  owl: strings.thanksOwl,
  otter: strings.thanksOtter,
  bear: strings.thanksBear,
};

export interface UseFindTheSlipOptions<SM, FM> {
  readonly puzzle: FindTheSlipPuzzle<SM, FM>;
  /** Spoken explanation when the child fixes the slip (played before the character's thanks). */
  readonly onFixedSay?: SpokenHandle | readonly SpokenHandle[];
  /** Optional custom line spoken when the slip step is spotted. */
  readonly onSlipFoundSay?: SpokenHandle | readonly SpokenHandle[];
  /** Optional spoken line when the child picks a step that is not the slip. */
  readonly onNotSlipSay?: (stepId: string) => SpokenHandle | readonly SpokenHandle[] | undefined;
  /** Optional spoken line when the child picks a fix that does not fit. */
  readonly onNotFixSay?: (choiceId: string) => SpokenHandle | readonly SpokenHandle[] | undefined;
  /** Optional override when fixed (defaults to calling `kit.roundComplete()`). */
  readonly onComplete?: () => void;
}

export interface FindTheSlipController {
  readonly state: FindTheSlipState;
  readonly chooseStep: (stepId: string, at?: FeedbackSpot) => void;
  readonly chooseFix: (choiceId: string, at?: FeedbackSpot) => void;
}

/**
 * Connects the pure two-phase Find the slip state machine to an ActivityKit:
 * 1) spot the one slip in the character's worked example
 * 2) pick the fix, hear the explanation and the character's warm thanks.
 */
export function useFindTheSlip<SM, FM>(kit: DeeperKit, options: UseFindTheSlipOptions<SM, FM>): FindTheSlipController {
  const [state, setState] = useState<FindTheSlipState>(createFindTheSlipState);

  function chooseStep(stepId: string, at?: FeedbackSpot): void {
    const outcome = pickSlipStep(state, options.puzzle, stepId);
    if (outcome.result === 'ignored') return;
    setState(outcome.state);
    if (outcome.result === 'found-slip') {
      kit.feedback.correct({ at });
      const line = options.onSlipFoundSay === undefined ? [strings.stepHasSlip] : asSequence(options.onSlipFoundSay);
      kit.setInstruction(line);
      return;
    }
    const nudge = options.onNotSlipSay?.(stepId);
    if (outcome.result === 'hint') {
      kit.feedback.wrong({ at });
      kit.hint(feedback.hereItIs);
    } else if (nudge !== undefined) {
      kit.feedback.wrong({ at });
      void kit.speakSequence(asSequence(nudge));
    } else {
      kit.feedback.wrong({ at, say: strings.notTheSlip });
    }
  }

  function chooseFix(choiceId: string, at?: FeedbackSpot): void {
    const outcome = pickSlipFix(state, options.puzzle, choiceId);
    if (outcome.result === 'ignored') return;
    setState(outcome.state);
    if (outcome.result === 'fixed') {
      kit.feedback.correct({ at });
      const thanks = CHARACTER_THANKS[options.puzzle.character];
      const spoken = options.onFixedSay === undefined ? [thanks] : [...asSequence(options.onFixedSay), thanks];
      void kit.speakSequence(spoken);
      if (options.onComplete !== undefined) {
        options.onComplete();
      } else {
        kit.scope.setTimeout(() => kit.roundComplete(), COMPLETE_PAUSE_MS);
      }
      return;
    }
    const nudge = options.onNotFixSay?.(choiceId);
    if (outcome.result === 'hint') {
      kit.feedback.wrong({ at });
      kit.hint(feedback.hereItIs);
    } else if (nudge !== undefined) {
      kit.feedback.wrong({ at });
      void kit.speakSequence(asSequence(nudge));
    } else {
      kit.feedback.wrong({ at, say: feedback.tryAnother });
    }
  }

  return { state, chooseStep, chooseFix };
}
