import { useEffect, useState, type CSSProperties } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { feedback } from '../../../../core/strings/shared/index.ts';
import '../../choice/choice.css';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { ANSWER_PAUSE_MS, TRIES_BEFORE_HINT } from '../../choice/rules.ts';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import { afterSpeech } from '../../../toy-desktop/lessons/harness/afterSpeech.ts';
import { Blank } from '../../math/Blank.tsx';
import '../../math/math.css';
import { formatInteger, integerItems, sayInteger } from '../../math/sayNumber.ts';
import { strings as math } from '../../math/strings.ts';
import { proportionalShares, type FractionRectLevel, type SplitRectLevel, type WholeRectLevel } from './level.ts';
import './splitTheRectangle.css';
import { strings } from './strings.ts';

function WholeRound({ level, kit }: { level: WholeRectLevel; kit: ActivityProps<SplitRectLevel>['kit'] }) {
  const needsPart = level.missingCellIndex !== null;
  const [partSolved, setPartSolved] = useState(!needsPart);
  const [partAdvancing, setPartAdvancing] = useState(false);
  const [partTried, setPartTried] = useState<ReadonlySet<number>>(() => new Set());
  const missingCell = level.missingCellIndex === null ? null : (level.cells[level.missingCellIndex] ?? null);

  const cornersOnly =
    level.rowParts.length === 2 && level.colParts.length === 2
      ? (level.rowParts[0] ?? 0) * (level.colParts[0] ?? 0) + (level.rowParts[1] ?? 0) * (level.colParts[1] ?? 0)
      : -1;

  const totalRound = useChoiceRound<number>(kit, {
    choices: level.choices.length,
    answer: level.answer,
    onRight: [
      ...sayInteger(level.rows),
      math.times,
      ...sayInteger(level.cols),
      math.equals,
      ...sayInteger(level.answer),
    ],
    whyOnWrong: (choice) => (choice === cornersOnly ? strings.whyCornersOnly : undefined),
    explain: [
      level.cells.flatMap((cell, idx) =>
        idx === 0 ? sayInteger(cell.product) : [math.plus, ...sayInteger(cell.product)],
      ),
      [math.equals, ...sayInteger(level.answer)],
    ],
  });

  useEffect(() => {
    kit.setInstruction(!partSolved ? strings.partInstruction : strings.wholeInstruction);
  }, [kit, partSolved]);

  function pickPart(value: number, element: HTMLElement): void {
    if (missingCell === null || partSolved || partAdvancing || partTried.has(value)) return;
    if (value === missingCell.product) {
      setPartAdvancing(true);
      kit.feedback.correct({ at: element });
      const equation = [
        ...sayInteger(missingCell.rowPart),
        math.times,
        ...sayInteger(missingCell.colPart),
        math.equals,
        ...sayInteger(missingCell.product),
      ];
      kit.setInstruction(equation, { speak: false });
      afterSpeech(kit, equation, ANSWER_PAUSE_MS, () => {
        setPartAdvancing(false);
        setPartSolved(true);
      });
      return;
    }
    const next = new Set(partTried).add(value);
    setPartTried(next);
    kit.feedback.wrong({ at: element });
    if (next.size === TRIES_BEFORE_HINT) {
      kit.hint();
      void kit.speakSequence([
        feedback.hereItIs,
        ...sayInteger(missingCell.rowPart),
        math.times,
        ...sayInteger(missingCell.colPart),
        math.equals,
        ...sayInteger(missingCell.product),
      ]);
    } else if (next.size === 1 && value === missingCell.rowPart + missingCell.colPart) {
      void kit.speakSequence([strings.whyAddedPart, feedback.tryAnother]);
    } else {
      void kit.speakSequence([...sayInteger(value), feedback.tryAnother]);
    }
  }

  const partHinted = !partSolved && partTried.size >= TRIES_BEFORE_HINT;
  const colTracks = proportionalShares(level.colParts)
    .map((share) => `${share.toFixed(3)}fr`)
    .join(' ');
  const rowTracks = proportionalShares(level.rowParts)
    .map((share) => `${share.toFixed(3)}fr`)
    .join(' ');

  return (
    <div className='math-stage sr-stage' data-mode='whole' data-phase={partSolved ? 'total' : 'part'}>
      <div className='math-board sr-board'>
        <p className='math-sentence sr-equation'>
          <span>{formatInteger(level.rows)}</span>
          <span>{t(math.times)}</span>
          <span>{formatInteger(level.cols)}</span>
          <span>{t(math.equals)}</span>
          <Blank value={level.answer} filled={totalRound.answered} />
        </p>

        <div
          className='sr-rect-grid'
          data-rows={level.rowParts.length}
          data-cols={level.colParts.length}
          style={{
            gridTemplateColumns: `auto ${colTracks}`,
            gridTemplateRows: `auto ${rowTracks}`,
          }}
        >
          <span />
          {level.colParts.map((part, cIdx) => (
            <span key={cIdx} className='sr-header'>
              {formatInteger(part)}
            </span>
          ))}
          {level.rowParts.map((rowPart, rIdx) => (
            <div key={rIdx} className='sr-row-group'>
              <span className='sr-header sr-row-header'>{formatInteger(rowPart)}</span>
              {level.colParts.map((colPart, cIdx) => {
                const idx = rIdx * level.colParts.length + cIdx;
                const cell = level.cells[idx];
                const isMissing = idx === level.missingCellIndex && !partSolved && !partAdvancing;
                return (
                  <div key={cIdx} className='sr-box' data-missing={isMissing} data-tone={idx % 4}>
                    <span className='sr-box-expr'>
                      {formatInteger(rowPart)} {t(math.times)} {formatInteger(colPart)}
                    </span>
                    <span className='sr-box-val'>
                      {isMissing ? t(math.unknown) : formatInteger(cell?.product ?? 0)}
                    </span>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {!partSolved && missingCell !== null ? (
        <fieldset
          className='el-choices'
          data-kind='number'
          aria-label={t(strings.choicesLabel)}
          style={{ '--el-count': level.partChoices.length } as CSSProperties}
        >
          {level.partChoices.map((value) => {
            const tried = partTried.has(value);
            return (
              <button
                key={value}
                type='button'
                className='el-choice sr-part-choice'
                data-part-choice={value}
                data-part-tried={tried}
                data-hint={partHinted && value === missingCell.product}
                disabled={tried || partAdvancing}
                onPointerEnter={() => void kit.speakLabel(sayInteger(value))}
                onFocus={() => void kit.speakLabel(sayInteger(value))}
                onClick={(event) => pickPart(value, event.currentTarget)}
              >
                {formatInteger(value)}
              </button>
            );
          })}
        </fieldset>
      ) : (
        <ChoiceRow
          kind='number'
          label={t(strings.choicesLabel)}
          items={integerItems(level.choices, (choice) => (choice === cornersOnly ? strings.whyCornersOnly : undefined))}
          round={totalRound}
          kit={kit}
        />
      )}
    </div>
  );
}

function fracKey(num: number, den: number): string {
  return `${String(num)}/${String(den)}`;
}

function speakFrac(num: number, den: number): SpokenHandle[] {
  return [...sayInteger(num), strings.outOf, ...sayInteger(den)];
}

function FractionRound({ level, kit }: { level: FractionRectLevel; kit: ActivityProps<SplitRectLevel>['kit'] }) {
  const answerKey = fracKey(level.answerNum, level.answerDen);
  const round = useChoiceRound<string>(kit, {
    choices: level.choices.length,
    answer: answerKey,
    onRight: [...speakFrac(level.answerNum, level.answerDen), feedback.thatsIt],
    whyOnWrong: () => strings.whyFractionParts,
    explain: [[strings.whyFractionParts], speakFrac(level.answerNum, level.answerDen)],
  });

  useEffect(() => {
    kit.setInstruction(strings.fractionInstruction);
  }, [kit]);

  return (
    <div className='math-stage sr-stage' data-mode='fraction'>
      <div className='math-board sr-board'>
        <p className='math-sentence sr-equation'>
          <span>{fracKey(level.aNum, level.aDen)}</span>
          <span>{t(math.times)}</span>
          <span>{fracKey(level.bNum, level.bDen)}</span>
          <span>{t(math.equals)}</span>
          <Blank value={answerKey} filled={round.answered} />
        </p>

        <div className='sr-frac-wrap'>
          <span className='sr-header sr-frac-top'>{fracKey(level.bNum, level.bDen)}</span>
          <span className='sr-header sr-frac-left'>{fracKey(level.aNum, level.aDen)}</span>
          <div className='sr-frac-grid' style={{ '--sr-fcols': level.bDen, '--sr-frows': level.aDen } as CSSProperties}>
            {Array.from({ length: level.aDen }, (_row, r) =>
              Array.from({ length: level.bDen }, (_col, c) => {
                const inA = r < level.aNum;
                const inB = c < level.bNum;
                const state = inA && inB ? 'both' : inA ? 'row' : inB ? 'col' : 'none';
                return <span key={`${String(r)}-${String(c)}`} className='sr-frac-cell' data-shade={state} />;
              }),
            )}
          </div>
        </div>
      </div>

      <ChoiceRow
        kind='word'
        label={t(strings.choicesLabel)}
        items={level.choices.map((choice) => ({
          key: fracKey(choice.num, choice.den),
          content: fracKey(choice.num, choice.den),
          say: speakFrac(choice.num, choice.den),
          why: strings.whyFractionParts,
        }))}
        round={round}
        kit={kit}
      />
    </div>
  );
}

export default function SplitTheRectangleActivity({ level, kit }: ActivityProps<SplitRectLevel>) {
  if (level.mode === 'fraction') return <FractionRound level={level} kit={kit} />;
  return <WholeRound level={level} kit={kit} />;
}
