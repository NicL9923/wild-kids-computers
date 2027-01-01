import { useEffect } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { numberHandle } from '../../../../core/strings/shared/index.ts';
import { strings as math } from '../../math/strings.ts';
import './bigSums.css';
import type { Column, Operation, SumLevel } from './level.ts';
import { COLUMN_NAMES, expression, question } from './speech.ts';
import { strings } from './strings.ts';
import { useColumns } from './useColumns.ts';

const DIGITS = Array.from({ length: 10 }, (_, digit) => digit);

/** The digit of `value` in a column, or nothing left of its first digit. */
const digit = (value: number, column: number) =>
  column < String(value).length ? t(numberHandle(Math.floor(value / 10 ** column) % 10)) : '';

/** Compact visual block for ones (cube), tens (rod), or hundreds (flat). */
function PlaceBlock({ place, tone }: { place: number; tone: 'top' | 'bottom' | 'traded' | 'gone' }) {
  if (place === 0) {
    return (
      <svg viewBox='0 0 20 20' className='bs-block bs-cube' data-tone={tone} aria-hidden='true' focusable='false'>
        <rect x='2' y='2' width='16' height='16' rx='3' />
      </svg>
    );
  }
  if (place === 1) {
    return (
      <svg viewBox='0 0 14 48' className='bs-block bs-rod' data-tone={tone} aria-hidden='true' focusable='false'>
        <rect x='2' y='2' width='10' height='44' rx='2' />
        {Array.from({ length: 4 }, (_, i) => (
          <line key={i} x1='2' y1={11 + i * 9} x2='12' y2={11 + i * 9} />
        ))}
      </svg>
    );
  }
  return (
    <svg viewBox='0 0 36 36' className='bs-block bs-flat' data-tone={tone} aria-hidden='true' focusable='false'>
      <rect x='2' y='2' width='32' height='32' rx='3' />
      <line x1='13' y1='2' x2='13' y2='34' />
      <line x1='24' y1='2' x2='24' y2='34' />
      <line x1='2' y1='13' x2='34' y2='13' />
      <line x1='2' y1='24' x2='34' y2='24' />
    </svg>
  );
}

/**
 * Live place-value blocks for the active column. Adding shows top blocks, bottom blocks, and any
 * block traded in from the right; taking away shows the working count (including ten traded blocks
 * when a trade is needed) with the bottom blocks crossed off.
 */
function ColumnBlocks({ operation, place, column }: { operation: Operation; place: number; column: Column }) {
  const name = COLUMN_NAMES[place] ?? strings.ones;
  if (operation === 'add') {
    const items: ('top' | 'bottom' | 'traded')[] = [
      ...Array.from({ length: column.top }, () => 'top' as const),
      ...Array.from({ length: column.bottom }, () => 'bottom' as const),
      ...Array.from({ length: column.incoming }, () => 'traded' as const),
    ];
    return (
      <div className='bs-blocks' data-place={place} aria-label={t(strings.blocksLabel)}>
        <span className='bs-blocks-title'>{t(name)}</span>
        <div className='bs-blocks-grid'>
          {items.map((tone, index) => (
            <PlaceBlock key={index} place={place} tone={tone} />
          ))}
        </div>
      </div>
    );
  }
  // Subtraction: `working` blocks total, with `bottom` crossed off as taken away.
  const kept = column.working - column.bottom;
  const baseKept = Math.min(kept, Math.max(0, column.top - column.incoming));
  const tradedKept = kept - baseKept;
  const items: ('top' | 'traded' | 'gone')[] = [
    ...Array.from({ length: baseKept }, () => 'top' as const),
    ...Array.from({ length: tradedKept }, () => 'traded' as const),
    ...Array.from({ length: column.bottom }, () => 'gone' as const),
  ];
  return (
    <div className='bs-blocks' data-place={place} aria-label={t(strings.blocksLabel)}>
      <span className='bs-blocks-title'>{t(name)}</span>
      <div className='bs-blocks-grid'>
        {items.map((tone, index) => (
          <PlaceBlock key={index} place={place} tone={tone} />
        ))}
      </div>
    </div>
  );
}

/**
 * The sum set out in columns under their names, with live place-value blocks beside it (faded at
 * higher levels and brought back on a miss), and a box under each column for the answer.
 */
export default function BigSumsActivity({ level, kit }: ActivityProps<SumLevel>) {
  const { columns, place, tried, hinted, explaining, hadMiss, done, write } = useColumns(kit, level);

  useEffect(() => {
    kit.setInstruction(question(level));
  }, [kit, level]);

  const width = String(Math.max(level.top, level.bottom, level.answer)).length;
  // Columns show with the largest place on the left.
  const places = Array.from({ length: width }, (_, index) => width - 1 - index);
  const shown = (column: number) => column < place || (explaining && column === place);
  const activeColumn = columns[place];
  const showBlocksNow = !done && activeColumn !== undefined && (level.showBlocks || hadMiss || explaining);

  /** What was traded above a column: a traded one, or the ten traded into this column. */
  function mark(column: number): string {
    const here = columns[column];
    const before = columns[column - 1];
    if (shown(column) && here?.outgoing === 1 && level.operation === 'subtract') return t(numberHandle(here.working));
    if (!shown(column - 1) || before?.outgoing !== 1) return '';
    return level.operation === 'add' ? t(numberHandle(1)) : `${t(math.minus)}${t(numberHandle(1))}`;
  }

  return (
    <div className='bs-stage'>
      <div className='bs-workspace' data-blocks={showBlocksNow}>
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
        {showBlocksNow && <ColumnBlocks operation={level.operation} place={place} column={activeColumn} />}
      </div>
      <span className='wk-visually-hidden'>{expression(level).map(t).join(' ')}</span>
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
