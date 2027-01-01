import '../../choice/choice.css';
import { useEffect } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { feedback, numberHandle } from '../../../../core/strings/shared/index.ts';
import '../../math/math.css';
import { Blank } from '../../math/Blank.tsx';
import { strings as math } from '../../math/strings.ts';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { formatInteger, integerItems, sayInteger } from '../../math/sayNumber.ts';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import type { LineLevel, Mark } from './level.ts';
import '../../math/line.css';
import { LineArt, percentAlong, spacingOf } from '../../math/LineArt.tsx';
import './numberLine.css';
import { strings } from './strings.ts';

/**
 * What a screen reader hears for a place on the line: how many marks it is from the nearest
 * written number on its left, or on its right when none is to the left. Never says its own number.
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
  return [t(numberHandle(distance)), t(words), formatInteger(from.value)].join(' ');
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

function whyWrong(level: LineLevel, pickedValue: number): SpokenHandle | undefined {
  if (level.thermometer && pickedValue === -level.answer && level.answer !== 0) return strings.whySign;
  if (level.thermometer && pickedValue < 0 !== level.answer < 0) return strings.whySign;
  if (level.step > 1 && Math.abs(pickedValue - level.answer) !== level.step) return strings.whyStep;
  return undefined;
}

/**
 * A number line (or thermometer crossing zero). In a "missing" round one label is blank and the
 * child picks its number from a row of choices. In a "place" round a number sits above the line
 * and the child clicks its mark.
 */
export default function NumberLineActivity({ level, kit }: ActivityProps<LineLevel>) {
  const placing = level.mode === 'place';
  const spokenAnswer = sayInteger(level.answer);
  const walk = walkTo(level);
  const round = useChoiceRound(kit, {
    choices: placing ? level.marks.filter((mark) => !mark.labeled).length : level.choices.length,
    answer: placing ? level.target : level.answer,
    onRight: [...spokenAnswer, feedback.thatsIt],
    onWrong: (choice) => {
      if (!placing) return sayInteger(choice);
      const mark = level.marks.find((each) => each.index === choice);
      return mark === undefined ? [] : sayInteger(mark.value);
    },
    whyOnWrong: (choice) => {
      const value = placing ? level.marks.find((each) => each.index === choice)?.value : choice;
      return value === undefined ? undefined : whyWrong(level, value);
    },
    explain: walk.map((mark) => sayInteger(mark.value)),
  });

  useEffect(() => {
    if (placing) {
      kit.setInstruction([
        level.thermometer ? strings.placeThermometer : strings.placeFor,
        ...sayInteger(level.answer),
      ]);
    } else if (level.thermometer) {
      kit.setInstruction(strings.missingThermometer);
    }
  }, [kit, placing, level.thermometer, level.answer]);

  const litMark = round.explaining === null ? null : (walk[round.explaining]?.index ?? null);
  const count = level.marks.length;
  const spacing = spacingOf(count);
  const zeroMark = level.thermometer ? level.marks.find((m) => m.value === 0) : undefined;

  return (
    <div className='math-stage line-stage nl-stage' data-mode={level.mode} data-thermometer={level.thermometer}>
      <div className='math-board'>
        <div className='line-area'>
          {placing && (
            <button type='button' className='line-number' onClick={() => void kit.speakSequence(spokenAnswer)}>
              {formatInteger(level.answer)}
            </button>
          )}
          <div className='line-board'>
            {level.thermometer && zeroMark !== undefined && (
              <div className='nl-thermometer-bar' aria-hidden='true'>
                <span className='nl-cold' style={{ width: percentAlong(zeroMark.index, count) }} />
                <span className='nl-warm' />
              </div>
            )}
            <LineArt count={count} litIndex={litMark} />
            {level.marks.map((mark) => {
              const left = percentAlong(mark.index, count);
              const isTarget = mark.index === level.target;
              if (mark.labeled) {
                return (
                  <span
                    key={mark.index}
                    className='line-label'
                    style={{ left }}
                    data-mark={mark.index}
                    data-zero={level.thermometer && mark.value === 0 ? 'true' : undefined}
                  >
                    {formatInteger(mark.value)}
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
                    value={formatInteger(level.answer)}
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
                  {isTarget && round.answered && <span className='line-placed'>{formatInteger(level.answer)}</span>}
                </button>
              );
            })}
          </div>
          {level.thermometer && (
            <div className='nl-thermometer-legend' aria-hidden='true'>
              <span className='nl-legend-cold'>{t(strings.belowZero)}</span>
              <span className='nl-legend-warm'>{t(strings.aboveZero)}</span>
            </div>
          )}
        </div>
      </div>
      {!placing && (
        <ChoiceRow
          kind='number'
          label={t(math.numbers)}
          items={integerItems(level.choices, (choice) => whyWrong(level, choice))}
          round={round}
          kit={kit}
        />
      )}
    </div>
  );
}
