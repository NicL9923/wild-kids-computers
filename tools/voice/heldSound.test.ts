import { describe, expect, it } from 'vitest';
import { heldSoundProblems } from './heldSound.ts';
import { LETTER_RECIPES } from './letterSounds.ts';
import { clipVowel, recipeFor } from './render.ts';
import { sustain } from './sustain.ts';

const RATE = 24_000;
const ms = (duration: number) => Math.round((duration / 1000) * RATE);

/** Steady hiss, like a held s. A small seeded generator keeps every run the same. */
function hiss(duration: number, level = 0.1): Float32Array {
  let state = 7;
  let last = 0;
  return Float32Array.from({ length: ms(duration) }, () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    const white = state / 0x8000_0000 - 1;
    const high = white - last;
    last = white;
    return high * level;
  });
}

/** A voiced vowel: a 200 Hz pitch with two formants. */
function vowel(duration: number, level = 0.3): Float32Array {
  return Float32Array.from({ length: ms(duration) }, (_, index) => {
    const t = index / RATE;
    return (
      level *
      (0.6 * Math.sin(2 * Math.PI * 200 * t) +
        0.3 * Math.sin(2 * Math.PI * 800 * t) +
        0.1 * Math.sin(2 * Math.PI * 1200 * t))
    );
  });
}

/** How many times a signal crosses zero going up, which follows its pitch. */
const crossings = (x: Float32Array) => x.reduce((n, v, i) => n + (v >= 0 && (x[i - 1] ?? 0) < 0 ? 1 : 0), 0);

const join = (...parts: Float32Array[]) => Float32Array.from(parts.flatMap((part) => [...part]));

describe('heldSoundProblems', () => {
  it('accepts one steady sound', () => {
    expect(heldSoundProblems(hiss(700), RATE)).toEqual([]);
  });

  it('accepts the quiet silence a clip starts and ends with', () => {
    expect(heldSoundProblems(join(new Float32Array(ms(40)), hiss(700), new Float32Array(ms(80))), RATE)).toEqual([]);
  });

  it.each([
    ['a louder vowel follows the sound, as in "suh"', join(hiss(400), vowel(300)), /like a vowel/],
    ['a vowel as loud as the sound follows it', join(hiss(400), vowel(300, 0.09)), /like a vowel/],
    ['the sound stops half way through', join(hiss(300), new Float32Array(ms(200)), hiss(300)), /breaks off/],
    ['the sound is too short to hear as held', hiss(200), /lasts \d+ ms/],
    ['the sound goes on too long', hiss(1400), /lasts \d+ ms/],
    ['the sound is too quiet', hiss(700, 0.002), /dBFS/],
  ])('fails when %s', (_label, samples, problem) => {
    expect(heldSoundProblems(samples, RATE).join(' ')).toMatch(problem);
  });

  it('fails a silent clip', () => {
    expect(heldSoundProblems(new Float32Array(ms(700)), RATE)).toEqual(['The clip is silent.']);
  });
});

describe('sustain', () => {
  it.each([
    ['hiss', hiss(200), false],
    ['a voiced sound', vowel(200), true],
  ])('draws a short stretch of %s out into one steady held sound', (_label, stretch, voiced) => {
    const held = sustain(stretch, { sampleRate: RATE, lengthMs: 700, voiced });
    expect(held.length).toBe(ms(700));
    expect(heldSoundProblems(held, RATE)).toEqual([]);
  });

  it('keeps the pitch of a voiced sound', () => {
    const held = sustain(vowel(200), { sampleRate: RATE, lengthMs: 700, voiced: true });
    // Count upward zero crossings of the steady middle: 200 Hz over 400 ms is 80, plus formants.
    const middle = held.subarray(ms(150), ms(550));
    const source = vowel(400);
    expect(Math.abs(crossings(middle) - crossings(source))).toBeLessThanOrEqual(3);
  });

  it('refuses a stretch too short to draw out', () => {
    expect(() => sustain(hiss(60), { sampleRate: RATE, lengthMs: 700, voiced: false })).toThrow(/80 ms/);
  });
});

describe('clipVowel', () => {
  it('keeps the burst and only the start of the vowel, fading out', () => {
    const spoken = join(hiss(40, 0.02), vowel(300));
    const clipped = clipVowel(spoken, 90);
    expect(clipped.length).toBeGreaterThanOrEqual(ms(120));
    expect(clipped.length).toBeLessThanOrEqual(ms(140));
    expect(Math.abs(clipped.at(-1) ?? 1)).toBeLessThan(0.001);
  });

  it('never grows a sound shorter than the cut', () => {
    expect(clipVowel(vowel(50), 90).length).toBe(ms(50));
  });
});

describe('letter recipes', () => {
  it('holds every sound a voice can hold', () => {
    const held = Object.entries(LETTER_RECIPES)
      .filter(([, recipe]) => recipe.kind === 'held' || recipe.kind === 'buzz')
      .map(([id]) => id.slice('letter-sounds.'.length))
      .toSorted();
    expect(held).toEqual(['f', 'l', 'm', 'n', 'r', 's', 'sh', 'th', 'v', 'z']);
  });

  it('gives c and k, which share a clip, the same recipe', () => {
    expect(recipeFor(['letter-sounds.c', 'letter-sounds.k'])).toEqual(recipeFor(['letter-sounds.k']));
  });

  it('gives ch a clipped recipe and leaves vowel teams as they are spoken', () => {
    expect(recipeFor(['letter-sounds.ch'])).toEqual({ kind: 'clipped', keepMs: 90 });
    expect(recipeFor(['letter-sounds.ai'])).toBeUndefined();
    expect(recipeFor(['letter-sounds.ee'])).toBeUndefined();
    expect(recipeFor(['letter-sounds.oa'])).toBeUndefined();
    expect(recipeFor(['letter-sounds.oo'])).toBeUndefined();
    expect(recipeFor(['letter-sounds.longI'])).toBeUndefined();
  });

  it('leaves the vowels and ordinary strings as they are spoken', () => {
    expect(recipeFor(['letter-sounds.a'])).toBeUndefined();
    expect(recipeFor(['ordinals.sixth'])).toBeUndefined();
  });
});
