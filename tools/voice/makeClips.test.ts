import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { makeClips, vowelFile, type ClipMaker } from './makeClips.ts';
import type { SpokenList } from './spokenList.ts';

type Clip = SpokenList['clips'][number];

const clip = (name: string, id: string): Clip => ({ clip: `${name}.ogg`, speech: name, ids: [id] });
const vowel = clip('a', 'letter-sounds.a');
const held = clip('m', 'letter-sounds.m');
const word = clip('dog', 'test.dog');
const list: SpokenList = {
  profile: { model: 'm', voice: 'v', speed: 1, revision: 1 },
  clips: [held, word, vowel],
};

/** A generator whose clips are only names. `refused` holds the clips the recognizer rejects. */
function fakeMaker(committed: string[], refused: readonly string[] = []) {
  const clips = new Set(committed);
  const checks: { clips: string[]; vowelThere: boolean }[] = [];
  const maker: ClipMaker = {
    vowelFile: path.join('clips', vowel.clip),
    exists: (file) => clips.has(file),
    stage: (entry, attempt) =>
      Promise.resolve(attempt > 0 ? 'no lead-in left' : { attempt, file: path.join('staging', entry.clip) }),
    check: (staged) => {
      checks.push({
        clips: staged.map((made) => made.entry.clip),
        vowelThere: clips.has(path.join('clips', vowel.clip)),
      });
      return Promise.resolve(
        staged.map((made) => ({
          clip: made,
          heard: 'x',
          result: refused.includes(made.entry.clip) ? ('different' as const) : ('ok' as const),
        })),
      );
    },
    promote: (_file, entry) => clips.add(path.join('clips', entry.clip)),
  };
  return { maker, checks };
}

describe('vowelFile', () => {
  it('is always the committed clip, never one still waiting in the staging folder', () => {
    expect(vowelFile(list, 'clips')).toBe(path.join('clips', 'a.ogg'));
  });
});

describe('makeClips', () => {
  it('writes the sound "a" before any held consonant is checked next to it', async () => {
    const { maker, checks } = fakeMaker([]);
    const made = await makeClips([held, word, vowel], maker);
    expect(checks).toEqual([
      { clips: ['a.ogg'], vowelThere: false },
      { clips: ['m.ogg', 'dog.ogg'], vowelThere: true },
    ]);
    expect(made).toEqual({ written: 3, failed: [] });
  });

  it('does not check or write a held consonant when the sound "a" has no good clip', async () => {
    const { maker, checks } = fakeMaker([], ['a.ogg']);
    const made = await makeClips([held, word, vowel], maker);
    expect(checks.flatMap((check) => check.clips)).not.toContain('m.ogg');
    expect(made.written).toBe(1);
    expect(made.failed).toEqual([
      'letter-sounds.a "a": heard "x"',
      'letter-sounds.m "m": the sound "a" has no clip to check it against',
    ]);
  });

  it('checks a held consonant against the committed "a" when its new take fails', async () => {
    const { maker } = fakeMaker([path.join('clips', 'a.ogg')], ['a.ogg']);
    const made = await makeClips([held, vowel], maker);
    expect(made).toEqual({ written: 1, failed: ['letter-sounds.a "a": heard "x"'] });
  });
});
