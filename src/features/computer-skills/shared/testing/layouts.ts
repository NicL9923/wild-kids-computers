/**
 * Emulated keyboard layouts for tests: what each physical key types, plain and with Shift, and
 * the signs that need AltGr or Option. Written by hand from the printed keys of each keyboard, and
 * kept apart from the app's own tables so a wrong table cannot make its own test pass.
 */

export interface EmulatedKey {
  readonly key: string;
  readonly code: string;
  readonly shiftKey: boolean;
  readonly altKey: boolean;
  readonly ctrlKey: boolean;
  readonly altGraph: boolean;
}

export interface EmulatedLayout {
  readonly name: string;
  /** What `getLayoutMap()` answers: the unshifted character of each key. */
  readonly map: ReadonlyMap<string, string>;
  /** The press that types a character, or null when this layout cannot type it. */
  readonly pressFor: (char: string) => EmulatedKey | null;
}

/** `[code, plain, shifted]` for every key that types. */
type Row = readonly [code: string, plain: string, shifted: string];

const letters = (codes: string, chars: string): Row[] =>
  Array.from(codes, (code, index) => {
    const char = chars[index] ?? '';
    return [`Key${code}`, char, char.toUpperCase()] as const;
  });

const digits = (plain: string, shifted: string): Row[] =>
  Array.from('1234567890', (digit, index) => [`Digit${digit}`, plain[index] ?? '', shifted[index] ?? ''] as const);

interface Spec {
  readonly name: string;
  readonly rows: readonly Row[];
  /** Characters typed with AltGr (Windows and Linux) or Option (Mac). */
  readonly third?: Readonly<Record<string, string>>;
  readonly mac?: boolean;
}

const press = (key: string, code: string, extra: Partial<EmulatedKey> = {}): EmulatedKey => ({
  key,
  code,
  shiftKey: false,
  altKey: false,
  ctrlKey: false,
  altGraph: false,
  ...extra,
});

function layout({ name, rows, third = {}, mac = false }: Spec): EmulatedLayout {
  return {
    name,
    map: new Map(rows.map(([code, plain]) => [code, plain])),
    pressFor(char) {
      if (char === ' ') return press(' ', 'Space');
      for (const [code, plain, shifted] of rows) {
        if (plain === char) return press(char, code);
        if (shifted === char) return press(char, code, { shiftKey: true });
      }
      const code = third[char];
      if (code === undefined) return null;
      // Windows reports AltGr as Control and Alt together. A Mac reports Option as Alt.
      return press(char, code, mac ? { altKey: true } : { altKey: true, ctrlKey: true, altGraph: true });
    },
  };
}

const QWERTY = letters('QWERTYUIOPASDFGHJKLZXCVBNM', 'qwertyuiopasdfghjklzxcvbnm');

export const US = layout({
  name: 'US',
  rows: [
    ...QWERTY,
    ...digits('1234567890', '!@#$%^&*()'),
    ['Backquote', '`', '~'],
    ['Minus', '-', '_'],
    ['Equal', '=', '+'],
    ['BracketLeft', '[', '{'],
    ['BracketRight', ']', '}'],
    ['Backslash', '\\', '|'],
    ['Semicolon', ';', ':'],
    ['Quote', "'", '"'],
    ['Comma', ',', '<'],
    ['Period', '.', '>'],
    ['Slash', '/', '?'],
  ],
});

export const UK = layout({
  name: 'UK',
  rows: [
    ...QWERTY,
    ...digits('1234567890', '!"£$%^&*()'),
    ['Backquote', '`', '¬'],
    ['Minus', '-', '_'],
    ['Equal', '=', '+'],
    ['BracketLeft', '[', '{'],
    ['BracketRight', ']', '}'],
    ['Backslash', '#', '~'],
    ['IntlBackslash', '\\', '|'],
    ['Semicolon', ';', ':'],
    ['Quote', "'", '@'],
    ['Comma', ',', '<'],
    ['Period', '.', '>'],
    ['Slash', '/', '?'],
  ],
});

export const UK_MAC = layout({
  name: 'UK Mac',
  mac: true,
  rows: [
    ...QWERTY,
    ...digits('1234567890', '!@£$%^&*()'),
    ['Backquote', '`', '~'],
    ['IntlBackslash', '§', '±'],
    ['Minus', '-', '_'],
    ['Equal', '=', '+'],
    ['BracketLeft', '[', '{'],
    ['BracketRight', ']', '}'],
    ['Backslash', '\\', '|'],
    ['Semicolon', ';', ':'],
    ['Quote', "'", '"'],
    ['Comma', ',', '<'],
    ['Period', '.', '>'],
    ['Slash', '/', '?'],
  ],
  third: { '#': 'Digit3' },
});

export const FRENCH = layout({
  name: 'French AZERTY',
  rows: [
    ...letters('QWERTYUIOP', 'azertyuiop'),
    ...letters('ASDFGHJKL', 'qsdfghjkl'),
    ...letters('ZXCVBN', 'wxcvbn'),
    ['KeyM', ',', '?'],
    ...digits('&é"\'(-è_çà', '1234567890'),
    ['Minus', ')', '°'],
    ['Equal', '=', '+'],
    ['BracketLeft', '^', '¨'],
    ['BracketRight', '$', '£'],
    ['Backslash', '*', 'µ'],
    ['Semicolon', 'm', 'M'],
    ['Quote', 'ù', '%'],
    ['IntlBackslash', '<', '>'],
    ['Comma', ';', '.'],
    ['Period', ':', '/'],
    ['Slash', '!', '§'],
  ],
  third: { '#': 'Digit3', '@': 'Digit0' },
});

export const GERMAN = layout({
  name: 'German QWERTZ',
  rows: [
    ...letters('QWERTYUIOPASDFGHJKLZXCVBNM', 'qwertzuiopasdfghjklyxcvbnm'),
    ...digits('1234567890', '!"§$%&/()='),
    ['Minus', 'ß', '?'],
    ['BracketLeft', 'ü', 'Ü'],
    ['BracketRight', '+', '*'],
    ['Backslash', '#', "'"],
    ['Semicolon', 'ö', 'Ö'],
    ['Quote', 'ä', 'Ä'],
    ['IntlBackslash', '<', '>'],
    ['Comma', ',', ';'],
    ['Period', '.', ':'],
    ['Slash', '-', '_'],
  ],
  third: { '@': 'KeyQ' },
});

/** Russian: the key caps also carry the Latin letters, which these keys do not type. */
export const RUSSIAN = layout({
  name: 'Russian',
  rows: [
    ...letters('QWERTYUIOPASDFGHJKLZXCVBNM', 'йцукенгшщзфывапролдячсмить'),
    ...digits('1234567890', '!"№;%:?*()'),
    ['Minus', '-', '_'],
    ['Equal', '=', '+'],
    ['Comma', 'б', 'Б'],
    ['Period', 'ю', 'Ю'],
    ['Slash', '.', ','],
    ['Semicolon', 'ж', 'Ж'],
    ['Quote', 'э', 'Э'],
  ],
});

export const EMULATED_LAYOUTS = [US, UK, UK_MAC, FRENCH, GERMAN] as const;
