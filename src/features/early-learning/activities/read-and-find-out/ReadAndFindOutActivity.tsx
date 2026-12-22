import { useEffect, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import { ANSWER, type AnswerKey, type ReadLevel } from './level.ts';
import './readAndFindOut.css';
import { strings } from './strings.ts';

/**
 * A short story and one question about it, with three answers. The child reads by themselves,
 * and a button reads the story aloud. Once the answer is found, or the tries run out, the
 * reason shows and is said. The child moves on when ready, so there is time to read it.
 */
export default function ReadAndFindOutActivity({ level, kit }: ActivityProps<ReadLevel>) {
  const id = level.passage;
  const story = [strings[`${id}-1`], strings[`${id}-2`], strings[`${id}-3`]];
  const question = strings[`${id}-q`];
  const why = strings[`${id}-why`];
  const [reading, setReading] = useState<number | null>(null);
  const round = useChoiceRound<AnswerKey>(kit, {
    choices: level.order.length,
    answer: ANSWER,
    onRight: [why],
    explain: [[why]],
    childMovesOn: true,
  });

  useEffect(() => {
    kit.setInstruction([strings.instruction, question]);
  }, [kit, question]);

  return (
    <div className='rf-stage'>
      <div className='rf-story'>
        <button
          type='button'
          className='rf-button'
          data-action='read'
          onClick={() => void kit.speakSequence(story, setReading)}
        >
          {t(strings.readAloud)}
        </button>
        <section aria-label={t(strings.story)}>
          {story.map((sentence, index) => (
            <p key={sentence.id} data-lit={reading === index}>
              {t(sentence)}
            </p>
          ))}
        </section>
      </div>
      <ChoiceRow
        kind='sentence'
        label={t(strings.answers)}
        items={level.order.map((key) => ({ key, content: t(strings[`${id}-${key}`]), say: [strings[`${id}-${key}`]] }))}
        round={round}
        kit={kit}
      />
      <div className='rf-after'>
        {(round.answered || round.hinted) && (
          <p className='rf-why' data-lit={round.explaining === 0}>
            {t(why)}
          </p>
        )}
        {round.answered && (
          <button
            type='button'
            className='rf-button'
            data-action='next'
            onClick={() => kit.roundComplete({ choices: level.order.length })}
          >
            {t(strings.next)}
          </button>
        )}
      </div>
    </div>
  );
}
