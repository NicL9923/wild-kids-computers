/**
 * How each letter sound is made. Kokoro cannot say a consonant on its own: it adds a vowel, so
 * "sss" came out "suh". Each held sound is therefore cut from the inside of a longer speech and
 * drawn out, and each stop keeps only the start of its vowel.
 *
 * The spans are measured on this model and voice. A change to either moves them, and then the
 * held-sound check and the letter round trip fail instead of shipping the wrong sound.
 */

/** A steady stretch of a consonant inside a longer speech. Times count from the lead-in's end. */
export interface Stretch {
  /** Kokoro phonemes between slashes, said after the lead-in. */
  readonly source: string;
  readonly speed: number;
  readonly fromMs: number;
  readonly toMs: number;
  /** True for a sound with a pitch; false for hiss. */
  readonly voiced: boolean;
}

export type LetterRecipe =
  /** One consonant, drawn out. `levelDb` is its loudness; hiss sits lower than voice. */
  | { readonly kind: 'held'; readonly stretch: Stretch; readonly levelDb: number }
  /** A voiced hiss: Kokoro's own z is mostly s, so a hum is mixed under the hiss. */
  | {
      readonly kind: 'buzz';
      readonly hiss: Stretch;
      readonly hum: Stretch;
      readonly humDb: number;
      readonly levelDb: number;
    }
  /** A stop or glide: the speech as written, cut `keepMs` after its vowel begins. */
  | { readonly kind: 'clipped'; readonly keepMs: number }
  /** X: the burst of a k and then a short held s. */
  | { readonly kind: 'ks'; readonly burst: Stretch; readonly hiss: Stretch; readonly levelDb: number };

const S: Stretch = { source: '/ˈʌsːːː/', speed: 0.55, fromMs: 200, toMs: 400, voiced: false };

/** How long a held sound lasts, in ms. */
export const HELD_MS = 700;

/** Keyed by string id. A letter sound with no recipe, such as a vowel, is spoken as written. */
export const LETTER_RECIPES: Readonly<Record<string, LetterRecipe>> = Object.freeze({
  'letter-sounds.f': {
    kind: 'held',
    stretch: { source: '/ˈʌffffffffˌʌ/', speed: 0.7, fromMs: 320, toMs: 700, voiced: false },
    levelDb: -26,
  },
  'letter-sounds.l': {
    kind: 'held',
    stretch: { source: '/llllˈi./', speed: 0.55, fromMs: 40, toMs: 220, voiced: true },
    levelDb: -21,
  },
  'letter-sounds.m': {
    kind: 'held',
    stretch: { source: '/ˈʌmmmmmmmmˌʌ/', speed: 0.7, fromMs: 300, toMs: 650, voiced: true },
    levelDb: -21,
  },
  'letter-sounds.n': {
    kind: 'held',
    stretch: { source: '/ˈʌnːːː/', speed: 0.55, fromMs: 260, toMs: 400, voiced: true },
    levelDb: -21,
  },
  'letter-sounds.s': { kind: 'held', stretch: S, levelDb: -23 },
  'letter-sounds.v': {
    kind: 'held',
    stretch: { source: '/ˈʌvːːː/', speed: 0.55, fromMs: 270, toMs: 390, voiced: true },
    levelDb: -21,
  },
  'letter-sounds.z': {
    kind: 'buzz',
    hiss: S,
    hum: { source: '/ˈʌnːːː/', speed: 0.55, fromMs: 260, toMs: 400, voiced: true },
    humDb: -3,
    levelDb: -22,
  },
  'letter-sounds.x': {
    kind: 'ks',
    burst: { source: '/kˈʌ/', speed: 0.9, fromMs: 26, toMs: 76, voiced: false },
    hiss: S,
    levelDb: -23,
  },
  'letter-sounds.b': { kind: 'clipped', keepMs: 90 },
  'letter-sounds.c': { kind: 'clipped', keepMs: 90 },
  'letter-sounds.d': { kind: 'clipped', keepMs: 90 },
  'letter-sounds.g': { kind: 'clipped', keepMs: 90 },
  'letter-sounds.h': { kind: 'clipped', keepMs: 90 },
  'letter-sounds.j': { kind: 'clipped', keepMs: 90 },
  'letter-sounds.k': { kind: 'clipped', keepMs: 90 },
  'letter-sounds.p': { kind: 'clipped', keepMs: 90 },
  'letter-sounds.q': { kind: 'clipped', keepMs: 110 },
  // R is a glide. Drawn out like l and m, it sounded like an engine, so it is a short "ruh" that
  // keeps enough of the vowel to hear the tongue move.
  'letter-sounds.r': { kind: 'clipped', keepMs: 160 },
  'letter-sounds.t': { kind: 'clipped', keepMs: 90 },
  'letter-sounds.w': { kind: 'clipped', keepMs: 120 },
  'letter-sounds.y': { kind: 'clipped', keepMs: 120 },
  // Digraphs: sh is held like s, and ch is clipped like j. A held th (as in thin) is too soft to
  // tell from f, so it is a short "thuh" that lets the tongue be heard leaving the teeth.
  'letter-sounds.sh': {
    kind: 'held',
    stretch: { source: '/ˈʌʃːːː/', speed: 0.55, fromMs: 200, toMs: 400, voiced: false },
    levelDb: -23,
  },
  'reading-phonics.ng': {
    kind: 'held',
    stretch: { source: '/ˈʌŋːː/', speed: 0.55, fromMs: 300, toMs: 440, voiced: true },
    levelDb: -21,
  },
  'letter-sounds.th': { kind: 'clipped', keepMs: 120 },
  'letter-sounds.ch': { kind: 'clipped', keepMs: 90 },
});
