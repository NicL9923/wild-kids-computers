import type { ActivityStep } from '../../../../core/activityKit/defineActivity.ts';
import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';

/**
 * The typing course: twenty-seven short lessons, written by hand. The home row comes first, then
 * one or two new keys a lesson, with a lesson of real words after every few new keys, capitals
 * and whole sentences, and two own-words writing pads at the end. Each drill line uses only keys
 * taught so far; a unit test checks that.
 */

export interface FixLine {
  /** Text already on screen with extra character(s) at the end to erase with Backspace. */
  readonly start: string;
  /** How many characters at the end of `start` must be erased with Backspace. */
  readonly erase: number;
  /** The rest of the line typed after the slip is erased. */
  readonly rest: string;
}

export interface WritingPrompt {
  readonly id: 'pond-day' | 'meadow-picnic';
  readonly emojis: readonly EmojiId[];
}

export interface Lesson extends ActivityStep {
  /** The keys this lesson brings in, characters or Shift/Enter/Backspace, in order. Empty for practice. */
  readonly newKeys: readonly string[];
  /** The lines to type, in order. Empty for own-words writing steps. */
  readonly lines: readonly string[];
  /** More lines used when the child chooses "Practice more". */
  readonly extraLines: readonly string[];
  /** Starting slips for the Backspace lesson, matching `lines` by index. */
  readonly fixLines?: readonly FixLine[];
  /** Starting slips for the Backspace lesson's extra lines, matching `extraLines` by index. */
  readonly extraFixLines?: readonly FixLine[];
  /** When set, the child writes two or three sentences about this picture in a toy notepad. */
  readonly writingPrompt?: WritingPrompt;
}

export const SHIFT = 'Shift';
export const ENTER = '\n';
export const BACKSPACE = '\b';

