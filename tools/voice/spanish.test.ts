import { describe, expect, it } from 'vitest';
import { leadInsFor, synthesisInput, toKokoroPhonemesFor, toKokoroSpanishPhonemes } from './kokoro.ts';
import { parseVoiceLang } from './spokenList.ts';

const echo = (text: string) => Promise.resolve(text);

describe('Spanish voice synthesis helpers', () => {
  it('preserves Spanish r, tap ɾ, and velar x while mapping affricates', () => {
    expect(toKokoroSpanishPhonemes('tʃˈoɾo pˈero kˈaxa')).toBe('ʧˈoɾo pˈero kˈaxa');
    expect(toKokoroPhonemesFor('es', 'rˈoxo')).toBe('rˈoxo');
    expect(toKokoroPhonemesFor('en', 'rˈɛd')).toBe('ɹˈɛd');
  });

  it('uses no lead-in for Spanish and does not apply English-only phrase commas or I/Z rules', async () => {
    expect(leadInsFor('Hola', 'es')).toEqual(['']);
    const out = await synthesisInput('¡Hola! ¿Me escuchas?', echo, undefined, 'es');
    expect(out).toBe('¡Hola! ¿Me escuchas?');
  });

  it('parses --lang flag and defaults to en', () => {
    expect(parseVoiceLang([], '')).toBe('en');
    expect(parseVoiceLang(['--lang', 'es'], '')).toBe('es');
    expect(parseVoiceLang([], 'es')).toBe('es');
    expect(() => parseVoiceLang(['--lang', 'fr'], '')).toThrow('Unsupported voice language');
  });
});
