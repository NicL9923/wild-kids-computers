import type { Locale } from './locale.ts';

/**
 * The parts of a spoken instruction written as one line. Parts are whole clips, such as a number
 * or a phrase, so the joins need the punctuation a reader expects: a full stop before a part
 * that is a sentence of its own, commas between numbers in a row, a decimal point against its
 * digits, hundreds written as one numeral, a capital at the start, and a mark at the end.
 */

const ENDED = /[.?!:,]$/;
const SENTENCE_EN = /^[A-Z].*[.?!]$/;
const SENTENCE_ES = /^[¿¡A-ZÁÉÍÓÚÜÑ].*[.?!]$/;
const NUMBER = /^\d+$/;
const DIGIT = /^\d$/;
const UNDER_HUNDRED = /^\d{1,2}$/;
const ASKS_EN = /^(?:How|What|Which|Where|Who|When)\b/;

export function joinSpoken(parts: readonly string[], locale: Locale = 'en'): string {
  const sentencePattern = locale === 'es' ? SENTENCE_ES : SENTENCE_EN;
  let line = '';
  let previous = '';
  let decimal = false;
  let hundreds = false;
  for (const part of parts) {
    const rest = locale === 'en' && hundreds && UNDER_HUNDRED.test(part);
    hundreds = locale === 'en' && part === 'hundred' && DIGIT.test(previous);
    if (hundreds) line += '00';
    else if (rest) line = line.slice(0, -part.length) + part;
    else if (part === '.') {
      line += part;
      decimal = true;
    } else if (decimal && DIGIT.test(part)) {
      line += part;
    } else {
      decimal = false;
      if (line === '') line = part;
      else {
        if (!ENDED.test(line) && sentencePattern.test(part)) line += '.';
        else if (NUMBER.test(previous) && NUMBER.test(part)) line += ',';
        line += ` ${part}`;
      }
    }
    previous = part;
  }
  if (line === '') return line;
  if (locale === 'es') {
    const first = line.charAt(0);
    const capital = first === '¿' || first === '¡' ? line : first.toUpperCase() + line.slice(1);
    if (ENDED.test(capital)) return capital;
    return `${capital}.`;
  }
  const capital = line.charAt(0).toUpperCase() + line.slice(1);
  if (ENDED.test(capital)) return capital;
  return `${capital}${ASKS_EN.test(capital) ? '?' : '.'}`;
}