export const LESSONS: readonly Lesson[] = [
  {
    id: 'f-and-j',
    newKeys: ['f', 'j'],
    lines: ['fff jjj ff jj fj jf fjf jfj', 'jjj fff jj ff jf fj jfj fjf', 'fj fj jf jf ffj jjf fjj jff'],
    extraLines: ['jf ff jf jj fjf jfj fjj jff', 'fff jfj jjj fjf ff jj fj', 'jff ffj fjf jfj jj ff jf'],
  },
  {
    id: 'd-and-k',
    newKeys: ['d', 'k'],
    lines: ['ddd kkk dk kd fd jk dkf kjd', 'djd kfk dj kf df kj fdk jkd', 'kkk ddd fkd jdk dkj kdf'],
    extraLines: ['kd df jk fd dkj fkd jdk', 'kk dd ff jj dk kd fk dj', 'jkd dkf fdk jdf kfd djk'],
  },
  {
    id: 's-and-l',
    newKeys: ['s', 'l'],
    lines: ['sss lll sl ls sdf lkj fds jkl', 'sks lfl sk lf sj ld slf ksd', 'lsl sls dsl ksl fls jls'],
    extraLines: ['ls sl ds ld ks kl fs fl', 'dsl lds ksl lsk fsl lsf', 'jls slj dks kds lkj sdf'],
  },
  {
    id: 'a-and-semicolon',
    newKeys: ['a', ';'],
    lines: ['aaa ;;; a; ;a asdf jkl; fdsa ;lkj', 'as ad ak al aj af la ka; sa;', 'fad; lad; sad; ask; all;'],
    extraLines: ['sad; dad; lad; ask; all; fall;', 'a; ;a as; ad; ak; al; aj; af;', 'dad; sad; all; ask; fad; lad;'],
  },
  {
    id: 'home-row-words',
    newKeys: [],
    lines: ['add all; ask dad; a flask; salads', 'a lad; a lass; a fall; dads ask', 'alas; a sad dad; flasks fall'],
    extraLines: [
      'ask a lad; dad falls; all sad',
      'a flask; a salad; dads ask all',
      'alas; ask dad; a fall; all salads',
    ],
  },
  {
    id: 'g-and-h',
    newKeys: ['g', 'h'],
    lines: ['fgf jhj had glad half flag hall', 'gag has hash dash gash lash sash', 'a glass; a hall; had a gag; ha ha'],
    extraLines: [
      'a flash; a dash; a glass; glad',
      'half; hall; flag; flash; ash; gag',
      'dash; hash; lash; gash; glad dad',
    ],
  },
  {
    id: 'e-and-i',
    newKeys: ['e', 'i'],
    lines: [
      'ded kik see fed lid kid hike side',
      'led fig did dig hid like life edge',
      'she hid a fig; he likes his sled',
    ],
    extraLines: ['hide; slide; glide; side; like', 'he did dig; she hid a fig; kids', 'a safe hill; feed a fish; life'],
  },
  {
    id: 'r-and-u',
    newKeys: ['r', 'u'],
    lines: [
      'frf juj red rug full sure ride fudge',
      'fur jar rush hard huge dark fire rules',
      'a large red jug; her dark fur',
    ],
    extraLines: [
      'her red jug; full rug; rush; fur',
      'surge; judge; ridge; guide; fire',
      'a dark jar; her fur; large fires',
    ],
  },
  {
    id: 't-and-y',
    newKeys: ['t', 'y'],
    lines: [
      'ftf jyj try yet the yard tidy treat',
      'sit that try stay jet yell fifty year',
      'they say the little kitty is tired',
    ],
    extraLines: [
      'yet they stay; try the dry trail',
      'the kitty likes a dry yard; yes',
      'fifty jets fly high; they yell',
    ],
  },
  {
    id: 'top-row-words',
    newKeys: [],
    lines: [
      'the dark sky; she rides; tea is here',
      'a fresh fruit salad; just right; ready',
      'they tidy the yard; it is a great day',
    ],
    extraLines: [
      'three furry kitties hide easily',
      'she rides her great red sled; yay',
      'they eat fresh figs; it is early',
    ],
  },
  {
    id: 'w-and-o',
    newKeys: ['w', 'o'],
    lines: [
      'sws lol wow low owl word slow world',
      'how show two toy root good food wood',
      'we would look for the old wood door',
    ],
    extraLines: [
      'slow owls fly low; two wood doors',
      'how would we row toward two logs',
      'show our old world; look for wood',
    ],
  },
  {
    id: 'q-and-p',
    newKeys: ['q', 'p'],
    lines: [
      'aqa ;p; quit pie paper equip quite',
      'pup top help quiet quail pepper squid',
      'a happy puppy; a purple quilt',
    ],
    extraLines: [
      'quiet puppies equip purple quilts',
      'quail hop quite happy; stop; pop',
      'a quiet trip; pour pepper; equal',
    ],
  },
  {
    id: 'v-and-m',
    newKeys: ['v', 'm'],
    lines: [
      'fvf jmj move more vote mime him have',
      'very warm love give from them mud',
      'the merry mole moved a pile of mud',
    ],
    extraLines: [
      'my five wolves move very far',
      'give them five warm violet gloves',
      'every lively dove loves warm mud',
    ],
  },
  {
    id: 'c-and-comma',
    newKeys: ['c', ','],
    lines: [
      'dcd k,k cat, cup, car, cook, rice',
      'mice, ducks, cows, cats, chicks, calf',
      'we chose ice cream, a cake, a peach',
    ],
    extraLines: [
      'cats, cows, ducks, mice, calm sea',
      'rich cake, crisp rice, sweet pear',
      'cook a cup, slice peaches, cheer',
    ],
  },
  {
    id: 'n-and-b',
    newKeys: ['b', 'n'],
    lines: [
      'fbf jnj bin nab bun brown banana',
      'ten nine seven moon noon barn bird',
      'a brave bunny can bounce and bound',
    ],
    extraLines: [
      'brown bunnies bounce near barns',
      'nine brave birds bend big branches',
      'bananas, beans, bread, bone, nib',
    ],
  },
  {
    id: 'x-and-period',
    newKeys: ['x', '.'],
    lines: [
      'sxs l.l fox. box. six. next. exit.',
      'mix. wax. fix. tax. ox. flex. taxi.',
      'the fox hid in a box. it is six.',
    ],
    extraLines: [
      'six foxes exit. mix wax. fix six.',
      'extra taxi. next box. flex. relax.',
      'the ox sat next to six red boxes.',
    ],
  },
  {
    id: 'z-and-slash',
    newKeys: ['z', '/'],
    lines: [
      'aza ;/; zoo zip zebra lazy and/or',
      'buzz fizz jazz maze size doze cozy',
      'yes/no in/out up/down hot/cold.',
    ],
    extraLines: [
      'lazy zebras doze in cozy mazes.',
      'yes/no, up/down, in/out, hot/cold',
      'buzz/fizz, zero/six, a/z, go/stop',
    ],
  },
  {
    id: 'shift',
    newKeys: [SHIFT],
    lines: [
      'Ann and Bob. Kim and Zoe. Lee met Max.',
      'Sam has a hat. Jo has a top. Uma ran.',
      'We can. You can. Dad can. Pat can.',
    ],
    extraLines: [
      'Sam met Pat. Jo met Kit. Uma ran.',
      'Ben, Zoe, and Max fix six boxes.',
      'Quail fly past. Very cozy, Dan.',
    ],
  },
  {
    id: 'apostrophe',
    newKeys: ["'"],
    lines: ["it's Sam's hat; don't run.", "I'm glad; we're here; it's Zoe's.", "Dan's cup isn't here; let's look."],
    extraLines: [
      "don't skip; it's Pat's red bike.",
      "I've got Kim's bag; we're ready.",
      "he's fast; she's kind; it's fun.",
    ],
  },
  {
    id: 'question-and-exclamation',
    newKeys: ['?', '!'],
    lines: ['Who is it? It is me!', 'Can we run? Yes, we can!', 'Where is Sam? Look right there!'],
    extraLines: ['Is it hot? No, it is cool!', "What's that? It's a quick fox!", 'May I help? Yes, thank you!'],
  },
  {
    id: 'enter',
    newKeys: [ENTER],
    lines: ['Sam sat.\nPat ran.', 'Big tree.\nRed leaf.', 'Hello!\nHow are you?'],
    extraLines: ['One cup.\nTwo figs.', 'Go left.\nStop now!', 'Is it dry?\nYes, it is.'],
  },
  {
    id: 'backspace',
    newKeys: [BACKSPACE],
    lines: ['cat sat. Pat ran.', 'dog dug. Sam hid.', 'red cup. Ten figs.'],
    extraLines: ['hat fell. Jo ran.', 'box open. Max hid.', 'big kite. Zoe smiles.'],
    fixLines: [
      { start: 'catt', erase: 1, rest: ' sat. Pat ran.' },
      { start: 'dogg', erase: 1, rest: ' dug. Sam hid.' },
      { start: 'redzz', erase: 2, rest: ' cup. Ten figs.' },
    ],
    extraFixLines: [
      { start: 'hatx', erase: 1, rest: ' fell. Jo ran.' },
      { start: 'boxq', erase: 1, rest: ' open. Max hid.' },
      { start: 'bigqq', erase: 2, rest: ' kite. Zoe smiles.' },
    ],
  },
  {
    id: 'digits',
    newKeys: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'],
    lines: ['1 2 3 4 5 6 7 8 9 0', 'We saw 10 ducks and 24 frogs.', 'Call 567 or buy 89 plums!'],
    extraLines: ['0 9 8 7 6 5 4 3 2 1', 'Room 12 has 345 books inside.', 'Count 67 bees and 80 ants!'],
  },
  {
    id: 'sentence-park',
    newKeys: [],
    lines: ['My dog likes to run in the park.', 'We fed the ducks at the pond.', 'Sam and I ride bikes up the hill.'],
    extraLines: [
      'Zoe and Quinn wave at five ducks.',
      'We pack a quilt, juice, and figs.',
      'Max fixes a wagon near the pond.',
    ],
  },
  {
    id: 'sentence-picnic',
    newKeys: [],
    lines: [
      'We packed six jugs of juice for a big picnic.',
      'The lazy fox jumps over a quick brown dog.',
      'Zoe saw a very big quilt on the grass.',
    ],
    extraLines: [
      'Give Sam six ripe plums, please.',
      'Lazy bees buzz over every tulip.',
      'Yes/no, we all enjoy a calm walk.',
    ],
  },
  {
    id: 'write-pond',
    newKeys: [],
    lines: [],
    extraLines: [],
    writingPrompt: { id: 'pond-day', emojis: ['frog', 'duck', 'sunflower', 'water-drop'] },
  },
  {
    id: 'write-picnic',
    newKeys: [],
    lines: [],
    extraLines: [],
    writingPrompt: { id: 'meadow-picnic', emojis: ['basket', 'apple', 'butterfly', 'tree'] },
  },
];

