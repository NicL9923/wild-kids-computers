import { describe, expect, it } from 'vitest';
import { PICTURE_KEYS } from '../../shared/keyboardLayout.ts';
import activity, { lessonLabel } from './activity.ts';
import { BACKSPACE, codeFor, countSentences, ENTER, fingerFor, LESSONS, SHIFT, shiftFingerFor } from './lessons.ts';
import { generateLevel } from './level.ts';
import { FINGER_NAMES, keyName, lessonIntro } from './speech.ts';
import { strings } from './strings.ts';

const PICTURE_CODES = new Set(PICTURE_KEYS.map((key) => key.code));
const HOME_ROW = ['a', 's', 'd', 'f', 'j', 'k', 'l', ';'];

const labelOf = (id: string) => {
  const lesson = LESSONS.find((entry) => entry.id === id);
  if (lesson === undefined) throw new Error(`Missing lesson ${id}`);
  return lessonLabel(lesson);
};

describe('the lessons', () => {
  it('include the full course, five missing-key lessons, and two own-words writing pads, each with its own id', () => {
    expect(LESSONS.length).toBe(27);
    expect(new Set(LESSONS.map((lesson) => lesson.id)).size).toBe(LESSONS.length);
    expect(activity.kind === 'sequence' ? activity.steps : []).toBe(LESSONS);
  });

  it('gives each lesson tile a short label showing its new keys, writing pad, or first word', () => {
    expect(labelOf('f-and-j')).toBe('F J');
    expect(labelOf('home-row-words')).toBe('add');
    expect(labelOf('shift')).toBe('Shift');
    expect(labelOf('apostrophe')).toBe("'");
    expect(labelOf('question-and-exclamation')).toBe('? !');
    expect(labelOf('enter')).toBe('Enter');
    expect(labelOf('backspace')).toBe('Backspace');
    expect(labelOf('digits')).toBe('0-9');
    expect(labelOf('write-pond')).toBe('Write 1');
    expect(labelOf('write-picnic')).toBe('Write 2');
  });

  it('start with the home row and bring in at most two keys at a time except the digits row', () => {
    const firstKeys = LESSONS.slice(0, 4).flatMap((lesson) => lesson.newKeys);
    expect(firstKeys.toSorted()).toEqual(HOME_ROW.toSorted());
    const oversized = LESSONS.filter((lesson) => lesson.id !== 'digits' && lesson.newKeys.length > 2).map(
      (lesson) => lesson.id,
    );
    expect(oversized).toEqual([]);
    expect(LESSONS.find((lesson) => lesson.id === 'digits')?.newKeys).toHaveLength(10);
  });

  it('uses only keys taught so far in both lines and extraLines, and practices each new key', () => {
    const known = new Set([' ']);
    const untaught: string[] = [];
    const unpracticed: string[] = [];
    for (const lesson of LESSONS) {
      for (const key of lesson.newKeys) known.add(key);
      for (const [label, set] of [
        ['lines', lesson.lines],
        ['extraLines', lesson.extraLines],
      ] as const) {
        const text = set.join('');
        for (const char of text) {
          const lower = char.toLowerCase();
          // A capital needs Shift taught as well as its letter.
          if (!known.has(lower) || (char !== lower && !known.has(SHIFT))) {
            untaught.push(`${lesson.id} (${label}): ${char}`);
          }
        }
        for (const key of lesson.newKeys) {
          if (key === BACKSPACE) continue;
          const practiced = key === SHIFT ? /[A-Z]/.test(text) : text.includes(key);
          if (!practiced) unpracticed.push(`${lesson.id} (${label}): ${key}`);
        }
      }
    }
    const backspaceLesson = LESSONS.find((entry) => entry.id === 'backspace');
    expect(backspaceLesson?.fixLines?.length).toBe(backspaceLesson?.lines.length);
    expect(backspaceLesson?.extraFixLines?.length).toBe(backspaceLesson?.extraLines.length);
    expect(untaught).toEqual([]);
    expect(unpracticed).toEqual([]);
    // By the end every letter and digit has been taught.
    expect(Array.from('abcdefghijklmnopqrstuvwxyz0123456789').filter((key) => !known.has(key))).toEqual([]);
  });

  it('uses natural capitals in the Shift lesson and natural words in g-and-h', () => {
    const shift = LESSONS.find((entry) => entry.id === 'shift');
    expect(shift?.lines).toContain('Sam has a hat. Jo has a top. Uma ran.');
    const gh = LESSONS.find((entry) => entry.id === 'g-and-h');
    expect(gh?.lines).toContain('a glass; a hall; had a gag; ha ha');
  });

  it('orders the b and n lesson left hand first to match its drill', () => {
    const lesson = LESSONS.find((entry) => entry.id === 'n-and-b');
    expect(lesson?.newKeys).toEqual(['b', 'n']);
  });

  it('have several lines and extra lines each for drill lessons, and picture prompts for own-words steps', () => {
    const writingSteps = LESSONS.filter((lesson) => lesson.writingPrompt !== undefined);
    const drillSteps = LESSONS.filter((lesson) => lesson.writingPrompt === undefined);
    expect(writingSteps.map((lesson) => lesson.id)).toEqual(['write-pond', 'write-picnic']);
    for (const lesson of writingSteps) {
      expect(lesson.writingPrompt?.emojis.length, lesson.id).toBeGreaterThanOrEqual(4);
    }
    for (const lesson of drillSteps) {
      expect(lesson.lines.length, lesson.id).toBeGreaterThanOrEqual(3);
      expect(lesson.extraLines.length, lesson.id).toBeGreaterThanOrEqual(3);
      for (const line of [...lesson.lines, ...lesson.extraLines]) {
        expect(line.length, lesson.id).toBeGreaterThan(0);
        expect(line.length, lesson.id).toBeLessThanOrEqual(48);
        expect(line, lesson.id).not.toMatch(/^ | $| {2}/);
        for (const char of line) {
          expect(PICTURE_CODES, `${lesson.id}: "${char}"`).toContain(codeFor(char));
          expect(() => fingerFor(char)).not.toThrow();
        }
      }
    }
  });
});

