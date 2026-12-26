import { describe, expect, it } from 'vitest';
import { synthesisInput, toKokoroPhonemesFor, toKokoroSpanishPhonemes } from './kokoro.ts';
import { cutSpan, spanishTakes } from './spanishVoice.ts';
import { parseVoiceLang } from './spokenList.ts';

const echo = (text: string) => Promise.resolve(text);

describe('Spanish voice synthesis helpers', () => {
  it('preserves Spanish r, tap ɾ, and velar x while mapping affricates', () => {
    expect(toKokoroSpanishPhonemes('tʃˈoɾo pˈero kˈaxa')).toBe('ʧˈoɾo pˈero kˈaxa');
    expect(toKokoroPhonemesFor('es', 'rˈoxo')).toBe('rˈoxo');
    expect(toKokoroPhonemesFor('en', 'rˈɛd')).toBe('ɹˈɛd');
  });

  it('says borrowed words as Spanish speakers do, and leaves words like them alone', () => {
    expect(toKokoroSpanishPhonemes('enkwˈɛntɾa el mˈowse.')).toBe('enkwˈɛntɾa el mˈaʊs.');
    expect(toKokoroSpanishPhonemes('¿dexˈaɾ la ˈapp?')).toBe('¿dexˈaɾ la ˈap?');
    expect(toKokoroSpanishPhonemes('kon las ˈapps ðe xuɣˈete')).toBe('kon las ˈaps ðe xuɣˈete');
    expect(toKokoroSpanishPhonemes('el tʃˈefe')).toBe('el ʧˈefe');
  });

  it('says the letter V by its name, and no V inside a word', async () => {
    expect(await synthesisInput('Toca Control y V.', echo, undefined, 'es')).toBe('Toca Control y uve.');
    expect(await synthesisInput('Venus y Ve.', echo, undefined, 'es')).toBe('Venus y Ve.');
  });

  it('uses no lead-in for Spanish and does not apply English-only phrase commas or I/Z rules', async () => {
    const out = await synthesisInput('¡Hola! ¿Me escuchas?', echo, undefined, 'es');
    expect(out).toBe('¡Hola! ¿Me escuchas?');
  });

  it('says a short speech between other words first, and a sentence on its own first', () => {
    expect(spanishTakes('hombre')[0]).not.toBeNull();
    expect(spanishTakes('hombre')).toContain(null);
    expect(spanishTakes('Haz clic en la vaca.')[0]).toBeNull();
    expect(spanishTakes('Haz clic en la vaca.').length).toBe(spanishTakes('hombre').length);
  });

  it('parses --lang flag and defaults to en', () => {
    expect(parseVoiceLang([], '')).toBe('en');
    expect(parseVoiceLang(['--lang', 'es'], '')).toBe('es');
    expect(parseVoiceLang([], 'es')).toBe('es');
    expect(() => parseVoiceLang(['--lang', 'fr'], '')).toThrow('Unsupported voice language');
  });
});

/** One loud block for each level. */
const audio = (levels: readonly number[], step: number) =>
  Float32Array.from(levels.flatMap((level) => Array<number>(step).fill(level)));

describe('cutSpan', () => {
  const RATE = 1000;
  it('cuts out only the speech, in the silences beside it', () => {
    // The model's own token, a word, a mark, a space, the speech, a mark, a space, a word, and an end.
    const levels = [0, 0.9, 0, 0, 0.5, 0, 0, 0.7, 0];
    const cut = cutSpan(audio(levels, 100), Array<number>(9).fill(4), { start: 4, end: 5 }, RATE);
    expect(cut.filter((sample) => sample === 0.5).length).toBeGreaterThanOrEqual(100);
    expect(cut.some((sample) => sample > 0.5)).toBe(false);
  });

  it('follows the lengths of the phonemes, not their number', () => {
    const samples = Float32Array.from([
      ...audio([0.9], 300),
      ...audio([0], 100),
      ...audio([0.5], 200),
      ...audio([0], 200),
      ...audio([0.7], 100),
    ]);
    const cut = cutSpan(samples, [0, 30, 5, 5, 20, 5, 15, 10, 0], { start: 4, end: 5 }, RATE);
    expect(cut.filter((sample) => sample === 0.5)).toHaveLength(200);
    expect(cut.some((sample) => sample > 0.5)).toBe(false);
  });

  it('fades out where no silence follows the speech', () => {
    const cut = cutSpan(
      audio([0, 0.9, 0, 0, 0.5, 0.5, 0.5, 0.5, 0], 100),
      Array<number>(9).fill(4),
      { start: 4, end: 5 },
      RATE,
    );
    expect(cut.at(-1)).toBe(0);
  });
});
