import { describe, expect, it } from 'vitest';
import {
  isAccepted,
  normalizeWords,
  oggDurationMs,
  planWindows,
  soundMatches,
  suspectsIn,
  wordsMatch,
} from './transcripts.ts';

describe('wordsMatch', () => {
  it.each([
    ['Sixth.', '6th'],
    ['I see a bee.', 'I see a bee'],
    ['Each costs two dollars.', 'Each costs $2.'],
    ['Seven leaves one dollar.', 'Seven leaves $1.'],
    ['the $14,000 deduction', 'the 14,000 dollar deduction'],
    ['Check résumé', 'Check resume.'],
    ['the tens and ones corners', "the tens and one's corners"],
    ['Look at a W-2', 'Look at a W2'],
    ['Twenty-one', '21'],
    ['two hundred countries', '200 countries'],
    ['ate', '8.'],
    ['for', '4.'],
    ['too', '2.'],
    ['quarter to', 'Quarter 2.'],
    ['quarter past', 'Quarter passed.'],
    ['Bee', 'B.'],
    ['know', 'No.'],
    ['an', 'Anne.'],
    ['Sight words', 'Cite words.'],
    ['Sew a plush', 'So a plush.'],
    ['shaping rolls together', 'shaping roles together'],
    ['The sun is up.', 'The son is up.'],
    ['Circus tent', 'circustent'],
    ['b', 'Bee.'],
    ['apple', 'apple, apple, apple'],
    ["The constructor's hat", "The constructor's hat."],
    ['constructor', 'Constructor.'],
    ['b', 'Bee, bee, bee.'],
    ['Knock knock', 'Knock, knock!'],
    ['nine one one', '9-1-1'],
    ['one thousand game coins', '1,000 game coins'],
    ['after two thousand years', 'after 2000 years'],
    ['over a hundred billion', 'over 100 billion'],
    ['Maya and Devon', 'Meyer and Devin'],
    ['Click the link to whales', 'Click the link to Wales.'],
  ])('treats %j and %j as the same words', (expected, heard) => {
    expect(wordsMatch(expected, heard)).toBe(true);
  });

  it.each([
    ['I see a bee.', 'See a bee.'],
    ['Now click the music box.', 'The music box.'],
    ['We make bookmarks.', 'Bookmarks.'],
    ['Hold Command and press Z.', 'Hold command and press C.'],
    ['with', 'Whiz.'],
    ['I see a bee.', 'I see a bee. Now.'],
    ['one', ''],
    ['Knock knock', 'Knock.'],
    ['Call nine one one.', 'Call nine one.'],
    ['Call nine one one.', 'Call 9 1.'],
    ['or one one two', 'or one two'],
    ['Tap, tap, tap.', 'Tap, tap.'],
    ['Knock knock', 'Knock knock knock.'],
    ['one thousand coins', '1 coins'],
    ['one thousand coins', '1,001 coins'],
  ])('finds the lost or wrong word between %j and %j', (expected, heard) => {
    expect(wordsMatch(expected, heard)).toBe(false);
  });

  it('writes out numbers, percents, and the recognizer spellings of keys', () => {
    expect(normalizeWords('Press Ctrl, 39% of 100.')).toEqual([
      'press',
      'control',
      'thirty',
      'nine',
      'percent',
      'of',
      'one',
      'hundred',
    ]);
  });
});

describe('suspectsIn', () => {
  const clips = ['Look again.', 'I see a bee.', 'Volleyball.'];

  it('finds nothing when every word of every clip was heard', () => {
    expect(suspectsIn(clips, 'Look again. I see a bee. Volleyball!')).toEqual([]);
  });

  it('blames the clip that lost a word', () => {
    expect(suspectsIn(clips, 'Look again. See a bee. Volleyball.')).toEqual([1]);
  });

  it('blames the clip with a wrong word', () => {
    expect(suspectsIn(clips, 'Look again. I see a tree. Volleyball.')).toEqual([1]);
  });

  it('rechecks both neighbors of an extra word between two clips', () => {
    expect(suspectsIn(clips, 'Look again. Uh I see a bee. Volleyball.')).toEqual([0, 1]);
  });

  // The heard word could be either clip's, so a silent or cut clip must not hide behind the other.
  it.each([
    [['find the', 'the dog'], 'find the dog'],
    [['I see a bee.', 'bee'], 'I see a bee.'],
    [['tap', 'tap'], 'tap'],
    [['the dog', 'dog runs'], 'the dog runs'],
  ])('blames both clips of %j when the word they share is heard once', (shared, heard) => {
    expect(suspectsIn(shared, heard)).toEqual([0, 1]);
  });

  it('blames a clip that lost a repeated word', () => {
    expect(suspectsIn(['Look again.', 'Knock knock'], 'Look again. Knock.')).toEqual([1]);
  });

  it('blames every clip the recognizer missed altogether', () => {
    expect(suspectsIn(clips, 'Look again.')).toEqual([1, 2]);
  });
});

