import { BACKSPACE, ENTER, LESSONS, SHIFT } from './lessons.ts';
import { MISSED_KEPT } from './state.ts';

/**
 * Review of missed keys. The course remembers the characters a child typed wrong lately, and ends
 * a lesson with one more line made of words that use them. A key typed right in that line is
 * forgiven.
 */

/** How many different keys one review line practices. */
const REVIEW_KEYS = 3;
/** Words for each of them. */
const WORDS_PER_KEY = 3;
const LINE_LENGTH = 48;

/** Stored inside `missed` so a missed Shift keeps its own entry without changing the saved schema. */
export const SHIFT_MARK = '^';

/** The history after a line: each key missed is added, each one forgiven is taken out once. */
export function updateMissed(missed: string, added: readonly string[], forgiven: readonly string[]): string {
  const kept = Array.from(missed);
  for (const char of forgiven) {
    const token = char === SHIFT_MARK ? SHIFT_MARK : char.toLowerCase();
    const at = kept.indexOf(token);
    if (at !== -1) kept.splice(at, 1);
  }
  kept.push(
    ...added.filter((char) => char !== ' ').map((char) => (char === SHIFT_MARK ? SHIFT_MARK : char.toLowerCase())),
  );
  return kept.slice(-MISSED_KEPT).join('');
}

/** A line that practices the keys missed most, from the lessons up to this one, or null. */
export function reviewLine(missed: string, lesson: number): string | null {
  const taught = LESSONS.slice(0, lesson + 1);
  const hasShift = taught.some((entry) => entry.newKeys.includes(SHIFT));
  const known = new Set(
    taught.flatMap((entry) => entry.newKeys).filter((key) => key !== SHIFT && key !== ENTER && key !== BACKSPACE),
  );
  if (hasShift) known.add(SHIFT_MARK);
  const counts = new Map<string, number>();
  for (const char of missed) if (known.has(char)) counts.set(char, (counts.get(char) ?? 0) + 1);
  const worst = [...counts].toSorted((a, b) => b[1] - a[1]).slice(0, REVIEW_KEYS);
  if (worst.length === 0) return null;

  const rawWords = taught.flatMap((entry) => entry.lines.flatMap((line) => line.split(/\s+/)));
  const lowerWords = [...new Set(rawWords.map((word) => word.toLowerCase()))];
  const letterWords = [
    ...new Set(
      taught.flatMap((entry) =>
        entry.lines.flatMap((line) =>
          line
            .toLowerCase()
            .split(/[ /]+/)
            .map((word) => word.replaceAll(/[^a-z]/g, '')),
        ),
      ),
    ),
  ];
  const capitalWords = [
    ...new Set(
      rawWords.map((word) => word.replaceAll(/[^A-Za-z]/g, '')).filter((word) => word.length > 1 && /[A-Z]/.test(word)),
    ),
  ];
  const picked: string[] = [];
  for (const [key] of worst) {
    if (key === SHIFT_MARK) {
      const using = capitalWords.filter((word) => !picked.includes(word));
      picked.push(...using.slice(-WORDS_PER_KEY));
      continue;
    }
    // A letter is practiced in words without punctuation; a punctuation key in words that have it.
    const candidates = /[a-z]/.test(key) ? letterWords : lowerWords;
    const using = candidates.filter((word) => word.length > 1 && word.includes(key) && !picked.includes(word));
    // The newest lessons' words come last.
    picked.push(...[...new Set(using)].slice(-WORDS_PER_KEY));
    if (using.length === 0) picked.push(key.repeat(3));
  }

  let line = '';
  for (const word of picked) {
    const next = line === '' ? word : `${line} ${word}`;
    if (next.length <= LINE_LENGTH) line = next;
  }
  return line === '' ? null : line;
}

/** A child may go on whenever they like; the course suggests it when few keys went wrong. */
export const readyForNext = (right: number, wrong: number): boolean => wrong <= (right + wrong) * 0.1;
