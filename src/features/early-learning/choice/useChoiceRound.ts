import { useState, type MouseEvent } from 'react';
import type { ActivityKit } from '../../../activityShell/kit.ts';
import type { SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { strings as feedback } from '../../../core/strings/shared/feedback.ts';
import { missLine } from '../missLine.ts';
import { ANSWER_PAUSE_MS, triesBeforeHint } from './rules.ts';

/** One step of an explanation: what to say while the stage points at one thing. */
export type ExplainStep = readonly SpokenHandle[];

type RoundKit = Pick<ActivityKit<unknown>, 'feedback' | 'hint' | 'speakSequence' | 'scope' | 'roundComplete'>;

export interface ChoiceRoundOptions<K> {
  readonly answer: K;
  /** How many answers the round offers. Two make it a coin toss, which the difficulty model weighs. */
  readonly choices: number;
  /** What to say when the child picks the answer, such as the letter and its sound. */
  readonly onRight: readonly SpokenHandle[];
  /** The name of a wrong pick, for a choice whose button does not give one or says something else. */
  readonly onWrong?: (choice: K) => readonly SpokenHandle[];
  /**
   * Why the answer is the answer, said after "Here it is." once the tries run out, such as
   * counting the flowers one by one. The child may tap the answer at any point, which ends it.
   * Empty when seeing the answer is all there is to it.
   */
  readonly explain: readonly ExplainStep[];
  /**
   * The child says when the round ends, such as after reading why the answer is right. The
   * activity then calls `kit.roundComplete` itself, with the same `choices`.
   */
  readonly childMovesOn?: boolean;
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
  /** True during the pause between answering right and moving to the next round. */
  readonly resting: boolean;
  /** True once the right answer stands out. */
  readonly hinted: boolean;
  /** The index of the step being explained, or null when none is. */
  readonly explaining: number | null;
  readonly choose: (choice: K, element: HTMLElement, name?: readonly SpokenHandle[]) => void;
  /** `name` is what the button says when pointed at, said again after a wrong pick. */
  readonly button: (choice: K, name?: readonly SpokenHandle[]) => ChoiceButtonProps;
}

/**
 * One round of "pick the right one". The right answer gets the kit's check mark and ends the
 * round after a pause. A wrong pick is set aside with the kit's neutral nudge and the round goes
 * on. Once the tries run out, after TRIES_BEFORE_HINT wrong picks or when only the answer is
 * left, the answer stands out, the kit counts a hint, and the explanation is said.
 */
export function useChoiceRound<K>(kit: RoundKit, options: ChoiceRoundOptions<K>): ChoiceRound<K> {
  const [tried, setTried] = useState<ReadonlySet<K>>(() => new Set());
  const [answered, setAnswered] = useState(false);
  const [explaining, setExplaining] = useState<number | null>(null);
  const { answer, choices } = options;
  const tries = triesBeforeHint(choices);
  const hinted = !answered && tried.size >= tries;

  function choose(choice: K, element: HTMLElement, name: readonly SpokenHandle[] = []): void {
    if (answered || tried.has(choice)) return;
    if (choice === answer) {
      setAnswered(true);
      setExplaining(null);
      kit.feedback.correct({ at: element });
      void kit.speakSequence(options.onRight);
      if (options.childMovesOn !== true) kit.scope.setTimeout(() => kit.roundComplete({ choices }), ANSWER_PAUSE_MS);
      return;
    }
    const next = new Set(tried).add(choice);
    setTried(next);
    kit.feedback.wrong({ at: element });
    if (next.size !== tries) {
      void kit.speakSequence(missLine(options.onWrong?.(choice) ?? name, false));
      return;
    }
    // The last try goes straight to the answer and why, all in one line so nothing cuts it off.
    kit.hint();
    // Which step each string belongs to. "Here it is." comes first and belongs to none.
    const stepOf = [null, ...options.explain.flatMap((step, index) => step.map(() => index))];
    void kit.speakSequence([feedback.hereItIs, ...options.explain.flat()], (index) =>
      setExplaining(stepOf[index] ?? null),
    );
  }

  function button(choice: K, name?: readonly SpokenHandle[]): ChoiceButtonProps {
    const isTried = tried.has(choice);
    const isAnswer = answered && choice === answer;
    return {
      'data-tried': isTried,
      'data-answer': isAnswer,
      'data-hint': hinted && choice === answer,
      disabled: isTried || (answered && !isAnswer),
      onClick: (event) => choose(choice, event.currentTarget, name),
    };
  }

  return { answered, resting: answered && options.childMovesOn !== true, hinted, explaining, choose, button };
}
