import { createRandom } from '../../../../core/activityKit/random.ts';
import type { Band } from '../../../../core/bands.ts';
import { getActiveLocale } from '../../../../core/strings/defineStrings.ts';
import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';

/** A piece the child clicks to add to the toy password. Never anything the child types. */
interface PasswordPiece {
  readonly id: string;
  readonly text: string;
}

/** Kinds of character. Mixing kinds makes a password a little harder to guess; length matters most. */
export type CharacterKind = 'lower' | 'upper' | 'digit' | 'symbol';

export type Strength = 'empty' | 'weak' | 'okay' | 'strong';

/**
 * Current advice (NIST SP 800-63B, revision 4) puts length first and drops forced mixing rules.
 * So 15 characters is strong on its own, and a mix of three kinds lets 12 be strong too. Under
 * 8 is weak.
 */
const STRONG_LENGTH = 15;
const STRONG_MIXED_LENGTH = 12;
const STRONG_MIXED_KINDS = 3;
const OKAY_LENGTH = 8;

export function kindOf(character: string): CharacterKind {
  if (/[a-z]/.test(character)) return 'lower';
  if (/[A-Z]/.test(character)) return 'upper';
  if (/[0-9]/.test(character)) return 'digit';
  return 'symbol';
}

/** How strong a toy password is, from its length and the kinds of character it mixes. */
export function strengthOf(password: string): Strength {
  // Pieces are plain ASCII, so one string unit is one character.
  const length = password.length;
  if (length === 0) return 'empty';
  const kinds = new Set(password.split('').map(kindOf)).size;
  if (length >= STRONG_LENGTH || (length >= STRONG_MIXED_LENGTH && kinds >= STRONG_MIXED_KINDS)) return 'strong';
  if (length >= OKAY_LENGTH) return 'okay';
  return 'weak';
}

/** Fact cards. Each is plainly private or plainly fine to share, with no "it depends". */
export const FACTS = [
  { id: 'home-address', private: true, emoji: 'house' },
  { id: 'full-name-birthday', private: true, emoji: 'birthday-cake' },
  { id: 'favorite-color', private: false, emoji: 'paint-palette' },
  { id: 'favorite-animal', private: false, emoji: 'dog' },
  { id: 'phone-number', private: true, emoji: 'telephone' },
  { id: 'favorite-food', private: false, emoji: 'pizza' },
  { id: 'your-password', private: true, emoji: 'key' },
  { id: 'favorite-song', private: false, emoji: 'music-note' },
  { id: 'school-name', private: true, emoji: 'school' },
  { id: 'family-photo', private: true, emoji: 'camera' },
  { id: 'where-you-are', private: true, emoji: 'map' },
  { id: 'parent-phone-code', private: true, emoji: 'phone' },
  { id: 'joke', private: false, emoji: 'happy-face' },
  { id: 'game', private: false, emoji: 'game-controller' },
  { id: 'draw-cat', private: false, emoji: 'cat' },
  { id: 'weather', private: false, emoji: 'sun-and-cloud' },
] as const satisfies readonly { id: string; private: boolean; emoji: EmojiId }[];

export type FactId = (typeof FACTS)[number]['id'];
export type Bin = 'private' | 'share';

/** Easy picture-only cards for ages 3 to 5, recognizable without reading. */
const YOUNG_PRIVATE: readonly FactId[] = ['home-address', 'phone-number', 'your-password', 'family-photo'];
const YOUNG_SHARE: readonly FactId[] = ['favorite-animal', 'favorite-food', 'favorite-color', 'favorite-song'];

const PRIVATE_FACTS: readonly FactId[] = FACTS.filter((fact) => fact.private).map((fact) => fact.id);
const SHARE_FACTS: readonly FactId[] = FACTS.filter((fact) => !fact.private).map((fact) => fact.id);

export function binOf(fact: FactId): Bin {
  return PRIVATE_FACTS.includes(fact) ? 'private' : 'share';
}

const WORDS = ['frog', 'moon', 'kite', 'pear', 'drum', 'leaf', 'boat', 'snow'] as const;
const CAPITALS = ['Tiger', 'Ocean', 'Maple', 'Comet'] as const;
const WORDS_ES = ['rana', 'luna', 'nube', 'pera', 'flor', 'hoja', 'bote', 'sol'] as const;
const CAPITALS_ES = ['Tigre', 'Nieve', 'Viento', 'Roble'] as const;
const NUMBERS = ['7', '42', '305', '9'] as const;
const SYMBOLS = ['!', '#', '?', '*'] as const;

/** Cards to sort at difficulty 1 to 5. */
export const CARD_COUNTS = [4, 5, 6, 7, 8] as const;

/** Cards to sort at difficulty 1 to 2 for ages 3 to 5. */
const YOUNG_CARD_COUNTS = [2, 4] as const;

export interface SecretsLevel {
  /** The pieces offered for the password, in the order shown. Empty for the picture-only band. */
  readonly pieces: readonly PasswordPiece[];
  /** The fact cards, in the order shown. */
  readonly facts: readonly FactId[];
  /** True for ages 3 to 5: skip the password builder and show picture-only cards. */
  readonly pictureOnly: boolean;
}

/**
 * For ages 3 to 5, picture-only sorting with no reading. For older bands, a row of pieces for a
 * toy password, then a balanced mix of private and shareable fact cards drawn from the full bank.
 */
export function generateLevel(seed: number, difficulty: number, band: Band): SecretsLevel {
  const random = createRandom(seed);
  if (band === 'band-3-5') {
    const count = YOUNG_CARD_COUNTS[Math.min(Math.max(Math.round(difficulty), 1), YOUNG_CARD_COUNTS.length) - 1] ?? 2;
    const half = count / 2;
    const facts = random.shuffle([...random.sample(YOUNG_PRIVATE, half), ...random.sample(YOUNG_SHARE, half)]);
    return { pieces: [], facts, pictureOnly: true };
  }
  const count = CARD_COUNTS[Math.min(Math.max(Math.round(difficulty), 1), CARD_COUNTS.length) - 1] ?? CARD_COUNTS[0];
  const es = getActiveLocale() === 'es';
  const words = es ? WORDS_ES : WORDS;
  const capitals = es ? CAPITALS_ES : CAPITALS;
  const pieces = [
    ...random.sample(words, 3),
    ...random.sample(capitals, 2),
    ...random.sample(NUMBERS, 2),
    ...random.sample(SYMBOLS, 2),
  ].map((text, index) => ({ id: `p${String(index)}`, text }));
  const privateCount = Math.ceil(count / 2);
  const shareCount = count - privateCount;
  const facts = random.shuffle([
    ...random.sample(PRIVATE_FACTS, privateCount),
    ...random.sample(SHARE_FACTS, shareCount),
  ]);
  return { pieces: random.shuffle(pieces), facts, pictureOnly: false };
}