/**
 * Counts how many short sentences or separate lines with words the child wrote in an own-words
 * notepad step. Nothing is graded or scored; this only checks that at least two sentences are there.
 */
export function countSentences(text: string): number {
  return text
    .split(/[.!?\n]+/)
    .map((part) => part.trim())
    .filter((part) => /\p{L}{2,}/u.test(part)).length;
}

/**
 * Which finger presses a key in touch typing, by character. Shift is pressed with the little
 * finger of the other hand, and the thumbs take the space bar.
 */
export type Finger =
  | 'left-little'
  | 'left-ring'
  | 'left-middle'
  | 'left-pointer'
  | 'right-pointer'
  | 'right-middle'
  | 'right-ring'
  | 'right-little'
  | 'thumb';

/** The keys each finger presses, by their place on the keyboard, whatever they print. */
const FINGER_PLACES: readonly (readonly [finger: Finger, codes: string])[] = [
  ['left-little', 'Backquote Digit1 KeyQ KeyA KeyZ IntlBackslash'],
  ['left-ring', 'Digit2 KeyW KeyS KeyX'],
  ['left-middle', 'Digit3 KeyE KeyD KeyC'],
  ['left-pointer', 'Digit4 Digit5 KeyR KeyT KeyF KeyG KeyV KeyB'],
  ['right-pointer', 'Digit6 Digit7 KeyY KeyU KeyH KeyJ KeyN KeyM'],
  ['right-middle', 'Digit8 KeyI KeyK Comma'],
  ['right-ring', 'Digit9 KeyO KeyL Period'],
  [
    'right-little',
    'Digit0 Minus Equal KeyP BracketLeft BracketRight Semicolon Quote Backslash Slash IntlRo IntlYen Enter Backspace',
  ],
  ['thumb', 'Space'],
];