describe('isAccepted', () => {
  const accepted = [{ speech: 'Checks', heard: 'Chacks.', why: 'a paint pattern name' }];

  it('accepts only the recorded difference of that clip', () => {
    expect(isAccepted(accepted, 'Checks', 'chacks')).toBe(true);
    expect(isAccepted(accepted, 'Checks', 'Jacks.')).toBe(false);
    expect(isAccepted(accepted, 'Chacks', 'Chacks.')).toBe(false);
  });

  // The word rules drop every symbol outside a to z, which would make these all "a".
  it('tells apart two sounds that differ only in symbols outside the alphabet', () => {
    const sounds = [{ speech: '/ɹːː/', heard: 'ɹ a', why: 'the recognizer adds the vowel' }];
    expect(isAccepted(sounds, '/ɹːː/', 'ɹ  a ')).toBe(true);
    expect(isAccepted(sounds, '/ɹːː/', 'ɑ a')).toBe(false);
    expect(isAccepted(sounds, '/ɹːː/', 'a')).toBe(false);
  });
});

describe('soundMatches', () => {
  it.each([
    ['s', 's ɑ5', true],
    ['b', 'ʔ b a', true],
    ['m', 'n aː', false],
    ['s', '', false],
    ['x', 'k s a', true],
    ['x', 'ʔ kh s aː', true],
    ['x', 'k a', false],
    ['x', 'kh ɑ5', false],
    ['x', 'k', false],
    ['x', 's a5', false],
    ['q', 'k w', true],
    ['q', 'k w ə', true],
    ['q', 'k ə', false],
    ['q', 'k a', false],
    ['q', 'w a', false],
    ['c', 'k a', true],
    ['sh', 'ʃ a', true],
    ['sh', 's a', false],
    ['sh', 's. a5', true],
    ['ch', 'tʃ ə', true],
    ['ch', 'ʃ ə', false],
    ['th', 'θ a', true],
    ['th', 's a', false],
    ['ee', 'iː', true],
    ['ai', 'eɪ', true],
    ['oa', 'oʊ', true],
    ['oo', 'uː', true],
    ['longI', 'aɪ', true],
  ])('judges letter %s heard as %j', (letter, heard, expected) => {
    expect(soundMatches(letter, heard)).toBe(expected);
  });
});

describe('planWindows', () => {
  it('fills each window up to its limit, counting the gaps between clips', () => {
    expect(planWindows([10, 10, 10, 10], (length) => length, 25, 2)).toEqual([
      [10, 10],
      [10, 10],
    ]);
  });

  it('gives a clip longer than the limit a window of its own', () => {
    expect(planWindows([40, 5], (length) => length, 25, 0)).toEqual([[40], [5]]);
  });
});

/** A last page of an Ogg stream holding only what the length is read from. */
function page(granule: bigint): Uint8Array {
  const bytes = new Uint8Array(27);
  bytes.set(new TextEncoder().encode('OggS'));
  new DataView(bytes.buffer).setBigUint64(6, granule, true);
  return bytes;
}

describe('oggDurationMs', () => {
  it('reads the sample count of the last page, at 48 kHz', () => {
    expect(oggDurationMs(Uint8Array.from([...page(0n), ...page(96_000n)]))).toBe(2000);
  });

  it('refuses a file that is not Ogg', () => {
    expect(() => oggDurationMs(new Uint8Array(40))).toThrow('Not an Ogg file.');
  });
});