describe('generateLevel', () => {
  it('gives the lesson of each step, whatever the seed and band', () => {
    LESSONS.forEach((lesson, index) => {
      expect(generateLevel(1, index, 'band-9-12')).toBe(lesson);
      expect(generateLevel(99, index, 'band-6-8')).toBe(lesson);
    });
  });

  it.each([-1, LESSONS.length, 1.5])('rejects step %s', (step) => {
    expect(() => generateLevel(1, step, 'band-9-12')).toThrow(
      new RegExp(`lessons 0 to ${String(LESSONS.length - 1)}, not`),
    );
  });
});

describe('fingers', () => {
  it.each([
    ['a', 'left-little'],
    ['w', 'left-ring'],
    ['c', 'left-middle'],
    ['g', 'left-pointer'],
    ['b', 'left-pointer'],
    ['h', 'right-pointer'],
    ['m', 'right-pointer'],
    [',', 'right-middle'],
    ['.', 'right-ring'],
    ['/', 'right-little'],
    [';', 'right-little'],
    ["'", 'right-little'],
    ['?', 'right-little'],
    ['!', 'left-little'],
    ['1', 'left-little'],
    ['0', 'right-little'],
    [ENTER, 'right-little'],
    [BACKSPACE, 'right-little'],
    [' ', 'thumb'],
    ['K', 'right-middle'],
  ])('presses %j with the %s finger', (char, finger) => {
    expect(fingerFor(char)).toBe(finger);
  });

  it('holds Shift with the little finger of the other hand for capitals, ?, and !', () => {
    expect(shiftFingerFor('A')).toBe('right-little');
    expect(shiftFingerFor('M')).toBe('left-little');
    expect(shiftFingerFor('?')).toBe('left-little');
    expect(shiftFingerFor('!')).toBe('right-little');
    expect(shiftFingerFor('m')).toBeNull();
    expect(shiftFingerFor('.')).toBeNull();
  });

  it.each(['-', '@', '+'])('rejects %j, which the course does not teach', (char) => {
    expect(() => fingerFor(char)).toThrow(/no finger for/);
    expect(() => codeFor(char)).toThrow(/no key for/);
  });

  it('finds the key of one character only', () => {
    expect(codeFor('q')).toBe('KeyQ');
    expect(codeFor('Q')).toBe('KeyQ');
    expect(codeFor('1')).toBe('Digit1');
    expect(codeFor('!')).toBe('Digit1');
    expect(codeFor('?')).toBe('Slash');
    expect(codeFor("'")).toBe('Quote');
    expect(codeFor(ENTER)).toBe('Enter');
    expect(codeFor(BACKSPACE)).toBe('Backspace');
    expect(() => codeFor('qa')).toThrow(/no key for/);
    expect(() => codeFor('1a')).toThrow(/no key for/);
  });
});

describe('speech', () => {
  it('names the new keys of a lesson, and says when a lesson is practice', () => {
    expect(lessonIntro(generateLevel(1, 0, 'band-9-12')).map((handle) => handle.id)).toEqual([
      'typing-course.newKeys',
      'letter-names.f',
      'typing-course.and',
      'letter-names.j',
    ]);
    const practice = LESSONS.find((lesson) => lesson.newKeys.length === 0);
    expect(practice && lessonIntro(practice)).toEqual([strings.practice]);
    const shift = LESSONS.find((lesson) => lesson.newKeys.includes(SHIFT));
    expect(shift && lessonIntro(shift)).toEqual([strings.newKeyShift]);
    const enter = LESSONS.find((lesson) => lesson.id === 'enter');
    expect(enter && lessonIntro(enter)).toEqual([strings.newKeyEnter]);
    const backspace = LESSONS.find((lesson) => lesson.id === 'backspace');
    expect(backspace && lessonIntro(backspace)).toEqual([strings.newKeyBackspace]);
    const digits = LESSONS.find((lesson) => lesson.id === 'digits');
    expect(digits && lessonIntro(digits)).toEqual([strings.newKeyDigits]);
  });

  it('names each finger by its hand and its name', () => {
    expect(Object.entries(FINGER_NAMES).map(([finger, handle]) => `${finger}: ${handle.text}`)).toEqual([
      'left-little: left little finger',
      'left-ring: left ring finger',
      'left-middle: left middle finger',
      'left-pointer: left pointer finger',
      'right-pointer: right pointer finger',
      'right-middle: right middle finger',
      'right-ring: right ring finger',
      'right-little: right little finger',
      'thumb: thumb',
    ]);
  });

  it('can name every key a lesson brings in', () => {
    for (const lesson of LESSONS) for (const key of lesson.newKeys) expect(keyName(key).kind).toBe('spoken');
    expect(() => keyName('@')).toThrow(/no name for/);
  });

  it('speaks the own-words instruction for writing steps and counts sentences cleanly', () => {
    const writeStep = LESSONS.find((lesson) => lesson.id === 'write-pond');
    expect(writeStep && lessonIntro(writeStep)).toEqual([strings.writeInstruction]);
    expect(countSentences('')).toBe(0);
    expect(countSentences('One frog sat on a lily pad.')).toBe(1);
    expect(countSentences('One frog sat on a lily pad. A duck swam by!')).toBe(2);
    expect(countSentences('The frog hops\nThe duck splashes\nThe sun shines')).toBe(3);
  });
});