const fingerOnKey = (code: string): Finger | undefined =>
  FINGER_PLACES.find(([, codes]) => codes.split(' ').includes(code))?.[0];

/**
 * The finger for a character: that of `code`, the key the child's keyboard types it on. With no
 * such key, or one with no usual finger, the finger of its place on a US keyboard. A capital uses
 * its letter's finger.
 */
export function fingerFor(char: string, code?: string): Finger {
  if (char !== ' ' && char !== ENTER && char !== BACKSPACE && !/^[a-z0-9;,./'?!]$/i.test(char)) {
    throw new RangeError(`The typing course has no finger for "${char}".`);
  }
  const finger = (code === undefined ? undefined : fingerOnKey(code)) ?? fingerOnKey(codeFor(char));
  if (finger === undefined) throw new RangeError(`The typing course has no finger for the key of "${char}".`);
  return finger;
}

/** The Shift for a key: the one on the other hand. */
export function shiftFor(finger: Finger): 'left-little' | 'right-little' {
  return finger.startsWith('left') ? 'right-little' : 'left-little';
}

/** The Shift a capital or shifted symbol needs on a US keyboard. */
export function shiftFingerFor(char: string): Finger | null {
  const needsShift = char !== char.toLowerCase() || char === '?' || char === '!';
  return needsShift ? shiftFor(fingerFor(char)) : null;
}

/** The `KeyboardEvent.code` of the key for a character on the keyboard picture. */
export function codeFor(char: string): string {
  if (char === ' ') return 'Space';
  if (char === ENTER) return 'Enter';
  if (char === BACKSPACE) return 'Backspace';
  if (/^[0-9]$/.test(char)) return `Digit${char}`;
  const lower = char.toLowerCase();
  if (/^[a-z]$/.test(lower)) return `Key${lower.toUpperCase()}`;
  const code = PUNCTUATION_CODES[char];
  if (code === undefined) throw new RangeError(`The typing course has no key for "${char}".`);
  return code;
}

const PUNCTUATION_CODES: Readonly<Record<string, string>> = {
  ';': 'Semicolon',
  ',': 'Comma',
  '.': 'Period',
  '/': 'Slash',
  "'": 'Quote',
  '?': 'Slash',
  '!': 'Digit1',
};

/** The pause after the last character, so the child sees the whole line typed. */
export const LINE_DONE_PAUSE_MS = 1200;
