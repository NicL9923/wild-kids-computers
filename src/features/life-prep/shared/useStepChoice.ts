import { useState, type MouseEvent } from 'react';
import type { ActivityKit } from '../../../activityShell/kit.ts';
import type { SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { strings as shared } from './strings.ts';

type ChoiceKit = Pick<ActivityKit<unknown>, 'feedback' | 'hint' | 'speakSequence' | 'speak'>;

export interface StepChoiceOptions<K> {
  readonly answer: K;
  readonly choiceCount: number;
  readonly onRight: readonly SpokenHandle[];
  readonly onHint?: readonly SpokenHandle[];
  /** Returns a short spoken teaching explanation for a specific wrong pick. */
  readonly whyWrong?: (choice: K) => SpokenHandle;
}

interface StepChoiceButtonProps {
  readonly 'data-tried': boolean;
  readonly 'data-answer': boolean;
  readonly 'data-hint': boolean;
  readonly disabled: boolean;
  readonly onClick: (event: MouseEvent<HTMLElement>) => void;
}

export interface StepChoiceState<K> {
  readonly answered: boolean;
  readonly hinted: boolean;
  readonly tried: ReadonlySet<K>;
  readonly lastWhy: SpokenHandle | null;
  readonly choose: (choice: K, element: HTMLElement) => void;
  readonly buttonProps: (choice: K) => StepChoiceButtonProps;
}

/**
 * Pick-one interaction for a Life prep step:
 * - Every wrong pick speaks a short teaching `why` and steps back with a neutral nudge.
 * - After two misses (or one miss with two options), the right answer lights up and counts a hint.
 * - Once answered, the teen reads the takeaway and official source, then taps Continue or Next.
 */
export function useStepChoice<K>(kit: ChoiceKit, options: StepChoiceOptions<K>): StepChoiceState<K> {
  const [tried, setTried] = useState<ReadonlySet<K>>(() => new Set());
  const [answered, setAnswered] = useState(false);
  const [lastWhy, setLastWhy] = useState<SpokenHandle | null>(null);

  const triesBeforeHint = options.choiceCount <= 2 ? 1 : 2;
  const hinted = !answered && tried.size >= triesBeforeHint;

  function choose(choice: K, element: HTMLElement): void {
    if (answered || tried.has(choice)) return;
    if (choice === options.answer) {
      setAnswered(true);
      setLastWhy(null);
      kit.feedback.correct({ at: element });
      if (options.onRight.length > 0) void kit.speakSequence(options.onRight);
      return;
    }
    const next = new Set(tried).add(choice);
    setTried(next);
    const why = options.whyWrong?.(choice) ?? shared.tryAnother;
    setLastWhy(why);
    kit.feedback.wrong({ at: element });
    if (next.size >= triesBeforeHint) {
      kit.hint();
      const hintTail = options.onHint && options.onHint.length > 0 ? options.onHint : [shared.hereItIs];
      const sequence = hintTail.includes(why) ? hintTail : [why, ...hintTail];
      void kit.speakSequence(sequence);
    } else {
      void kit.speak(why);
    }
  }

  function buttonProps(choice: K): StepChoiceButtonProps {
    const isTried = tried.has(choice);
    const isAnswer = answered && choice === options.answer;
    return {
      'data-tried': isTried,
      'data-answer': isAnswer,
      'data-hint': hinted && choice === options.answer,
      disabled: isTried || (answered && !isAnswer),
      onClick: (event) => choose(choice, event.currentTarget),
    };
  }

  return { answered, hinted, tried, lastWhy, choose, buttonProps };
}
