import { useState, type MouseEvent } from 'react';
import type { ActivityKit } from '../../../activityShell/kit.ts';
import type { SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { strings as feedback } from '../../../core/strings/shared/feedback.ts';
import { ANSWER_PAUSE_MS, TRIES_BEFORE_HINT } from './rules.ts';

type RoundKit = Pick<ActivityKit<unknown>, 'feedback' | 'hint' | 'speakSequence' | 'scope' | 'roundComplete'>;

export interface ChoiceRoundOptions<K> {
  readonly answer: K;
  /** What to say when the child picks the answer, such as the letter and its sound. */
  readonly onRight: readonly SpokenHandle[];
  /** What to say before "Try another one." after a wrong pick, such as the name of what was picked. */
  readonly onWrong?: (choice: K) => readonly SpokenHandle[];
}

/** What every choice button carries, whatever it shows. Spread it on the button. */
interface ChoiceButtonProps {
  readonly 'data-tried': boolean;
  readonly 'data-answer': boolean;
  readonly 'data-hint': boolean;
  readonly disabled: boolean;
  readonly onClick: (event: MouseEvent<HTMLElement>) => void;
}

export interface ChoiceRound<K> {
  readonly answered: boolean;
  /** True once the right answer stands out. */
  readonly hinted: boolean;
  readonly choose: (choice: K, element: HTMLElement) => void;
  readonly button: (choice: K) => ChoiceButtonProps;
}

/**
 * One round of "pick the right one". The right answer gets the kit's check mark and ends the
 * round after a pause. A wrong pick is set aside with the kit's neutral nudge and the round goes
 * on. After TRIES_BEFORE_HINT wrong picks the answer stands out, and the kit counts a hint.
 */
export function useChoiceRound<K>(kit: RoundKit, options: ChoiceRoundOptions<K>): ChoiceRound<K> {
  const [tried, setTried] = useState<ReadonlySet<K>>(() => new Set());
  const [answered, setAnswered] = useState(false);
  const { answer } = options;
  const hinted = !answered && tried.size >= TRIES_BEFORE_HINT;

  function choose(choice: K, element: HTMLElement): void {
    if (answered || tried.has(choice)) return;
    if (choice === answer) {
      setAnswered(true);
      kit.feedback.correct({ at: element });
      void kit.speakSequence(options.onRight);
      kit.scope.setTimeout(() => kit.roundComplete(), ANSWER_PAUSE_MS);
      return;
    }
    const next = new Set(tried).add(choice);
    setTried(next);
    // The last try brings the hint, which speaks for itself. Before it, say what was picked, if
    // the activity names its choices, and move on.
    if (next.size === TRIES_BEFORE_HINT) {
      kit.feedback.wrong({ at: element });
      kit.hint(feedback.hereItIs);
      return;
    }
    const named = options.onWrong?.(choice) ?? [];
    if (named.length === 0) {
      kit.feedback.wrong({ at: element, say: feedback.tryAnother });
    } else {
      kit.feedback.wrong({ at: element });
      void kit.speakSequence([...named, feedback.tryAnother]);
    }
  }

  function button(choice: K): ChoiceButtonProps {
    const isTried = tried.has(choice);
    const isAnswer = answered && choice === answer;
    return {
      'data-tried': isTried,
      'data-answer': isAnswer,
      'data-hint': hinted && choice === answer,
      disabled: isTried || (answered && !isAnswer),
      onClick: (event) => choose(choice, event.currentTarget),
    };
  }

  return { answered, hinted, choose, button };
}
