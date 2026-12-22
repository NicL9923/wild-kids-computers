import { describe, expect, it } from 'vitest';
import type { Recognizer } from './recognizer.ts';
import { checkClips, readAccepted, type ClipToCheck } from './verify.ts';

/**
 * A recognizer that hears what each file is said to hold. A window holds its files' words in
 * order, like the joined audio.
 */
function fakeRecognizer(heard: Record<string, string>) {
  const calls: { model: string; windows: string[][] }[] = [];
  const recognizer: Recognizer = {
    transcribe(model, windows) {
      calls.push({ model, windows: windows.map((files) => [...files]) });
      return Promise.resolve(
        windows.map((files) =>
          files
            .map((file) => heard[file] ?? '')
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

  it('judges a letter sound by its first sound, and says a vowel after a held one', async () => {
    const { recognizer, calls } = fakeRecognizer({ m: 'm', b: 'p ə', vowel: 'aː' });
    const verdicts = await checkClips([clip('m', '/mːː/', 'letter-sounds.m'), clip('b', '/bə/', 'letter-sounds.b')], {
      recognizer,
      accepted: [],
      vowelFile: 'vowel',
    });
    expect(calls).toEqual([{ model: 'sounds', windows: [['m', 'vowel'], ['b']] }]);
    expect(results(verdicts)).toEqual({ m: 'ok', b: 'different' });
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
