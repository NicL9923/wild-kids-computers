import { describe, expect, it } from 'vitest';
import { strings as emojiStrings } from '../../src/core/strings/shared/emoji.ts';
import { strings as ordinalStrings } from '../../src/core/strings/shared/ordinals.ts';
import { phonemesOf } from './kokoro.ts';

const UNMAPPED_ESPEAK = /aɪ|aʊ|eɪ|oʊ|ɔɪ|dʒ|tʃ|ɐ|ɜː/u;

interface SpokenEntry {
  readonly id: string;
  readonly text: string;
  readonly speech: string;
}

/** Finds spoken strings that share the same normalized display text but disagree on pronunciation. */
function findSpeechOverrideDrift(entries: readonly SpokenEntry[]): string[] {
  const byText = new Map<string, SpokenEntry[]>();
  for (const entry of entries) {
    const key = entry.text.trim().toLowerCase();
    const list = byText.get(key) ?? [];
    list.push(entry);
    byText.set(key, list);
  }
  const problems: string[] = [];
  for (const [text, list] of byText) {
    const speeches = new Set(list.map((entry) => entry.speech.trim().toLowerCase()));
    if (speeches.size > 1) {
      const detail = list.map((entry) => `${entry.id}=${JSON.stringify(entry.speech)}`).join(', ');
      problems.push(`"${text}" has conflicting speech overrides: ${detail}`);
    }
  }
  return problems;
}

/** Finds slash-wrapped Kokoro phoneme overrides containing unmapped espeak sequences. */
function findUnmappedEspeakPhonemes(entries: readonly SpokenEntry[]): string[] {
  const problems: string[] = [];
  for (const entry of entries) {
    const phonemes = phonemesOf(entry.speech);
    if (phonemes !== undefined && UNMAPPED_ESPEAK.test(phonemes)) {
      problems.push(`${entry.id} has unmapped espeak phoneme sequence in ${JSON.stringify(entry.speech)}`);
    }
  }
  return problems;
}

const IN_SCOPE_SPOKEN: readonly SpokenEntry[] = [
  ...Object.values(ordinalStrings),
  ...Object.values(emojiStrings),
].filter((handle) => handle.kind === 'spoken');

describe('voice homograph and phoneme guards', () => {
  it('flags conflicting speech overrides for identical display text', () => {
    expect(
      findSpeechOverrideDrift([
        { id: 'emoji.duck', text: 'duck', speech: '/dˈək/' },
        { id: 'profiles.avatar-duck', text: 'Duck', speech: 'Duck' },
      ]),
    ).toEqual(['"duck" has conflicting speech overrides: emoji.duck="/dˈək/", profiles.avatar-duck="Duck"']);
  });

  it('flags unmapped espeak diphthongs and affricates in Kokoro phoneme overrides', () => {
    expect(
      findUnmappedEspeakPhonemes([
        { id: 'bad.lead', text: 'say', speech: '/sˈeɪ/' },
        { id: 'good.lead', text: 'say', speech: '/sˈA/' },
      ]),
    ).toEqual(['bad.lead has unmapped espeak phoneme sequence in "/sˈeɪ/"']);
  });

  it('keeps ordinals and emoji spoken strings free of override drift and unmapped espeak', () => {
    expect(findSpeechOverrideDrift(IN_SCOPE_SPOKEN)).toEqual([]);
    expect(findUnmappedEspeakPhonemes(IN_SCOPE_SPOKEN)).toEqual([]);
    expect(ordinalStrings.tenth.speech).toBe('/tˈɛntθ/');
    expect(emojiStrings.snowman.speech).toBe('/snˈO mˌæn/');
    expect(emojiStrings.duck.speech).toBe('/dˈək/');
  });
});
