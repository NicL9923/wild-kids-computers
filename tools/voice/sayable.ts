/**
 * Writes an English speech the way a person reads it aloud, for the phonemizer. espeak reads "$40"
 * as "dollar forty", "911" as "nine hundred eleven", and the letter in "View A says" as "uh", and
 * the punctuation split in kokoro.ts would cut "14,000" and "1.5" in two. Pure, and only the
 * voice sees the result: the clip's name and the words on screen stay as written.
 */

/** Numbers people say one digit at a time. A child must hear "nine one one". */
const DIGIT_BY_DIGIT = /\b(?:911|988)\b/g;

/** Nouns that an amount describes, as in "the fourteen thousand dollar standard deduction". */
const AMOUNT_BEFORE_A_NOUN = /^[ -](?:standard|pack|bill|limit|budget|fee|coin|card)\b/;

/** espeak reads "eigh" as the name of the letter A, wherever it stands. */
const LETTER_A = 'eigh';

function dollars(amount: string, cents: string | undefined, after: string): string {
  const whole = amount.replaceAll(',', '');
  const unit = whole === '1' || AMOUNT_BEFORE_A_NOUN.test(after) ? 'dollar' : 'dollars';
  return cents === undefined || cents === '00'
    ? `${whole} ${unit}`
    : `${whole} ${unit} and ${String(Number(cents))} cents`;
}

/** Minutes past the hour: "5" is "oh 5", and a full hour has none. */
function minutes(value: string): string {
  if (value === '00') return "o'clock";
  return value.startsWith('0') ? `oh ${value.slice(1)}` : value;
}

export function sayable(speech: string): string {
  return speech
    .replaceAll(
      /\$(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{2}))?/g,
      (match: string, amount: string, cents: string | undefined, at: number) =>
        dollars(amount, cents, speech.slice(at + match.length)),
    )
    .replaceAll(/(?<=\d),(?=\d{3}\b)/g, '')
    .replaceAll(DIGIT_BY_DIGIT, (digits) => digits.replaceAll(/(?<=\d)(?=\d)/g, ' '))
    .replaceAll(/\b(\d{1,2}):(\d{2})\b/g, (_, hour: string, past: string) => `${hour} ${minutes(past)}`)
    .replaceAll(/\b(\d{4})-(\d{4})\b/g, '$1 to $2')
    .replaceAll(/\b(1[1-9])(0[1-9]|[1-9]\d)\b(?! ?(?:to|degrees))/g, (_, century: string, year: string) =>
      year.startsWith('0') ? `${century} oh ${year.slice(1)}` : `${century} ${year}`,
    )
    .replaceAll(/(?<=\d)\.(?=\d)/g, ' point ')
    .replaceAll(/\bAPR\b/g, `${LETTER_A} P R`)
    .replaceAll(/(?<=\p{L} )A(?= \p{L})/gu, LETTER_A)
    // The label of a button after "press". Run together, its "I" was dropped.
    .replaceAll(/\bpress I (?=found\b)/g, 'press, I ');
}
