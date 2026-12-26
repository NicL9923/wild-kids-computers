/**
 * What the keys of the child's own keyboard type, so the pictures, the lit keys, and the Shift
 * hints match the keyboard in front of them. A key is named by its physical place,
 * `KeyboardEvent.code`.
 *
 * Three sources, the first that knows wins: the presses seen this session, the browser's layout
 * report where it has one, and a small table of common layouts, US when nothing says otherwise.
 * The report gives only the plain character of each key, so signs made with Shift come from the
 * table of the layout the report or the presses point at. On a layout with no table, a sign the
 * report cannot place is simply not placed: the app never points at a guess.
 */

/** Where a character is typed. `alt` is AltGr, or Option on a Mac. */
export interface KeyPlace {
  readonly code: string;
  readonly shift: boolean;
  readonly alt: boolean;
}

/** The parts of a real key press the layout learns from. */
export interface SeenPress {
  readonly key: string;
  readonly code: string;
  readonly shiftKey: boolean;
  readonly altKey: boolean;
}

export interface BoardLayout {
  /** The plain character printed on a key, or null for a key that types nothing. */
  readonly faceOf: (code: string) => string | null;
  /** The character a key types with Shift, or null when unknown. */
  readonly shiftedOf: (code: string) => string | null;
  /** Where a character is typed, or null when this keyboard's layout cannot be placed. */
  readonly placeOf: (char: string) => KeyPlace | null;
  /** An ISO keyboard has one more key, beside the left Shift. */
  readonly iso: boolean;
}

type Table = Readonly<Record<string, readonly [plain: string, shifted: string]>>;

interface Family {
  readonly table: Table;
  /** Characters typed with AltGr or Option, by key. */
  readonly third: Readonly<Record<string, string>>;
}

const letters = (codes: string, chars: string): Table =>
  Object.fromEntries(
    Array.from(codes, (code, index) => {
      const char = chars[index] ?? '';
      return [`Key${code}`, [char, char.toUpperCase()] as const];
    }),
  );

const digits = (plain: string, shifted: string): Table =>
  Object.fromEntries(
    Array.from('1234567890', (digit, index) => [`Digit${digit}`, [plain[index] ?? '', shifted[index] ?? ''] as const]),
  );

const US_TABLE: Table = {
  ...letters('QWERTYUIOPASDFGHJKLZXCVBNM', 'qwertyuiopasdfghjklzxcvbnm'),
  ...digits('1234567890', '!@#$%^&*()'),
  Backquote: ['`', '~'],
  Minus: ['-', '_'],
  Equal: ['=', '+'],
  BracketLeft: ['[', '{'],
  BracketRight: [']', '}'],
  Backslash: ['\\', '|'],
  Semicolon: [';', ':'],
  Quote: ["'", '"'],
  Comma: [',', '<'],
  Period: ['.', '>'],
  Slash: ['/', '?'],
};

const FAMILIES = {
  us: { table: US_TABLE, third: {} },
  uk: {
    table: {
      ...US_TABLE,
      ...digits('1234567890', '!"£$%^&*()'),
      Backquote: ['`', '¬'],
      Backslash: ['#', '~'],
      IntlBackslash: ['\\', '|'],
      Quote: ["'", '@'],
    },
    third: {},
  },
  ukMac: {
    table: { ...US_TABLE, ...digits('1234567890', '!@£$%^&*()'), IntlBackslash: ['§', '±'] },
    third: { '#': 'Digit3' },
  },
  french: {
    table: {
      ...letters('QWERTYUIOPASDFGHJKLZXCVBN', 'azertyuiopqsdfghjklwxcvbn'),
      ...digits('&é"\'(-è_çà', '1234567890'),
      KeyM: [',', '?'],
      Minus: [')', '°'],
      Equal: ['=', '+'],
      BracketLeft: ['^', '¨'],
      BracketRight: ['$', '£'],
      Backslash: ['*', 'µ'],
      Semicolon: ['m', 'M'],
      Quote: ['ù', '%'],
      IntlBackslash: ['<', '>'],
      Comma: [';', '.'],
      Period: [':', '/'],
      Slash: ['!', '§'],
    },
    third: { '#': 'Digit3', '@': 'Digit0' },
  },
  german: {
    table: {
      ...letters('QWERTYUIOPASDFGHJKLZXCVBNM', 'qwertzuiopasdfghjklyxcvbnm'),
      ...digits('1234567890', '!"§$%&/()='),
      Minus: ['ß', '?'],
      BracketLeft: ['ü', 'Ü'],
      BracketRight: ['+', '*'],
      Backslash: ['#', "'"],
      Semicolon: ['ö', 'Ö'],
      Quote: ['ä', 'Ä'],
      IntlBackslash: ['<', '>'],
      Comma: [',', ';'],
      Period: ['.', ':'],
      Slash: ['-', '_'],
    },
    third: { '@': 'KeyQ' },
  },
} as const satisfies Record<string, Family>;

/** A layout the tables do not cover: only what the report and the presses say. */
const UNKNOWN: Family = { table: letters('QWERTYUIOPASDFGHJKLZXCVBNM', 'qwertyuiopasdfghjklzxcvbnm'), third: {} };

const isLetterChar = (char: string): boolean => /^\p{L}$/u.test(char);
const isForeignLetter = (char: string): boolean => isLetterChar(char) && !/^\p{Script=Latin}$/u.test(char);

/** True for a press the layout can learn from: a character on a key of the picture. */
export function canLearn(press: SeenPress): boolean {
  return (
    Array.from(press.key).length === 1 && press.key !== ' ' && press.code !== '' && !press.code.startsWith('Numpad')
  );
}

interface Slot {
  readonly code: string;
  readonly shift: boolean;
  readonly alt: boolean;
}

