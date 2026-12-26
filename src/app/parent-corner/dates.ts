import { getActiveLocale, t } from '../../core/strings/defineStrings.ts';
import { LOCALE_TAGS } from '../../core/strings/locale.ts';
import { strings } from './strings.ts';

const mediumEn = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const mediumEs = new Intl.DateTimeFormat(LOCALE_TAGS.es, { dateStyle: 'medium' });

/** A moment as a date in words in the active locale, or nothing for a time that is no date. */
export function formatDate(timestamp: number): string {
  const parsed = new Date(timestamp);
  if (Number.isNaN(parsed.getTime())) return '';
  return (getActiveLocale() === 'es' ? mediumEs : mediumEn).format(parsed);
}

/** The name of a picture, for its alternative text. */
export function pictureName(timestamp: number): string {
  return `${t(strings.pictureItem)}, ${formatDate(timestamp)}`;
}
