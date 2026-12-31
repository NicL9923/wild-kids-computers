import type { SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { numberHandle } from '../../../../core/strings/shared/index.ts';
import { strings as math } from '../../math/strings.ts';
import type { Column, Operation, SumLevel } from './level.ts';
import { strings } from './strings.ts';

/** A number up to 999 said in clips: "three", "hundred", "forty-two". */
function sayNumber(value: number): SpokenHandle[] {
  if (value <= 100) return [numberHandle(value)];
  const rest = value % 100;
  const hundreds = [numberHandle(Math.floor(value / 100)), strings.hundred];
  return rest === 0 ? hundreds : [...hundreds, numberHandle(rest)];
}

export function question({ operation, top, bottom }: SumLevel): SpokenHandle[] {
  const asked =
    operation === 'add'
      ? [strings.add, ...sayNumber(top), strings.and, ...sayNumber(bottom)]
      : [strings.take, ...sayNumber(bottom), strings.awayFrom, ...sayNumber(top)];
  return [...asked, strings.startOnes];
}

/** The sum up to its equals sign, with no part of the answer. */
export function expression({ operation, top, bottom }: SumLevel): SpokenHandle[] {
  const sign = operation === 'add' ? math.plus : math.minus;
  return [...sayNumber(top), sign, ...sayNumber(bottom), math.equals];
}

export function sentence(level: SumLevel): SpokenHandle[] {
  return [...expression(level), ...sayNumber(level.answer)];
}

export const COLUMN_NAMES = [strings.ones, strings.tens, strings.hundreds] as const;

/** Spoken reason for a common first-miss slip in a column, or null when none applies. */
export function whyColumnMiss(operation: Operation, place: number, column: Column, digit: number): SpokenHandle | null {
  if (operation === 'add') {
    if (column.incoming === 1 && digit === (column.top + column.bottom) % 10) return strings.rememberTradedIn;
    return null;
  }
  if (column.incoming === 1 && digit === (column.top + 10 * column.outgoing - column.bottom) % 10) {
    return strings.rememberTradedOut;
  }
  // Subtracted top from bottom upside down instead of trading.
  if (column.outgoing === 1 && digit === column.bottom - (column.top - column.incoming)) {
    return place === 1 ? strings.tradeHundred : strings.needTradeFirst;
  }
  return null;
}

/** Why a column's digit is what it is, a step at a time. */
export function whyColumn(operation: Operation, place: number, column: Column): SpokenHandle[][] {
  const { top, bottom, incoming, outgoing, working, digit } = column;
  const name = COLUMN_NAMES[place] ?? strings.ones;
  if (operation === 'add') {
    const tradedIn = incoming === 1 ? [math.plus, numberHandle(1)] : [];
    const tradeOut = outgoing === 1 ? [place === 0 ? strings.andTradeTen : strings.andTradeHundred] : [];
    return [
      [name],
      [numberHandle(top), math.plus, numberHandle(bottom), ...tradedIn, math.equals, numberHandle(working)],
      [strings.write, numberHandle(digit), ...tradeOut],
    ];
  }
  return [
    [name],
    ...(incoming === 1 ? [[strings.tradedOneOut]] : []),
    ...(outgoing === 1 ? [[place === 1 ? strings.tradeHundred : strings.tradeTen]] : []),
    [numberHandle(working), math.minus, numberHandle(bottom), math.equals, numberHandle(digit)],
  ];
}
