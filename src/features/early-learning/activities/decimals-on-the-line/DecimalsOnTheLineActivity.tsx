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
import './decimalsOnTheLine.css';
import {
  decimalDigits,
  MARKS,
  walkTo,
  type CompareData,
  type CompareDecimal,
  type DecimalLevel,
  type Mark,
} from './level.ts';
import { strings } from './strings.ts';

/** A number said digit by digit after the point: "zero point four seven". */
function speech(value: number, places: 1 | 2): SpokenHandle[] {
  const { whole, digits } = decimalDigits(value, places);
  return [numberHandle(whole), strings.point, ...digits.map(numberHandle)];
}

const written = (value: number, places: 1 | 2) => speech(value, places).map(t).join('');

function compareSpeech(item: CompareDecimal): SpokenHandle[] {
  const value = item.places === 1 ? item.hundredths / 10 : item.hundredths;
  return speech(value, item.places);
}

function compareWritten(item: CompareDecimal): string {
  const value = item.places === 1 ? item.hundredths / 10 : item.hundredths;
  return written(value, item.places);
}

function CompareRound({
  level,
  compare,
  kit,
}: {
  level: DecimalLevel;
  compare: CompareData;
  kit: ActivityProps<DecimalLevel>['kit'];
}) {
  const answerItem = compare.items.find((item) => item.hundredths === level.answer) ?? compare.items[0];
  const answerSpeech = answerItem === undefined ? [] : compareSpeech(answerItem);
  const answerPlaces = answerItem?.places ?? 1;

  const round = useChoiceRound<number>(kit, {
    choices: compare.items.length,
    answer: level.answer,
    onRight: [...answerSpeech, feedback.thatsIt],
    onWrong: (picked) => {
      const item = compare.items.find((each) => each.hundredths === picked);
      return item === undefined ? [] : compareSpeech(item);
    },
    whyOnWrong: (picked) => {
      const item = compare.items.find((each) => each.hundredths === picked);
      if (item !== undefined && item.places > answerPlaces) return strings.whyLengthTrap;
      return strings.whyTenthsOrder;
    },
    explain: [[strings.whyLengthTrap], answerSpeech],
  });

  useEffect(() => {
    kit.setInstruction(strings.whichGreater);
  }, [kit]);

  // Marks stay hidden until the child answers or gets a hint, so the line never gives the answer away.
  const revealLine = round.answered || round.hinted;

  return (
    <div className='math-stage line-stage dol-compare-stage' data-mode='compare' data-revealed={revealLine}>
      <div className='math-board'>
        <div className='line-area'>
          <div className='line-board'>
            <LineArt count={MARKS} litIndex={null} />
            {level.marks.map((mark) => {
              if (!mark.labeled) return null;
              return (
                <span key={mark.index} className='line-label' style={{ left: percentAlong(mark.index, MARKS) }}>
                  {written(mark.value, 1)}
                </span>
              );
            })}
            {revealLine &&
              compare.items.map((item) => {
                const offsetPercent = ((item.hundredths - compare.lineStart) / 100) * 88 + 6;
                const isAnswer = item.hundredths === level.answer;
                return (
                  <span
                    key={item.hundredths}
                    className='dol-pin'
                    data-winner={isAnswer}
                    style={{ left: `${String(offsetPercent)}%` }}
                  >
                    <span className='dol-pin-tag'>{compareWritten(item)}</span>
                    <span className='dol-pin-dot' aria-hidden='true' />
                  </span>
                );
              })}
          </div>
          {!revealLine && <p className='dol-hidden-note'>{t(strings.lineHiddenHint)}</p>}
        </div>
      </div>
      <ChoiceRow
        kind='number'
        label={t(math.numbers)}
        items={compare.items.map((item) => ({
          key: item.hundredths,
          content: compareWritten(item),
          say: compareSpeech(item),
          why: item.places > answerPlaces ? strings.whyLengthTrap : strings.whyTenthsOrder,
        }))}
        round={round}
        kit={kit}
      />
    </div>
  );
}

function LineRound({ level, kit }: { level: DecimalLevel; kit: ActivityProps<DecimalLevel>['kit'] }) {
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

  const litIndex = round.explaining === null ? null : (walk[round.explaining - 1]?.index ?? null);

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

/**
 * A number line in tenths or hundredths, or a decimal comparison where marks stay hidden until
 * after the child answers.
 */
export default function DecimalsOnTheLineActivity({ level, kit }: ActivityProps<DecimalLevel>) {
  if (level.mode === 'compare' && level.compare !== undefined) {
    return <CompareRound level={level} compare={level.compare} kit={kit} />;
  }
  return <LineRound level={level} kit={kit} />;
}
