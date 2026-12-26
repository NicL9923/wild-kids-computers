import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { z } from 'zod';
import type { Locale } from '../../src/core/strings/locale.ts';
import { phonemesOf } from './kokoro.ts';
import { recipeFor } from './render.ts';
import type { Recognizer } from './recognizer.ts';
import { isAccepted, planWindows, soundMatches, suspectsIn, wordsMatch, type Accepted } from './transcripts.ts';

/**
 * Checks that clips say what they should. The generator runs it on every new clip before it
 * writes it, and the round trip runs it on every committed clip.
 */

/** Longest window of joined clips. Whisper hears 30 s at once. */
const WINDOW_MS = 27_000;
const GAP_MS = 600;
/** Windows sent to the recognizer at once. It transcribes four in parallel. */
const BATCH = 8;
/**
 * How much of a held consonant is run into the vowel "a", in ms. The phoneme recognizer cannot
 * name most consonants alone or with a silence after them. Run into a vowel it names them, but not
 * at every length, so one of these is enough.
 */
const CONSONANT_MS = [150, 250, 400];

export interface ClipToCheck {
  readonly speech: string;
  /** What a phoneme override should be heard as. */
  readonly text?: string;
  readonly ids: readonly string[];
  /** The audio file. */
  readonly file: string;
}

export interface Verdict<T extends ClipToCheck = ClipToCheck> {
  readonly clip: T;
  readonly expected: string;
  readonly heard: string;
  readonly result: 'ok' | 'accepted' | 'different';
}

const acceptedSchema = z.array(z.object({ speech: z.string(), heard: z.string(), why: z.string().min(1) }));

export function readAccepted(file = new URL('accepted.json', import.meta.url)): Accepted[] {
  return acceptedSchema.parse(JSON.parse(readFileSync(file, 'utf8')));
}

/** The letter of a letter-sound clip, or undefined for any other clip. */
function letterOf(clip: ClipToCheck): string | undefined {
  return clip.ids.every((id) => id.startsWith('letter-sounds.')) ? clip.ids[0]?.split('.')[1] : undefined;
}

/** Whether a clip is a consonant drawn out, alone or after a burst, as in x. */
export function isHeld(ids: readonly string[]): boolean {
  const kind = recipeFor(ids)?.kind;
  return kind !== undefined && kind !== 'clipped';
}

/** The words a clip should be heard to say: its speech, or its display text for a phoneme override. */
export function expectedText(clip: ClipToCheck): string {
  return phonemesOf(clip.speech) === undefined ? clip.speech : (clip.text ?? clip.speech);
}

/** Changes when the rules that judge a clip change, so no verdict of older rules is kept. */
export function rulesDigest(): string {
  const hash = createHash('sha256');
  for (const source of ['transcripts.ts', 'spanishWords.ts', 'verify.ts', 'transcribe.py']) {
    hash.update(readFileSync(new URL(source, import.meta.url)));
  }
  return hash.digest('hex');
}

/** What has to be unchanged for an earlier pass of a clip to still hold. */
export function passKey(
  clip: ClipToCheck,
  { bytes, vowel, rules }: { readonly bytes: Buffer; readonly vowel: Buffer; readonly rules: string },
): string {
  const hash = createHash('sha256')
    .update(rules)
    .update(letterOf(clip) ?? expectedText(clip))
    .update('\0')
    .update(bytes);
  if (letterOf(clip) !== undefined && isHeld(clip.ids)) hash.update(vowel);
  return hash.digest('hex');
}

export interface CheckOptions<T extends ClipToCheck> {
  readonly recognizer: Recognizer;
  readonly accepted: readonly Accepted[];
  /** The clip of the sound "a", said after a held consonant so the recognizer can name it. */
  readonly vowelFile: string | undefined;
  /** The language the words are in. English when left out. */
  readonly lang?: Locale;
  /** Transcribe many clips together. Those that differ are transcribed again, alone. */
  readonly windows?: { readonly durationMs: (clip: T) => number };
  /** Called with the verdicts of each batch, so a long run can report and resume. */
  readonly onVerdicts?: (verdicts: readonly Verdict<T>[]) => void;
}

