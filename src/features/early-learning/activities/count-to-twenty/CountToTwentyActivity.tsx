import { useEffect } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t } from '../../../../core/strings/defineStrings.ts';
import { feedback, numberHandle } from '../../../../core/strings/shared/index.ts';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import { numberItems } from '../../math/numberItems.ts';
import { useSpeakHighlight } from '../../useSpeakHighlight.ts';
import './countToTwenty.css';
import type { CountToTwentyLevel } from './level.ts';
import { strings } from './strings.ts';

/**
 * Count to twenty: a stepping-stone track of consecutive numbers (including zero) with one blank
 * stone. Tapping "Count along" reads the track aloud and highlights each stone in turn.
 */
export default function CountToTwentyActivity({ level, kit }: ActivityProps<CountToTwentyLevel>) {
  const chant = useSpeakHighlight(kit);
  const explainSteps = level.track.slice(0, level.missingIndex + 1).map((value) => [numberHandle(value)]);
  const round = useChoiceRound<number>(kit, {
    choices: level.choices.length,
    answer: level.answer,
    onRight: [numberHandle(level.answer), feedback.thatsIt],
    explain: explainSteps,
  });

  useEffect(() => {
    kit.setInstruction([level.direction === 'up' ? strings.instruction : strings.instructionDown]);
  }, [kit, level.direction]);

  function countAlong(): void {
    if (round.answered) return;
    const sequence = level.track.map((value, index) =>
      index === level.missingIndex ? strings.whatGoesHere : numberHandle(value),
    );
    void chant.speak(sequence, (index) => index);
  }

  const litIndex = round.explaining ?? chant.active;

  return (
    <div
      className='ct-stage'
      data-direction={level.direction}
      data-count={level.track.length}
      data-resting={round.resting}
    >
      <div className='ct-board'>
        <button type='button' className='ct-chant-btn' data-action='count-along' onClick={countAlong}>
          <Emoji id='speaker' className='ct-chant-icon' decorative />
          <span>{t(strings.countAlong)}</span>
        </button>

        <ol className='ct-track' aria-label={t(strings.trackLabel)}>
          {level.track.map((value, index) => {
            const missing = index === level.missingIndex;
            const revealed = missing && round.answered;
            const lit = litIndex === index;
            if (missing && !revealed) {
              return (
                <li
                  key={`slot-${String(index)}`}
                  className='ct-stone ct-blank'
                  data-missing='true'
                  data-lit={lit}
                  aria-label={t(strings.missingSpot)}
                >
                  <span aria-hidden='true'>{t(strings.blankMark)}</span>
                </li>
              );
            }
            return (
              <li key={`slot-${String(index)}`} className='ct-stone-wrap'>
                <button
                  type='button'
                  className='ct-stone'
                  data-stone={value}
                  data-filled={revealed ? 'true' : undefined}
                  data-lit={lit}
                  onClick={() => {
                    kit.play('tap');
                    void kit.speak(numberHandle(value));
                  }}
                >
                  {t(numberHandle(value))}
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      <ChoiceRow
        kind='number'
        label={t(strings.choicesLabel)}
        items={numberItems(level.choices)}
        round={round}
        kit={kit}
      />
    </div>
  );
}
