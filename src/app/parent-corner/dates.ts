import { t } from '../../core/strings/defineStrings.ts';
import { strings } from './strings.ts';

const medium = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

/** A moment as a date in words, or nothing for a time that is no date. */
export function formatDate(timestamp: number): string {
  const parsed = new Date(timestamp);
  return Number.isNaN(parsed.getTime()) ? '' : medium.format(parsed);
}

/** The name of a picture, for its alternative text. */
export function pictureName(timestamp: number): string {
  return `${t(strings.pictureItem)}, ${formatDate(timestamp)}`;
}