function batches<T>(items: readonly T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size),
  );
}

export async function checkClips<T extends ClipToCheck>(
  clips: readonly T[],
  options: CheckOptions<T>,
): Promise<Verdict<T>[]> {
  const { recognizer, accepted } = options;
  const verdicts: Verdict<T>[] = [];
  const report = (batch: Verdict<T>[]) => {
    verdicts.push(...batch);
    options.onVerdicts?.(batch);
  };
  const judge = (clip: T, heard: string, matches: boolean, expected: string): Verdict<T> => ({
    clip,
    expected,
    heard,
    result: matches ? 'ok' : isAccepted(accepted, clip.speech, heard) ? 'accepted' : 'different',
  });

  const judgeSound = (clip: T, takes: readonly string[]) => {
    const letter = letterOf(clip) ?? '';
    return judge(
      clip,
      takes.join(' | '),
      takes.some((take) => soundMatches(letter, take)),
      letter,
    );
  };
  const sounds = clips.filter((clip) => letterOf(clip) !== undefined);
  const lone = sounds.filter((clip) => !isHeld(clip.ids));
  for (const batch of batches(lone, BATCH)) {
    const heard = await recognizer.transcribe(
      'sounds',
      batch.map((clip) => [clip.file]),
      0,
    );
    report(batch.map((clip, index) => judgeSound(clip, [heard[index] ?? ''])));
  }
  for (const batch of batches(
    sounds.filter((clip) => isHeld(clip.ids)),
    BATCH,
  )) {
    const { vowelFile } = options;
    if (vowelFile === undefined) throw new Error('A held consonant needs the clip of the sound "a" next to it.');
    const windows = batch.map((clip) => [clip.file, vowelFile]);
    const takes: string[][] = [];
    for (const consonantMs of CONSONANT_MS) takes.push(await recognizer.transcribe('sounds', windows, 0, consonantMs));
    report(
      batch.map((clip, index) =>
        judgeSound(
          clip,
          takes.map((heard) => heard[index] ?? ''),
        ),
      ),
    );
  }

  const words = clips.filter((clip) => letterOf(clip) === undefined);
  const alone: T[] = [];
  if (options.windows === undefined) alone.push(...words);
  else {
    // A clip with a recorded difference is judged alone whatever its window said, so its verdict
    // never depends on which clips it sits between. It stays in the window, so that recording a
    // difference moves no other clip.
    const recorded = new Set(accepted.map((entry) => entry.speech));
    const windows = planWindows(words, options.windows.durationMs, WINDOW_MS, GAP_MS);
    for (const batch of batches(windows, BATCH)) {
      const heard = await recognizer.transcribe(
        'words',
        batch.map((window) => window.map((clip) => clip.file)),
        GAP_MS,
      );
      for (const [index, window] of batch.entries()) {
        const suspects = new Set(suspectsIn(window.map(expectedText), heard[index] ?? '', options.lang));
        const doubtful = (clip: T, position: number) => suspects.has(position) || recorded.has(clip.speech);
        report(
          window
            .filter((clip, position) => !doubtful(clip, position))
            .map((clip) => ({ clip, expected: expectedText(clip), heard: expectedText(clip), result: 'ok' as const })),
        );
        alone.push(...window.filter(doubtful));
      }
    }
  }
  for (const batch of batches(alone, BATCH)) {
    const heard = await recognizer.transcribe(
      'words',
      batch.map((clip) => [clip.file]),
      GAP_MS,
    );
    report(
      batch.map((clip, index) => {
        const said = heard[index] ?? '';
        const expected = expectedText(clip);
        return judge(clip, said, wordsMatch(expected, said, options.lang), expected);
      }),
    );
  }
  return verdicts;
}
