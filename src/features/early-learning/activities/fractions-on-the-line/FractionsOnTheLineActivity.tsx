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
import '../fractions/fractions.css';
import { fractionName } from '../fractions/names.ts';
import { Written } from '../fractions/Written.tsx';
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
 * Fractions on the line: place a fraction on a number line from 0 to 1 or 0 to 2, name the
 * fraction at the arrow, or compare two fractions placed on two aligned lines.
 */
export default function FractionsOnTheLineActivity({ level, kit }: ActivityProps<FractionLineLevel>) {
  const { mode, marks, target, answer, choices, second } = level;
  const reading = mode === 'read';
  const comparing = mode === 'compare';
  const walk = walkTo(level);

  const answerKey = mode === 'place' ? target : lineFractionKey(answer);
  const round = useChoiceRound<string | number>(kit, {
    choices: mode === 'place' ? marks.filter((m) => !m.labeled).length : choices.length,
    answer: answerKey,
    onRight: comparing ? [...speakFraction(answer), strings.isGreater] : [...speakFraction(answer), feedback.thatsIt],
    onWrong: (picked) => {
      if (mode === 'place') {
        const mark = marks.find((item) => item.index === picked);
        return mark === undefined ? [] : speakFraction(mark.value);
      }
      const match = choices.find((f) => lineFractionKey(f) === picked);
      return match === undefined ? [] : speakFraction(match);
    },
    explain: comparing
      ? [[...speakFraction(answer), strings.isGreater]]
      : walk.map((mark) => speakFraction(mark.value)),
  });

  useEffect(() => {
    if (comparing) kit.setInstruction(strings.whichGreater);
    else if (reading) kit.setInstruction(strings.atArrow);
    else kit.setInstruction([strings.findMark, ...speakFraction(answer)]);
  }, [kit, comparing, reading, answer]);

  const litIndex = round.explaining === null ? null : (walk[round.explaining]?.index ?? null);

  if (comparing && second !== undefined) {
    return (
      <div className='math-stage line-stage fol-stage' data-mode='compare'>
        <div className='math-board fol-compare-board'>
          <div className='fol-compare-track' aria-label={t(strings.firstLine)}>
            <div className='fol-line-badge'>
              <FractionText fraction={marks[target]?.value ?? answer} />
            </div>
            <div className='line-board fol-line-board'>
              <LineArt count={marks.length} litIndex={null} arrowIndex={target} />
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
          <div className='line-board'>
            <LineArt count={marks.length} litIndex={litIndex} arrowIndex={reading ? target : undefined} />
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
                  aria-label={labelFraction(mark.value)}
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
