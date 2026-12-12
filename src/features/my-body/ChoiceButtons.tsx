import type { CSSProperties, ReactNode } from 'react';
import type { ActivityKit } from '../../activityShell/kit.ts';
import type { SpokenHandle } from '../../core/strings/defineStrings.ts';
import { useChoiceRound } from '../early-learning/reading/useChoiceRound.ts';
import { useRoundInstruction } from '../early-learning/reading/useRoundInstruction.ts';

/**
 * One pick-the-picture round. The instruction is the spoken prompt. Each picture says its name
 * under the pointer, a wrong pick steps back, and the right pick ends the round.
 */
export interface RoundChoice<K extends string> {
  readonly id: K;
  /** The button's accessible name. */
  readonly name: string;
  /** Said when the pointer rests on the choice, and after it is picked. */
  readonly say: SpokenHandle;
  readonly picture: ReactNode;
}

export function PictureRound<K extends string>({
  prompt,
  answer,
  choices,
  kit,
  label,
  cue,
}: {
  prompt: SpokenHandle;
  answer: K;
  choices: readonly RoundChoice<K>[];
  kit: ActivityKit;
  /** The group's accessible name. */
  label: string;
  cue?: ReactNode;
}) {
  const byId = new Map(choices.map((choice) => [choice.id, choice]));
  const answerChoice = byId.get(answer);
  useRoundInstruction(kit, [prompt]);
  const round = useChoiceRound(kit, answer, {
    onRight: answerChoice === undefined ? [] : [answerChoice.say],
    onWrong: (id) => {
      const choice = byId.get(id);
      return choice === undefined ? [] : [choice.say];
    },
  });
  return (
    <div className='mb-stage' data-answer={answer}>
      {cue !== undefined && (
        <div className='mb-cue' aria-hidden='true'>
          {cue}
        </div>
      )}
      <fieldset className='mb-choices' aria-label={label} style={{ '--mb-count': choices.length } as CSSProperties}>
        {choices.map((choice) => {
          const tried = round.tried.has(choice.id);
          const isAnswer = round.answered && choice.id === answer;
          return (
            <button
              key={choice.id}
              type='button'
              className='mb-choice'
              data-choice={choice.id}
              data-tried={tried}
              data-answer={isAnswer}
              data-hint={round.hinted && choice.id === answer}
              disabled={tried || (round.answered && !isAnswer)}
              aria-label={choice.name}
              onPointerEnter={() => void kit.speak(choice.say)}
              onFocus={() => void kit.speak(choice.say)}
              onClick={(event) => round.choose(choice.id, event.currentTarget)}
            >
              {choice.picture}
            </button>
          );
        })}
      </fieldset>
    </div>
  );
}
