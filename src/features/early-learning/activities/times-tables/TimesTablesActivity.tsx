import { useEffect, type CSSProperties } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t } from '../../../../core/strings/defineStrings.ts';
import { numberHandle } from '../../../../core/strings/shared/index.ts';
import '../../math/math.css';
import { Blank } from '../../math/Blank.tsx';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { formatInteger, integerItems, sayInteger } from '../../math/sayNumber.ts';
import { strings as math } from '../../math/strings.ts';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import type { TimesLevel } from './level.ts';
import './timesTables.css';
import { strings } from './strings.ts';

/**
 * Rows of things, the fact as numbers, or missing-factor equations (? × 6 = 42). When only the
 * fact shows, two wrong tries bring the rows of things back so the child can count them.
 */
export default function TimesTablesActivity({ level, kit }: ActivityProps<TimesLevel>) {
  const rows = numberHandle(level.rows);
  const columns = numberHandle(level.columns);
  const rowWord = level.rows === 1 ? strings.rowOf : strings.rowsOf;
  const counts = Array.from({ length: level.rows }, (_, index) => level.columns * (index + 1));

  const round = useChoiceRound(kit, {
    choices: level.choices.length,
    answer: level.answer,
    onRight: [rows, math.times, columns, math.equals, ...sayInteger(level.product)],
    whyOnWrong: (choice) =>
      level.ask === 'product' && choice === level.rows + level.columns ? strings.whyAdded : undefined,
    explain: counts.map((value) => sayInteger(value)),
  });

  useEffect(() => {
    if (level.ask === 'factor-left') {
      kit.setInstruction([strings.missingLeft, columns, strings.equalsWord, ...sayInteger(level.product)]);
      return;
    }
    if (level.ask === 'factor-right') {
      kit.setInstruction([rows, strings.missingRight, ...sayInteger(level.product)]);
      return;
    }
    const instruction =
      level.show === 'array' ? [rows, rowWord, columns, strings.howMany] : [strings.whatIs, rows, math.times, columns];
    kit.setInstruction(instruction);
  }, [kit, level.show, level.ask, level.product, rows, rowWord, columns]);

  const lit = round.explaining === null ? 0 : (counts[round.explaining] ?? 0);
  const showArray = (level.show !== 'fact' || round.hinted || round.answered) && level.product <= 100;
  const showFact = level.show !== 'array';
  const shape = { '--cols': level.columns, '--rows': level.rows } as CSSProperties;

  return (
    <div className='math-stage'>
      <div className='math-board times-board' data-show={level.show}>
        {showFact && (
          <p className='math-sentence times-fact'>
            {level.ask === 'factor-left' ? (
              <Blank value={level.rows} filled={round.answered} />
            ) : (
              <span>{formatInteger(level.rows)}</span>
            )}
            <span>{t(math.times)}</span>
            {level.ask === 'factor-right' ? (
              <Blank value={level.columns} filled={round.answered} />
            ) : (
              <span>{formatInteger(level.columns)}</span>
            )}
            <span>{t(math.equals)}</span>
            {level.ask === 'product' ? (
              <Blank value={level.product} filled={round.answered} />
            ) : (
              <span>{formatInteger(level.product)}</span>
            )}
          </p>
        )}
        {showArray && (
          <div className='times-array-area'>
            <div className='math-objects times-array' style={shape}>
              {Array.from({ length: level.product }, (_, index) => (
                <Emoji key={index} id={level.kind} decorative className='math-object' lit={index < lit} />
              ))}
            </div>
            <span className='wk-visually-hidden'>
              {t(rows)} {t(rowWord)} {t(columns)}
            </span>
          </div>
        )}
      </div>
      <ChoiceRow
        kind='number'
        label={t(math.numbers)}
        items={integerItems(level.choices, (choice) =>
          level.ask === 'product' && choice === level.rows + level.columns ? strings.whyAdded : undefined,
        )}
        round={round}
        kit={kit}
      />
    </div>
  );
}
