import { useEffect } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { numberHandle } from '../../../../core/strings/shared/index.ts';
import { strings as math } from '../../math/strings.ts';
import './bigSums.css';
import type { SumLevel } from './level.ts';
import { COLUMN_NAMES, question, sentence } from './speech.ts';
import { strings } from './strings.ts';
import { useColumns } from './useColumns.ts';

const DIGITS = Array.from({ length: 10 }, (_, digit) => digit);

/** The digit of `value` in a column, or nothing left of its first digit. */
const digit = (value: number, column: number) =>
  column < String(value).length ? t(numberHandle(Math.floor(value / 10 ** column) % 10)) : '';

/**
 * The sum set out in columns under their names, with a box under each column for the answer.
 * The box being written is marked, and the child writes it with the digit buttons or the number
 * keys. A carried or borrowed one shows once its column is written.
 */
export default function BigSumsActivity({ level, kit }: ActivityProps<SumLevel>) {
  const { columns, place, tried, hinted, explaining, done, write } = useColumns(kit, level);

  useEffect(() => {
    kit.setInstruction(question(level));
  }, [kit, level]);

  const width = String(Math.max(level.top, level.bottom, level.answer)).length;
  // Columns show with the largest place on the left.
  const places = Array.from({ length: width }, (_, index) => width - 1 - index);
  const shown = (column: number) => column < place || (explaining && column === place);

  /** What was moved above a column: a carried or lent one, or the ten it borrowed. */
  function mark(column: number): string {
    const here = columns[column];
    const before = columns[column - 1];
    if (shown(column) && here?.outgoing === 1 && level.operation === 'subtract') return t(numberHandle(here.working));
    if (!shown(column - 1) || before?.outgoing !== 1) return '';
    return level.operation === 'add' ? t(numberHandle(1)) : `${t(math.minus)}${t(numberHandle(1))}`;
  }

  return (
    <div className='bs-stage'>
      <div className='bs-sum' style={{ gridTemplateColumns: `repeat(${String(width + 1)}, var(--bs-cell))` }}>
        <span />
        {places.map((column) => (
          <span key={column} className='bs-name'>
            {t(COLUMN_NAMES[column] ?? strings.ones)}
          </span>
        ))}
        <span />
        {places.map((column) => (
          <span key={column} className='bs-mark' data-column-mark={column}>
            {mark(column)}
          </span>
        ))}
        <span />
        {places.map((column) => (
          <span key={column} className='bs-digit' aria-hidden='true'>
            {digit(level.top, column)}
          </span>
        ))}
        <span className='bs-sign' aria-hidden='true'>
          {t(level.operation === 'add' ? math.plus : math.minus)}
        </span>
        {places.map((column) => (
          <span key={column} className='bs-digit' aria-hidden='true'>
            {digit(level.bottom, column)}
          </span>
        ))}
        <span className='bs-line' />
        <span />
        {places.map((column) => {
          const written = columns[column];
          // An answer shorter than the sum leaves its largest places empty.
          if (written === undefined) return <span key={column} />;
          return (
            <span
              key={column}
              className='bs-box'
              data-column={column}
              data-active={column === place && !done}
              data-filled={column < place}
            >
              {column < place ? t(numberHandle(written.digit)) : ''}
            </span>
          );
        })}
      </div>
      <span className='wk-visually-hidden'>{sentence(level).slice(0, -1).map(t).join(' ')}</span>
      <fieldset className='bs-keys' aria-label={t(strings.digits)}>
        {DIGITS.map((key) => {
          const answer = columns[place]?.digit === key;
          return (
            <button
              key={key}
              type='button'
              className='bs-key'
              data-digit={key}
              data-state={tried.has(key) ? 'tried' : hinted && answer ? 'hint' : undefined}
              disabled={done || tried.has(key)}
              onClick={(event) => write(key, event.currentTarget)}
            >
              {t(numberHandle(key))}
            </button>
          );
        })}
      </fieldset>
    </div>
  );
}
