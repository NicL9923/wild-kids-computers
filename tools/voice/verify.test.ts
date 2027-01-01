import { describe, expect, it } from 'vitest';
import type { Recognizer } from './recognizer.ts';
import { checkClips, passKey, readAccepted, type ClipToCheck } from './verify.ts';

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

  describe('a short Spanish clip heard wrong alone', () => {
    const lead = { file: import.meta.filename, speech: 'Escribe la palabra.' };
    const check = async (heard: Record<string, string>, clips: ClipToCheck[]) => {
      const { recognizer, calls } = fakeRecognizer({ [lead.file]: 'Escribe la palabra.', ...heard });
      const verdicts = await checkClips(clips, { recognizer, accepted: [], vowelFile: undefined, lang: 'es', lead });
      return { results: results(verdicts), calls };
    };

    it('is heard again after the lead, and fails when that is wrong too', async () => {
      const { results: found, calls } = await check({ a: 'hombre', b: 'sombre' }, [
        clip('a', 'hombre'),
        clip('b', 'hombre'),
      ]);
      expect(found).toEqual({ a: 'ok', b: 'different' });
      expect(calls.at(-1)?.windows).toEqual([[lead.file, 'b']]);
    });

    it('passes when it is right after the lead', async () => {
      const { recognizer } = fakeRecognizer({});
      const verdicts = await checkClips([clip('a', 'hombre')], {
        recognizer: {
          ...recognizer,
          transcribe: (_model, windows) =>
            Promise.resolve(windows.map((files) => (files.length === 2 ? 'Escribe la palabra hombre.' : 'Gracias.'))),
        },
        accepted: [],
        vowelFile: undefined,
        lang: 'es',
        lead,
      });
      expect(results(verdicts)).toEqual({ a: 'ok' });
    });

    it('leaves a sentence to stand alone', async () => {
      const { results: found, calls } = await check({ a: 'Toca el oso.' }, [clip('a', 'Toca el pozo ahora.')]);
      expect(found).toEqual({ a: 'different' });
      expect(calls).toHaveLength(1);
    });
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

  it('hears alone a silent clip whose only word ends the clip before it', async () => {
    const { recognizer } = fakeRecognizer({ a: 'I see a bee.', b: '' });
    const verdicts = await checkClips([clip('a', 'I see a bee.'), clip('b', 'Bee.')], {
      recognizer,
      accepted: [],
      vowelFile: 'vowel',
      windows: { durationMs: () => 1000 },
    });
    expect(results(verdicts)).toEqual({ a: 'ok', b: 'different' });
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

  it('judges a letter sound as a letter when a word part shares its clip', async () => {
    const { recognizer, calls } = fakeRecognizer({ 's@250': 's', vowel: 'aː' });
    const shared = { file: 's', speech: '/sːː/', ids: ['word-parts.affix-s', 'letter-sounds.s'] };
    const verdicts = await checkClips([shared], { recognizer, accepted: [], vowelFile: 'vowel' });
    expect(calls.every((call) => call.model === 'sounds')).toBe(true);
    expect(results(verdicts)).toEqual({ s: 'ok' });
  });

  it('runs a held consonant into the vowel, at more than one length, and takes any that names it', async () => {
    const { recognizer, calls } = fakeRecognizer({ m: 'n', 'm@250': 'm', n: 'l', vowel: 'aː' });
    const verdicts = await checkClips([clip('m', '/mːː/', 'letter-sounds.m'), clip('n', '/nːː/', 'letter-sounds.n')], {
      recognizer,
      accepted: [],
      vowelFile: 'vowel',
    });
    expect(calls.map((call) => [call.windows, call.consonantMs])).toEqual(
      [150, 250, 400].map((ms) => [
        [
          ['m', 'vowel'],
          ['n', 'vowel'],
        ],
        ms,
      ]),
    );
    expect(results(verdicts)).toEqual({ m: 'ok', n: 'different' });
    expect(verdicts.find((verdict) => verdict.clip.file === 'n')?.heard).toBe('l aː | l aː | l aː');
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

describe('passKey', () => {
  const bytes = Buffer.from('audio');
  const vowel = Buffer.from('the sound a');
  const key = (checked: ClipToCheck, changed: { bytes?: Buffer; vowel?: Buffer; rules?: string } = {}) =>
    passKey(checked, { bytes, vowel, rules: 'rules 1', ...changed });
  const spoken = { ...clip('h', 'plus'), text: '+' };
  const held = { ...clip('m', '/mːː/', 'letter-sounds.m'), text: 'm' };
  const stop = { ...clip('b', '/bə/', 'letter-sounds.b'), text: 'b' };

  it('changes with the clip, the words expected of it, and the checking rules', () => {
    const before = key(spoken);
    expect(key(spoken)).toBe(before);
    expect(key(spoken, { bytes: Buffer.from('other') })).not.toBe(before);
    expect(key({ ...spoken, speech: 'add' })).not.toBe(before);
    expect(key(spoken, { rules: 'rules 2' })).not.toBe(before);
  });

  it('expects the display text of a phoneme override, as the check does', () => {
    const override = { ...clip('w', '/wˈɪθ/'), text: 'with' };
    expect(key({ ...override, text: 'width' })).not.toBe(key(override));
  });

  it('changes with the vowel clip only for a held sound, which is heard next to it', () => {
    const other = { vowel: Buffer.from('a new a') };
    expect(key(held, other)).not.toBe(key(held));
    expect(key(stop, other)).toBe(key(stop));
    expect(key(spoken, other)).toBe(key(spoken));
  });
});

describe('accepted.json', () => {
  it('gives every accepted difference a reason', () => {
    for (const entry of readAccepted()) expect(entry.why.length).toBeGreaterThan(10);
  });
});
