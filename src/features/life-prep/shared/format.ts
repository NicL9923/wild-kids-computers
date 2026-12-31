import { t, type StringHandle } from '../../../core/strings/defineStrings.ts';
import { strings as shared } from './strings.ts';

/** Pure string-joining helpers for JSX so no literal templates appear inline in TSX. */
export const pairColon = (left: string, right: string): string => `${left}: ${right}`;
export const pairComma = (left: string, right: string): string => `${left}, ${right}`;
export const pairSpace = (left: string, right: string): string => `${left} ${right}`;
export const withParen = (main: string, detail: string): string => `${main} (${detail})`;
export const numberedLine = (index: number, text: string): string => `${String(index + 1)}. ${text}`;
export const clauseIndex = (index: number): string => `${String(index + 1)}.`;
export const hoursAtRate = (hours: number, rateText: string): string => `${String(hours)} hrs × ${rateText}`;
export const maxCapLabel = (label: string, amountText: string): string => `${label} ≤ ${amountText}`;
export const stepText = (step: number, total: number): string =>
  `${t(shared.stepPrefix)} ${String(step)} ${t(shared.ofSeparator)} ${String(total)}`;
export const unitCount = (units: number, unitLabel: string): string => `${String(units)} ${unitLabel}`;
export const withSuffix = (value: string, suffix: StringHandle): string => `${value}${t(suffix)}`;
