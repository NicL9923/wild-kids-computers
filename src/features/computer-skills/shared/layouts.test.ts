import { describe, expect, it } from 'vitest';
import { SHIFT_WORDS, typedChar, NUMBER_ROW_SIGNS, PUNCTUATION_SIGNS } from '../activities/big-letters/level.ts';
import { LESSONS } from '../activities/typing-course/lessons.ts';
import { LETTERS } from './keyboardLayout.ts';
import { buildLayout, US_LAYOUT, type KeyPlace } from './layouts.ts';
import { EMULATED_LAYOUTS, FRENCH, GERMAN, RUSSIAN, UK, UK_MAC, US, type EmulatedLayout } from './testing/layouts.ts';

const built = (emulated: EmulatedLayout, mac = emulated === UK_MAC) =>
  buildLayout({ map: emulated.map, mac, learned: [] });

/** The press the app's hint shows must be the press that types the character. */
const hinted = (emulated: EmulatedLayout, char: string): KeyPlace | null => {
  const press = emulated.pressFor(char);
  return press === null ? null : { code: press.code, shift: press.shiftKey, alt: press.altKey };
};

const EVERY_CHAR = [
  ...LETTERS,
  ...LETTERS.map((letter) => letter.toUpperCase()),
  ...Object.keys(NUMBER_ROW_SIGNS),
  ...Object.keys(PUNCTUATION_SIGNS),
  ...SHIFT_WORDS.flatMap((word) => Array.from(word)),
  ...LESSONS.flatMap((lesson) => lesson.lines.flatMap((line) => Array.from(line))),
  ' ',
];

describe('the layout the app builds from what the browser reports', () => {
  it.each(EMULATED_LAYOUTS)('places every character the activities ask for where $name types it', (emulated) => {
    const layout = built(emulated);
    for (const char of new Set(EVERY_CHAR)) {
      if (char === ' ') continue;
      expect(layout.placeOf(char), `${emulated.name} ${char}`).toEqual(hinted(emulated, char));
    }
  });

  it('shows the letters each layout prints on its keys', () => {
    expect(built(FRENCH).faceOf('KeyQ')).toBe('a');
    expect(built(FRENCH).faceOf('Semicolon')).toBe('m');
    expect(built(GERMAN).faceOf('KeyY')).toBe('z');
    expect(built(UK).faceOf('Backslash')).toBe('#');
    // The key caps of a Russian keyboard carry Latin letters too, and the lessons teach those.
    expect(built(RUSSIAN).faceOf('KeyA')).toBe('a');
  });

  it('knows an ISO keyboard by its extra key beside the left Shift', () => {
    expect(built(UK).iso).toBe(true);
    expect(built(US).iso).toBe(false);
  });

  it('draws a US keyboard as ANSI even when the browser map lists IntlBackslash, until that key is pressed', () => {
    const linuxUs = new Map(US.map).set('IntlBackslash', '\\');
    expect(buildLayout({ map: linuxUs, mac: false, learned: [] }).iso).toBe(false);
    expect(
      buildLayout({
        map: linuxUs,
        mac: false,
        learned: [{ key: '\\', code: 'IntlBackslash', shiftKey: false, altKey: false }],
      }).iso,
    ).toBe(true);
  });

  it('assumes US when the browser cannot report a layout', () => {
    const layout = buildLayout({ map: null, mac: false, learned: [] });
    for (const char of ['a', 'Z', '@', '#', '?', ';']) expect(layout.placeOf(char)).toEqual(hinted(US, char));
    expect(layout.placeOf('@')).toEqual(US_LAYOUT.placeOf('@'));
  });

  it.each([
    { emulated: FRENCH, typed: 'a', expected: 'z' },
    { emulated: GERMAN, typed: 'z', expected: 'y' },
  ])(
    'learns $emulated.name from one real key press when there is no layout report',
    ({ emulated, typed, expected }) => {
      const press = emulated.pressFor(typed);
      if (press === null) throw new Error('The layout types this letter');
      const layout = buildLayout({ map: null, mac: false, learned: [press] });
      expect(layout.placeOf(typed)?.code).toBe(press.code);
      // One telling key gives away the rest of the layout.
      expect(layout.placeOf(expected)).toEqual(hinted(emulated, expected));
    },
  );

  it('learns where a sign is from the press that typed it', () => {
    const press = UK.pressFor('@');
    if (press === null) throw new Error('UK types @');
    const layout = buildLayout({ map: null, mac: false, learned: [press] });
    expect(layout.placeOf('@')).toEqual({ code: 'Quote', shift: true, alt: false });
  });

  it('stops pointing at a key that turned out to type something else', () => {
    // Shift and 2 typed a quote mark, so whatever this keyboard is, @ is not there.
    const press = UK.pressFor('"');
    if (press === null) throw new Error('UK types a quote mark');
    const layout = buildLayout({ map: null, mac: false, learned: [press] });
    expect(layout.placeOf('@')).not.toEqual({ code: 'Digit2', shift: true, alt: false });
    expect(layout.placeOf('"')).toEqual({ code: 'Digit2', shift: true, alt: false });
  });

  it('learns nothing from the number pad, which is not the number row', () => {
    const layout = buildLayout({
      map: null,
      mac: false,
      learned: [{ key: '1', code: 'Numpad1', shiftKey: false, altKey: false }],
    });
    expect(layout.placeOf('1')).toEqual({ code: 'Digit1', shift: false, alt: false });
  });

  it('places no sign on a layout it does not know, unless the key types it plain', () => {
    const spanish = new Map(US.map);
    spanish.set('Semicolon', 'ñ');
    spanish.set('Backslash', 'ç');
    spanish.set('Minus', "'");
    spanish.set('Slash', '-');
    const layout = buildLayout({ map: spanish, mac: false, learned: [] });
    expect(layout.placeOf('@')).toBeNull();
    expect(layout.placeOf('?')).toBeNull();
    expect(layout.placeOf('m')).toEqual({ code: 'KeyM', shift: false, alt: false });
    expect(layout.placeOf('M')).toEqual({ code: 'KeyM', shift: true, alt: false });
  });

  it('types a character for every letter key on every emulated layout', () => {
    for (const emulated of EMULATED_LAYOUTS) {
      for (const letter of LETTERS) expect(emulated.pressFor(letter), `${emulated.name} ${letter}`).not.toBeNull();
    }
    expect(typedChar('?').shift).toBe(true);
  });
});
