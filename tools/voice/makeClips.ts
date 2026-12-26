import path from 'node:path';
import type { SpokenList } from './spokenList.ts';
import { isHeld, type ClipToCheck, type Verdict } from './verify.ts';

/**
 * The order in which `voice:generate` makes, checks, and writes clips. The recognizer, the speech
 * model, and the file system are handed in, so the order has a unit test.
 */

/** Clips made and checked together, so an interrupted run keeps what it has finished. */
const GROUP = 24;

type Clip = SpokenList['clips'][number];

/** A clip waiting in the staging folder to be heard. */
type Staged = ClipToCheck & { readonly entry: Clip; readonly attempt: number };

function isVowel(clip: Clip): boolean {
  return clip.ids.includes('letter-sounds.a');
}

/**
 * The committed clip of the sound "a", which the recognizer hears after a held consonant. Never
 * the staged one: that may be a take that failed. Undefined for a language with no letter sounds.
 */
export function vowelFile(list: SpokenList, clipDir: string): string | undefined {
  const clip = list.clips.find(isVowel)?.clip;
  return clip === undefined ? undefined : path.join(clipDir, clip);
}

export interface ClipMaker {
  readonly vowelFile: string | undefined;
  readonly exists: (file: string) => boolean;
  /** Makes one take with the lead-in at `attempt` or later. A string says why there is none. */
  readonly stage: (clip: Clip, attempt: number) => Promise<{ attempt: number; file: string } | string>;
  readonly check: (staged: readonly Staged[]) => Promise<Pick<Verdict<Staged>, 'clip' | 'heard' | 'result'>[]>;
  /** Writes a take that passed. */
  readonly promote: (file: string, clip: Clip) => void;
}

export async function makeClips(
  missing: readonly Clip[],
  maker: ClipMaker,
): Promise<{ written: number; failed: string[] }> {
  const failed: string[] = [];
  let written = 0;
  const fail = (clip: Clip, why: string) => failed.push(`${clip.ids.join(', ')} "${clip.speech}": ${why}`);

  // The sound "a" alone first, so it is written before anything is checked next to it.
  const others = missing.filter((clip) => !isVowel(clip));
  const groups = [
    missing.filter(isVowel),
    ...Array.from({ length: Math.ceil(others.length / GROUP) }, (_, index) =>
      others.slice(index * GROUP, (index + 1) * GROUP),
    ),
  ];

  for (const group of groups) {
    let waiting = group.map((clip) => ({ clip, attempt: 0, problem: '' }));
    if (maker.vowelFile === undefined || !maker.exists(maker.vowelFile)) {
      waiting = waiting.filter(({ clip }) => {
        // Only the held consonants are heard next to it.
        if (!isHeld(clip.ids)) return true;
        fail(clip, 'the sound "a" has no clip to check it against');
        return false;
      });
    }
    while (waiting.length > 0) {
      const staged: Staged[] = [];
      for (const { clip, attempt, problem } of waiting) {
        const made = await maker.stage(clip, attempt);
        if (typeof made === 'string') fail(clip, problem || made);
        else staged.push({ ...clip, ...made, entry: clip });
      }
      waiting = [];
      for (const { clip, heard, result } of await maker.check(staged)) {
        if (result === 'different') {
          waiting.push({ clip: clip.entry, attempt: clip.attempt + 1, problem: `heard "${heard}"` });
        } else {
          maker.promote(clip.file, clip.entry);
          written += 1;
        }
      }
    }
  }
  return { written, failed };
}
