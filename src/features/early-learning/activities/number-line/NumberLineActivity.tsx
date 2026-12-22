import '../../choice/choice.css';
import { useEffect } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { feedback, numberHandle } from '../../../../core/strings/shared/index.ts';
import '../../math/math.css';
import { Blank } from '../../math/Blank.tsx';
import { strings as math } from '../../math/strings.ts';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { numberItems } from '../../math/numberItems.ts';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import type { LineLevel, Mark } from './level.ts';
import './numberLine.css';
import { strings } from './strings.ts';

/** The line runs across a board 1000 units wide, with a margin at each end. */
const LINE_START = 60;
const LINE_LENGTH = 880;

const percentAlong = (mark: Mark, count: number) =>
  `${String(((LINE_START + (mark.index * LINE_LENGTH) / (count - 1)) / 1000) * 100)}%`;

/**
 * What a screen reader hears for a place on the line: how many marks it is from the nearest
 * written number on its left, such as "2 marks after 50", or on its right when none is to the
 * left. A sighted child counts marks the same way. It never says the place's own number.
 */
function placeName(marks: readonly Mark[], mark: Mark): string {
  const before = marks.findLast((each) => each.labeled && each.index < mark.index);
  const from = before ?? marks.find((each) => each.labeled && each.index > mark.index);
  if (from === undefined) return '';
  const distance = Math.abs(mark.index - from.index);
  const words =
    before === undefined
      ? distance === 1
        ? strings.markBefore
        : strings.marksBefore
      : distance === 1
        ? strings.markAfter
        : strings.marksAfter;
  return [t(numberHandle(distance)), t(words), t(numberHandle(from.value))].join(' ');
}

/** The marks counted from the nearest written number to the answer's place, both included. */
function walkTo({ marks, target }: LineLevel): readonly Mark[] {
  const written = marks.filter((mark) => mark.labeled);
  const from = written.findLast((mark) => mark.index < target) ?? written.find((mark) => mark.index > target);
  if (from === undefined) return [];
  const step = from.index < target ? 1 : -1;
  return Array.from({ length: Math.abs(target - from.index) + 1 }, (_, hop) => from.index + hop * step).flatMap(
    (index) => marks[index] ?? [],
  );
}

/**
 * A number line. In a "missing" round one label is blank and the child picks its number from a
 * row of choices. In a "place" round a number sits above the line and the child clicks its mark.
 * A wrong try is set aside, and after two the right one is shown more plainly.
 */
export default function NumberLineActivity({ level, kit }: ActivityProps<LineLevel>) {
  const placing = level.mode === 'place';
  const number = numberHandle(level.answer);
  const walk = walkTo(level);
  const round = useChoiceRound(kit, {
    choices: placing ? level.marks.filter((mark) => !mark.labeled).length : level.choices.length,
    answer: placing ? level.target : level.answer,
    onRight: [number, feedback.thatsIt],
    explain: walk.map((mark) => [numberHandle(mark.value)]),
  });

  // The shell asks for the missing number as the round starts; a place round asks for its number.
  useEffect(() => {
    if (!placing) return;
    kit.setInstruction([strings.placeFor, number]);
  }, [kit, placing, number]);

  const litMark = round.explaining === null ? null : (walk[round.explaining]?.index ?? null);
  const count = level.marks.length;
  // A mark's spacing, as a share of the board, sizes the buttons on it.
  const spacing = `${String((LINE_LENGTH / (count - 1) / 1000) * 100)}%`;

  return (
    <div className='math-stage line-stage' data-mode={level.mode}>
      <div className='math-board'>
        <div className='line-area'>
          {placing && (
            <button type='button' className='line-number' onClick={() => void kit.speak(number)}>
              {t(number)}
            </button>
          )}
          <div className='line-board'>
            <svg className='line-art' viewBox='0 0 1000 200' aria-hidden='true' focusable='false'>
              <line x1={LINE_START - 30} y1={70} x2={LINE_START + LINE_LENGTH + 30} y2={70} />
              <polyline points='1000,70 975,55 975,85' className='line-arrow' />
              <polyline points='0,70 25,55 25,85' className='line-arrow' />
              {level.marks.map((mark) => {
                const x = LINE_START + (mark.index * LINE_LENGTH) / (count - 1);
                return (
                  <line
                    key={mark.index}
                    x1={x}
                    y1={40}
                    x2={x}
                    y2={100}
                    className='line-tick'
                    data-lit={mark.index === litMark}
                  />
                );
              })}
            </svg>
            {level.marks.map((mark) => {
              const left = percentAlong(mark, count);
              const isTarget = mark.index === level.target;
              if (mark.labeled) {
                return (
                  <span key={mark.index} className='line-label' style={{ left }} data-mark={mark.index}>
                    {t(numberHandle(mark.value))}
                  </span>
                );
              }
              if (!placing) {
                return (
                  <Blank
                    key={mark.index}
                    className='line-label'
                    style={{ left }}
                    data-mark={mark.index}
                    value={level.answer}
                    filled={round.answered}
                  />
                );
              }
              return (
                <button
                  key={mark.index}
                  type='button'
                  className='line-spot'
                  style={{ left, width: spacing }}
                  data-mark={mark.index}
                  aria-label={placeName(level.marks, mark)}
                  {...round.button(mark.index)}
                >
                  {isTarget && round.answered && <span className='line-placed'>{t(number)}</span>}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      {!placing && (
        <ChoiceRow kind='number' label={t(math.numbers)} items={numberItems(level.choices)} round={round} kit={kit} />
      )}
    </div>
  );
}
