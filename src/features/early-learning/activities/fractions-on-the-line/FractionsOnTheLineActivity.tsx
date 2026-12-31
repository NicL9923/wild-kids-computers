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
import '../fractions/fractions.css';
import { fractionName } from '../fractions/names.ts';
import { strings as fractionStrings } from '../fractions/strings.ts';
import { Written } from '../fractions/Written.tsx';
import { strings as lineStrings } from '../number-line/strings.ts';
import {
  asMixed,
  lineFractionKey,
  walkTo,
  type FractionLineLevel,
  type FractionMark,
  type LineFraction,
} from './level.ts';
import './fractionsOnTheLine.css';
import { strings } from './strings.ts';

function speakFraction(f: LineFraction): SpokenHandle[] {
  const { whole, part } = asMixed(f);
  if (part === null) return [numberHandle(whole)];
  if (whole === 0) return [fractionName(part)];
  return [numberHandle(whole), strings.andWord, fractionName(part)];
}

function labelFraction(f: LineFraction): string {
  return speakFraction(f).map(t).join(' ');
}

function describeMark(
  allMarks: readonly FractionMark[],
  mark: FractionMark,
  partsPerWhole: number,
  maxWhole: 1 | 2,
): string {
  const [nearest] = allMarks
    .filter((other) => other.labeled)
    .toSorted((a, b) => Math.abs(a.index - mark.index) - Math.abs(b.index - mark.index));
  const partsLabel = `${t(numberHandle(partsPerWhole))} ${t(
    maxWhole === 1 ? fractionStrings.equalParts : strings.equalPartsPerWhole,
  )}`;
  if (nearest === undefined) return partsLabel;
  const distance = Math.abs(mark.index - nearest.index);
  const after = nearest.index < mark.index;
  const words = after
    ? distance === 1
      ? lineStrings.markAfter
      : lineStrings.marksAfter
    : distance === 1
      ? lineStrings.markBefore
      : lineStrings.marksBefore;
  const whole = nearest.value.numerator / nearest.value.denominator;
  return `${partsLabel}, ${t(numberHandle(distance))} ${t(words)} ${t(numberHandle(whole))}`;
}

function FractionText({ fraction }: { fraction: LineFraction }) {
  const { whole, part } = asMixed(fraction);
  if (part === null) return <span>{t(numberHandle(whole))}</span>;
  if (whole === 0) return <Written fraction={part} name={labelFraction(fraction)} />;
  return (
    <span className='fol-mixed'>
      <span className='fol-whole' aria-hidden='true'>
        {t(numberHandle(whole))}
      </span>
      <Written fraction={part} name={labelFraction(fraction)} />
    </span>
  );
}

/**
 * Fractions on the line: place a fraction, name the fraction at the arrow, compare two fractions
 * on aligned lines, or join and separate fractions by moving along the line.
 */