const slotKey = (slot: Slot): string => `${slot.code}|${String(slot.shift)}|${String(slot.alt)}`;

/** What the presses say: the character of each key and Shift, newest winning. */
function learnedSlots(presses: readonly SeenPress[]): Map<string, { char: string; slot: Slot }> {
  const slots = new Map<string, { char: string; slot: Slot }>();
  for (const press of presses) {
    if (!canLearn(press) || isForeignLetter(press.key)) continue;
    // Caps Lock and Shift change a letter's case, not its key, so a letter is learned plain.
    const letter = isLetterChar(press.key);
    const char = letter ? press.key.toLowerCase() : press.key;
    const slot = { code: press.code, shift: letter ? false : press.shiftKey, alt: letter ? false : press.altKey };
    for (const [key, entry] of slots) if (entry.char === char) slots.delete(key);
    slots.set(slotKey(slot), { char, slot });
  }
  return slots;
}

/** True when every press so far typed what a US keyboard would. */
function typesUs(learned: ReadonlyMap<string, { char: string; slot: Slot }>): boolean {
  return [...learned.values()].every(({ char, slot }) => {
    if (slot.alt) return true;
    const pair = US_TABLE[slot.code];
    return pair !== undefined && pair[slot.shift ? 1 : 0] === char;
  });
}

function familyOf(
  map: ReadonlyMap<string, string> | null,
  learned: ReadonlyMap<string, { char: string; slot: Slot }>,
  mac: boolean,
): Family {
  const seen = (code: string, shift = false, alt = false) => learned.get(slotKey({ code, shift, alt }))?.char;
  const plain = (code: string) => seen(code) ?? map?.get(code);
  if (plain('KeyQ') === 'a' || plain('KeyA') === 'q' || (plain('KeyW') === 'z' && plain('KeyQ') !== 'q'))
    return FAMILIES.french;
  if (plain('KeyY') === 'z' || plain('KeyZ') === 'y') {
    // Swiss and other keyboards also swap these two, with other signs.
    return map === null || map.get('Minus') === 'ß' ? FAMILIES.german : UNKNOWN;
  }
  if (plain('Backslash') === '#' && !mac) return FAMILIES.uk;
  if (seen('Quote', true) === '@') return FAMILIES.uk;
  if (seen('Digit3', true) === '£') return mac ? FAMILIES.ukMac : FAMILIES.uk;
  if (mac && (map?.get('IntlBackslash') === '§' || seen('Digit3', false, true) === '#')) return FAMILIES.ukMac;
  if (map === null) return typesUs(learned) ? FAMILIES.us : UNKNOWN;
  const a = map.get('KeyA');
  if (a !== undefined && isForeignLetter(a)) return FAMILIES.us;
  return map.get('Semicolon') === ';' && map.get('Slash') === '/' ? FAMILIES.us : UNKNOWN;
}

export interface LayoutSources {
  /** The browser's report of plain characters by key, or null where it has none. */
  readonly map: ReadonlyMap<string, string> | null;
  readonly mac: boolean;
  /** Real presses seen this session, oldest first. */
  readonly learned: readonly SeenPress[];
}

export function buildLayout({ map, mac, learned }: LayoutSources): BoardLayout {
  const slots = learnedSlots(learned);
  const family = familyOf(map, slots, mac);
  /** The report without letters of another script: a lesson teaches the Latin ones. */
  const report = new Map(
    [...(map ?? [])].filter(([, char]) => Array.from(char).length === 1 && !isForeignLetter(char)),
  );
  const codes = new Set([...report.keys(), ...Object.keys(family.table)]);

  const faceOf = (code: string): string | null =>
    slots.get(slotKey({ code, shift: false, alt: false }))?.char ?? report.get(code) ?? family.table[code]?.[0] ?? null;

  const shiftedOf = (code: string): string | null => {
    const seen = slots.get(slotKey({ code, shift: true, alt: false }))?.char;
    if (seen !== undefined) return seen;
    const face = faceOf(code);
    if (face !== null && isLetterChar(face)) return face.toUpperCase();
    return family.table[code]?.[1] ?? null;
  };

  function guess(char: string): KeyPlace | null {
    const plain = [...codes].find((code) => faceOf(code) === char);
    if (plain !== undefined) return { code: plain, shift: false, alt: false };
    const lower = char.toLowerCase();
    if (char !== lower && isLetterChar(char)) {
      const letter = guess(lower);
      return letter === null ? null : { ...letter, shift: true };
    }
    const shifted = Object.entries(family.table).find(([, [, value]]) => value === char);
    if (shifted !== undefined) return { code: shifted[0], shift: true, alt: false };
    const third = family.third[char];
    return third === undefined ? null : { code: third, shift: false, alt: true };
  }

  return {
    faceOf,
    shiftedOf,
    // Chromium on Linux reports IntlBackslash in getLayoutMap() even on ANSI US boards, because
    // the map reflects the layout table rather than the physical hardware. Trust a real
    // IntlBackslash press, or non-US layouts whose map includes it.
    iso:
      learned.some((press) => press.code === 'IntlBackslash') ||
      (family !== FAMILIES.us && (map?.has('IntlBackslash') ?? false)),
    placeOf(char) {
      if (char === ' ') return { code: 'Space', shift: false, alt: false };
      for (const entry of slots.values()) if (entry.char === char) return entry.slot;
      const place = guess(char);
      if (place === null) return null;
      // A press showed that this key types something else, so the guess is wrong.
      const found = slots.get(slotKey(place));
      return found === undefined || found.char === char.toLowerCase() || found.char === char ? place : null;
    },
  };
}

/** The plain US layout, which the on-screen keyboard uses. */
export const US_LAYOUT: BoardLayout = buildLayout({ map: null, mac: false, learned: [] });
