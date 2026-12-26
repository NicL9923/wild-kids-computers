import { useEffect } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { feedback, numberHandle } from '../../../../core/strings/shared/index.ts';
import '../../choice/choice.css';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import '../../math/line.css';
import { LineArt, percentAlong, spacingOf } from '../../math/LineArt.tsx';
import '../../math/math.css';
import { strings as math } from '../../math/strings.ts';
import { strings as line } from '../number-line/strings.ts';
import { decimalDigits, MARKS, walkTo, type DecimalLevel, type Mark } from './level.ts';
import { strings } from './strings.ts';

/** A number said digit by digit after the point: "zero point four seven". */
function speech(value: number, places: 1 | 2): SpokenHandle[] {
  const { whole, digits } = decimalDigits(value, places);
  return [numberHandle(whole), strings.point, ...digits.map(numberHandle)];
}

const written = (value: number, places: 1 | 2) => speech(value, places).map(t).join('');

/**
 * A number line in tenths or hundredths. The child names the number the arrow points to, or
 * clicks the mark for a number. After two wrong tries the marks are counted from the nearest
 * written one.
 */
export default function DecimalsOnTheLineActivity({ level, kit }: ActivityProps<DecimalLevel>) {
  const { mode, places, marks, target, answer } = level;
  const reading = mode === 'read';

  const walk = walkTo(level);
  const each = places === 1 ? strings.eachTenth : strings.eachHundredth;
  const round = useChoiceRound(kit, {
    choices: reading ? level.choices.length : marks.filter((mark) => !mark.labeled).length,
    answer: reading ? answer : target,
    onRight: [...speech(answer, places), feedback.thatsIt],
    onWrong: (choice) => {
      if (reading) return speech(choice, places);
      const mark = marks.find((item) => item.index === choice);
      return mark === undefined ? [] : speech(mark.value, places);
    },
    explain: [[each], ...walk.map((mark) => speech(mark.value, places))],
  });

  useEffect(() => {
    kit.setInstruction(reading ? [strings.atArrow] : [strings.findMark, ...speech(answer, places)]);
  }, [kit, reading, answer, places]);

  // The first step says what a mark is worth; the rest count the marks.
  const litIndex = round.explaining === null ? null : (walk[round.explaining - 1]?.index ?? null);

  /** "3 marks after 0.2": where a mark is, without its own number. */
  const placeName = (mark: Mark) => {
    const [from] = marks
      .filter((other) => other.labeled)
      .toSorted((a, b) => Math.abs(a.index - mark.index) - Math.abs(b.index - mark.index));
    if (from === undefined) return '';
    const distance = Math.abs(mark.index - from.index);
    const after = from.index < mark.index;
    const words = after
      ? distance === 1
        ? line.markAfter
        : line.marksAfter
      : distance === 1
        ? line.markBefore
        : line.marksBefore;
    return [t(numberHandle(distance)), t(words), written(from.value, places)].join(' ');
  };

  return (
    <div className='math-stage line-stage' data-mode={mode}>
      <div className='math-board'>
        <div className='line-area'>
          {!reading && (
            <button
              type='button'
              className='line-number'
              onClick={() => void kit.speakSequence(speech(answer, places))}
            >
              {written(answer, places)}
            </button>
          )}
          <div className='line-board'>
            <LineArt count={MARKS} litIndex={litIndex} arrowIndex={reading ? target : undefined} />
            {reading && <span className='wk-visually-hidden'>{marks[target] && placeName(marks[target])}</span>}
            {marks.map((mark) => {
              const left = percentAlong(mark.index, MARKS);
              if (mark.labeled) {
                return (
                  <span key={mark.index} className='line-label' style={{ left }} data-mark={mark.index}>
                    {written(mark.value, places)}
                  </span>
                );
              }
              if (reading) return null;
              return (
                <button
                  key={mark.index}
                  type='button'
                  className='line-spot'
                  style={{ left, width: spacingOf(MARKS) }}
                  data-mark={mark.index}
                  aria-label={placeName(mark)}
                  {...round.button(mark.index)}
                >
                  {mark.index === target && round.answered && (
                    <span className='line-placed'>{written(answer, places)}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      {reading && (
        <ChoiceRow
          kind='number'
          label={t(math.numbers)}
          items={level.choices.map((value) => ({
            key: value,
            content: written(value, places),
            say: speech(value, places),
          }))}
          round={round}
          kit={kit}
        />
      )}
    </div>
  );
}