export default function FractionsOnTheLineActivity({ level, kit }: ActivityProps<FractionLineLevel>) {
  const { mode, marks, target, answer, choices, second, jump } = level;
  const reading = mode === 'read';
  const comparing = mode === 'compare';
  const jumping = mode === 'jump' && jump !== undefined;
  const walk = walkTo(level);

  const answerKey = mode === 'place' || mode === 'jump' ? target : lineFractionKey(answer);
  const round = useChoiceRound<string | number>(kit, {
    choices: mode === 'place' || mode === 'jump' ? marks.filter((m) => !m.labeled).length : choices.length,
    answer: answerKey,
    onRight: comparing
      ? [...speakFraction(answer), strings.isGreater]
      : jumping
        ? [
            ...speakFraction(jump.start),
            jump.operation === 'add' ? math.plus : math.minus,
            ...speakFraction(jump.delta),
            math.equals,
            ...speakFraction(answer),
          ]
        : [...speakFraction(answer), feedback.thatsIt],
    onWrong: (picked) => {
      if (mode === 'place' || mode === 'jump') {
        const mark = marks.find((item) => item.index === picked);
        return mark === undefined ? [] : speakFraction(mark.value);
      }
      const match = choices.find((f) => lineFractionKey(f) === picked);
      return match === undefined ? [] : speakFraction(match);
    },
    whyOnWrong: (picked) => {
      if (!jumping || typeof picked !== 'number') return undefined;
      const movedRight = picked > jump.startIndex;
      const shouldMoveRight = jump.operation === 'add';
      if (picked !== jump.startIndex && movedRight !== shouldMoveRight) return strings.whyDirection;
      if (jump.unlike) return strings.whySameParts;
      return undefined;
    },
    explain: comparing
      ? [[...speakFraction(answer), strings.isGreater]]
      : walk.map((mark) => speakFraction(mark.value)),
  });

  useEffect(() => {
    if (comparing) {
      kit.setInstruction(strings.whichGreater);
    } else if (reading) {
      kit.setInstruction(strings.atArrow);
    } else if (jumping) {
      kit.setInstruction([
        strings.startAt,
        ...speakFraction(jump.start),
        jump.operation === 'add' ? strings.jumpAdd : strings.jumpSubtract,
        ...speakFraction(jump.delta),
        strings.whereLand,
      ]);
    } else {
      kit.setInstruction([strings.findMark, ...speakFraction(answer)]);
    }
  }, [kit, comparing, reading, jumping, jump, answer]);

  const litIndex = round.explaining === null ? null : (walk[round.explaining]?.index ?? null);

  const firstTargetMark = marks[target];
  const secondTargetMark = second?.marks[second.target];
  if (comparing && second !== undefined) {
    return (
      <div className='math-stage line-stage fol-stage' data-mode='compare'>
        <div className='math-board fol-compare-board'>
          <div className='fol-compare-track' aria-label={t(strings.firstLine)}>
            <div className='fol-line-badge'>
              <FractionText fraction={firstTargetMark?.value ?? answer} />
            </div>
            <div className='line-board fol-line-board'>
              <LineArt count={marks.length} litIndex={null} arrowIndex={target} />
              {firstTargetMark && (
                <span className='wk-visually-hidden'>
                  {describeMark(marks, firstTargetMark, level.denominator, level.maxWhole)}
                </span>
              )}
              {marks
                .filter((m) => m.labeled)
                .map((m) => (
                  <span key={m.index} className='line-label' style={{ left: percentAlong(m.index, marks.length) }}>
                    {t(numberHandle(m.value.numerator / m.value.denominator))}
                  </span>
                ))}
            </div>
          </div>
          <div className='fol-compare-track' aria-label={t(strings.secondLine)}>
            <div className='fol-line-badge'>
              <FractionText fraction={second.fraction} />
            </div>
            <div className='line-board fol-line-board'>
              <LineArt count={second.marks.length} litIndex={null} arrowIndex={second.target} />
              {secondTargetMark && (
                <span className='wk-visually-hidden'>
                  {describeMark(second.marks, secondTargetMark, second.fraction.denominator, level.maxWhole)}
                </span>
              )}
              {second.marks
                .filter((m) => m.labeled)
                .map((m) => (
                  <span
                    key={m.index}
                    className='line-label'
                    style={{ left: percentAlong(m.index, second.marks.length) }}
                  >
                    {t(numberHandle(m.value.numerator / m.value.denominator))}
                  </span>
                ))}
            </div>
          </div>
        </div>
        <ChoiceRow
          kind='fraction'
          label={t(strings.choicesLabel)}
          items={choices.map((f) => ({
            key: lineFractionKey(f),
            content: <FractionText fraction={f} />,
            say: speakFraction(f),
          }))}
          round={round}
          kit={kit}
        />
      </div>
    );
  }

  return (
    <div className='math-stage line-stage fol-stage' data-mode={mode}>
      <div className='math-board'>
        <div className='line-area'>
          {mode === 'place' && (
            <button
              type='button'
              className='fraction-card fol-target-card'
              onClick={() => void kit.speakSequence(speakFraction(answer))}
            >
              <FractionText fraction={answer} />
            </button>
          )}
          {jumping && (
            <button
              type='button'
              className='fraction-card fol-jump-card'
              onClick={() =>
                void kit.speakSequence([
                  ...speakFraction(jump.start),
                  jump.operation === 'add' ? math.plus : math.minus,
                  ...speakFraction(jump.delta),
                ])
              }
            >
              <FractionText fraction={jump.start} />
              <span className='fol-jump-op'>{t(jump.operation === 'add' ? math.plus : math.minus)}</span>
              <FractionText fraction={jump.delta} />
            </button>
          )}
          <div className='line-board'>
            <LineArt count={marks.length} litIndex={litIndex} arrowIndex={reading ? target : undefined} />
            {jumping && (
              <span
                className='fol-start-pin'
                style={{ left: percentAlong(jump.startIndex, marks.length) }}
                data-start-mark={jump.startIndex}
                aria-hidden='true'
              />
            )}
            {reading && marks[target] && (
              <span className='wk-visually-hidden'>
                {describeMark(marks, marks[target], level.denominator, level.maxWhole)}
              </span>
            )}
            {marks.map((mark: FractionMark) => {
              const left = percentAlong(mark.index, marks.length);
              if (mark.labeled) {
                return (
                  <span key={mark.index} className='line-label' style={{ left }} data-mark={mark.index}>
                    {t(numberHandle(mark.value.numerator / mark.value.denominator))}
                  </span>
                );
              }
              if (reading) return null;
              return (
                <button
                  key={mark.index}
                  type='button'
                  className='line-spot'
                  style={{ left, width: spacingOf(marks.length) }}
                  data-mark={mark.index}
                  aria-label={describeMark(marks, mark, level.denominator, level.maxWhole)}
                  {...round.button(mark.index)}
                >
                  {mark.index === target && round.answered && (
                    <span className='line-placed fol-placed'>
                      <FractionText fraction={answer} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      {reading && (
        <ChoiceRow
          kind='fraction'
          label={t(strings.choicesLabel)}
          items={choices.map((f) => ({
            key: lineFractionKey(f),
            content: <FractionText fraction={f} />,
            say: speakFraction(f),
          }))}
          round={round}
          kit={kit}
        />
      )}
    </div>
  );
}
