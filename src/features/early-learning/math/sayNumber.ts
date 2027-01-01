import type { SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { numberHandle } from '../../../core/strings/shared/index.ts';
import type { ChoiceItem } from '../choice/ChoiceRow.tsx';
import { strings as math } from './strings.ts';

/**
 * Spoken clips for whole numbers from -999 to 1000, built from the shared 0 to 100 clips plus
 * "negative", "hundred", and "thousand".
 */
export function sayInteger(value: number): SpokenHandle[] {
  if (!Number.isInteger(value) || value < -999 || value > 1000) {
    throw new RangeError(`sayInteger supports whole numbers from -999 to 1000, not ${String(value)}.`);
  }
  if (value < 0) return [math.negative, ...sayInteger(-value)];
  if (value === 1000) return [numberHandle(1), math.thousand];
  if (value <= 100) return [numberHandle(value)];
  const hundreds = Math.floor(value / 100);
  const rest = value % 100;
  const base: SpokenHandle[] = [numberHandle(hundreds), math.hundred];
  return rest === 0 ? base : [...base, numberHandle(rest)];
}

/** Formats an integer for display, using a real minus sign for negatives. */
export function formatInteger(value: number): string {
  return value < 0 ? `−${String(-value)}` : String(value);
}

/** Spoken clips for a whole-number percent from 0 to 1000. */
export function sayPercent(value: number): SpokenHandle[] {
  return [...sayInteger(value), math.percent];
}

/** Formats a percent for display, e.g. "25%". */
export function formatPercent(value: number): string {
  return `${formatInteger(value)}%`;
}

/** Choice items for integers outside 0 to 100 (negatives or up to 1000), with optional `why` lines. */
export function integerItems(
  choices: readonly number[],
  whyFor?: (choice: number) => SpokenHandle | readonly SpokenHandle[] | undefined,
): ChoiceItem<number>[] {
  return choices.map((choice) => {
    const why = whyFor?.(choice);
    return {
      key: choice,
      content: formatInteger(choice),
      say: sayInteger(choice),
      ...(why === undefined ? {} : { why }),
    };
  });
}
