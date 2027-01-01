import { describe, expect, it } from 'vitest';
import { strings as emojiNames } from '../../../core/strings/shared/emoji.ts';
import { generateLevel as buildTheWord, MAX_DIFFICULTY as BUILD_MAX } from '../activities/build-the-word/level.ts';
import { generateLevel as firstSound, MAX_DIFFICULTY as FIRST_MAX } from '../activities/first-sound/level.ts';
import { generateLevel as hearItBlendIt, MAX_DIFFICULTY as BLEND_MAX } from '../activities/hear-it-blend-it/level.ts';
import { generateLevel as letterSounds, MAX_DIFFICULTY as LETTER_MAX } from '../activities/letter-sounds/level.ts';
import { generateLevel as missingLetter, MAX_DIFFICULTY as MISSING_MAX } from '../activities/missing-letter/level.ts';
import { letterSound } from './alphabet.ts';
import { graphemeCueForWord, graphemeSound, soundsOfWord } from './phonics.ts';

const SEEDS = Array.from({ length: 300 }, (_, index) => index * 131 + 7);

function duplicate(items: readonly { label: string; cue: string }[]): string | null {
  const seen = new Map<string, string>();
  for (const item of items) {
    const other = seen.get(item.cue);
    if (other !== undefined && other !== item.label) return `"${other}" and "${item.label}" share cue "${item.cue}"`;
    seen.set(item.cue, item.label);
  }
  return null;
}

describe('reading games never offer two choices with the same spoken sound', () => {
  it('build-the-word spares never match any word tile cue', () => {
    for (let difficulty = 1; difficulty <= BUILD_MAX; difficulty += 1) {
      for (const seed of SEEDS) {
        const level = buildTheWord(seed, difficulty, 'band-6-8');
        const word = emojiNames[level.word].text;
        const clash = duplicate(
          level.tiles.map((tile) => ({
            label: tile.letter,
            cue: graphemeCueForWord(tile.letter, word, level.letters).id,
          })),
        );
        expect(clash, `build-the-word level ${difficulty} seed ${seed} (${word})`).toBeNull();
      }
    }
  });

  it('missing-letter choices all play distinct grapheme sounds', () => {
    for (let difficulty = 1; difficulty <= MISSING_MAX; difficulty += 1) {
      for (const seed of SEEDS) {
        const level = missingLetter(seed, difficulty, 'band-6-8');
        const clash = duplicate(level.choices.map((tile) => ({ label: tile, cue: graphemeSound(tile).id })));
        expect(clash, `missing-letter level ${difficulty} seed ${seed} (${level.word})`).toBeNull();
      }
    }
  });

  it('hear-it-blend-it choices all have distinct blended sound sequences', () => {
    for (let difficulty = 1; difficulty <= BLEND_MAX; difficulty += 1) {
      for (const seed of SEEDS) {
        const level = hearItBlendIt(seed, difficulty, 'band-6-8');
        if (level.mode === 'syllables') continue;
        const clash = duplicate(
          level.choices.map((word) => ({
            label: word,
            cue: soundsOfWord(emojiNames[word].text)
              .map((handle) => handle.id)
              .join('|'),
          })),
        );
        expect(clash, `hear-it-blend-it level ${difficulty} seed ${seed}`).toBeNull();
      }
    }
  });

  it('first-sound choices all play distinct letter sounds', () => {
    for (let difficulty = 1; difficulty <= FIRST_MAX; difficulty += 1) {
      for (const seed of SEEDS) {
        const level = firstSound(seed, difficulty, 'band-6-8');
        const clash = duplicate(level.choices.map((letter) => ({ label: letter, cue: letterSound(letter).id })));
        expect(clash, `first-sound level ${difficulty} seed ${seed} (${level.word})`).toBeNull();
      }
    }
  });

  it('letter-sounds choices all play distinct letter sounds', () => {
    for (let difficulty = 1; difficulty <= LETTER_MAX; difficulty += 1) {
      for (const seed of SEEDS) {
        const level = letterSounds(seed, difficulty, 'band-6-8');
        const clash = duplicate(level.choices.map((letter) => ({ label: letter, cue: letterSound(letter).id })));
        expect(clash, `letter-sounds level ${difficulty} seed ${seed}`).toBeNull();
      }
    }
  });
});
