import { describe, expect, it } from 'vitest';
import type { Recognizer } from './recognizer.ts';
import { checkClips, readAccepted, type ClipToCheck } from './verify.ts';

/**
 * A recognizer that hears what each file is said to hold. A window holds its files' words in
 * order, like the joined audio. `file@250` is what a file is heard as when 250 ms of it are
 * run into the next one.
 */
function fakeRecognizer(heard: Record<string, string>) {
  const calls: { model: string; windows: string[][]; consonantMs: number | undefined }[] = [];
  const recognizer: Recognizer = {
    transcribe(model, windows, _gapMs, consonantMs) {
      calls.push({ model, windows: windows.map((files) => [...files]), consonantMs });
      return Promise.resolve(
        windows.map((files) =>
          files
            .map((file) => heard[`${file}@${String(consonantMs)}`] ?? heard[file] ?? '')
            .join(' ')
            .trim(),
        ),
      );
    },
    close() {},
  };
  return { recognizer, calls };
}

const clip = (file: string, speech: string, id = `test.${file}`): ClipToCheck => ({ file, speech, ids: [id] });
const results = (verdicts: { clip: ClipToCheck; result: string }[]) =>
  Object.fromEntries(verdicts.map((verdict) => [verdict.clip.file, verdict.result]));

describe('checkClips', () => {
  it('fails a clip that lost its first word', async () => {
    const { recognizer } = fakeRecognizer({ a: 'See a bee.', b: 'Look again.' });
    const verdicts = await checkClips([clip('a', 'I see a bee.'), clip('b', 'Look again.')], {
      recognizer,
      accepted: [],
      vowelFile: 'vowel',
    });
    expect(results(verdicts)).toEqual({ a: 'different', b: 'ok' });
  });

  it('passes a difference that is recorded as accepted', async () => {
    const { recognizer } = fakeRecognizer({ a: 'Chacks.' });
    const verdicts = await checkClips([clip('a', 'Checks')], {
      recognizer,
      accepted: [{ speech: 'Checks', heard: 'chacks', why: 'x' }],
      vowelFile: 'vowel',
    });
    expect(results(verdicts)).toEqual({ a: 'accepted' });
  });

  it('expects a phoneme override to be heard as its display text', async () => {
    const { recognizer } = fakeRecognizer({ a: 'with' });
    const verdicts = await checkClips([{ ...clip('a', '/wˈɪθ/'), text: 'with' }], {
      recognizer,
      accepted: [],
      vowelFile: 'vowel',
    });
    expect(results(verdicts)).toEqual({ a: 'ok' });
  });

  it('transcribes joined clips once, and only the doubtful ones again alone', async () => {
    const { recognizer, calls } = fakeRecognizer({ a: 'One.', b: 'See a bee.', c: 'Three.' });
    const verdicts = await checkClips([clip('a', 'One.'), clip('b', 'I see a bee.'), clip('c', 'Three.')], {
      recognizer,
      accepted: [],
      vowelFile: 'vowel',
      windows: { durationMs: () => 1000 },
    });
    expect(calls.map((call) => call.windows)).toEqual([[['a', 'b', 'c']], [['b']]]);
    expect(results(verdicts)).toEqual({ a: 'ok', b: 'different', c: 'ok' });
  });

  // In a window the recognizer may hear the same clip right, and then the verdict, and whether
  // the accepted entry is still needed, would depend on which clips it happened to sit between.
  it('always hears alone a clip with a recorded difference', async () => {
    const { recognizer, calls } = fakeRecognizer({ a: 'Chacks.', b: 'One.' });
    const verdicts = await checkClips([clip('a', 'Checks'), clip('b', 'One.')], {
      recognizer,
      accepted: [{ speech: 'Checks', heard: 'chacks', why: 'x' }],
      vowelFile: 'vowel',
      windows: { durationMs: () => 1000 },
    });
    // Still joined too, so recording a difference never moves other clips to another window.
    expect(calls.map((call) => call.windows)).toEqual([[['a', 'b']], [['a']]]);
    expect(results(verdicts)).toEqual({ a: 'accepted', b: 'ok' });
  });

  it('judges a lone letter sound by its first sound', async () => {
    const { recognizer, calls } = fakeRecognizer({ b: 'p ə', d: 'd ə' });
    const verdicts = await checkClips([clip('b', '/bə/', 'letter-sounds.b'), clip('d', '/də/', 'letter-sounds.d')], {
      recognizer,
      accepted: [],
      vowelFile: 'vowel',
    });
    expect(calls).toEqual([{ model: 'sounds', windows: [['b'], ['d']], consonantMs: undefined }]);
    expect(results(verdicts)).toEqual({ b: 'different', d: 'ok' });
  });

  it('runs a held consonant into the vowel, at more than one length, and takes any that names it', async () => {
    const { recognizer, calls } = fakeRecognizer({ m: 'n', 'm@250': 'm', r: 'l', vowel: 'aː' });
    const verdicts = await checkClips([clip('m', '/mːː/', 'letter-sounds.m'), clip('r', '/ɹːː/', 'letter-sounds.r')], {
      recognizer,
      accepted: [],
      vowelFile: 'vowel',
    });
    expect(calls.map((call) => [call.windows, call.consonantMs])).toEqual(
      [150, 250, 400].map((ms) => [
        [
          ['m', 'vowel'],
          ['r', 'vowel'],
        ],
        ms,
      ]),
    );
    expect(results(verdicts)).toEqual({ m: 'ok', r: 'different' });
    expect(verdicts.find((verdict) => verdict.clip.file === 'r')?.heard).toBe('l aː | l aː | l aː');
  });

  it('reports each batch as it is judged, so a long run can resume', async () => {
    const { recognizer } = fakeRecognizer({ a: 'One.' });
    const seen: string[] = [];
    await checkClips([clip('a', 'One.')], {
      recognizer,
      accepted: [],
      vowelFile: 'vowel',
      onVerdicts: (verdicts) => seen.push(...verdicts.map((verdict) => verdict.result)),
    });
    expect(seen).toEqual(['ok']);
  });
});

describe('accepted.json', () => {
  it('gives every accepted difference a reason', () => {
    for (const entry of readAccepted()) expect(entry.why.length).toBeGreaterThan(10);
  });
});
