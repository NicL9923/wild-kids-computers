import { createRandom } from '../../../core/activityKit/random.ts';
import { visualBand, type Band } from '../../../core/bands.ts';
import { rgba, type Color } from '../../../core/paint/color.ts';
import type { SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { strings as colorNames } from '../../../core/strings/shared/colors.ts';
import { strings } from './strings.ts';

export type BasePaintId = 'red' | 'yellow' | 'blue' | 'white' | 'black' | 'orange' | 'green' | 'purple';

export type MixedColorId =
  | BasePaintId
  | 'pink'
  | 'sky-blue'
  | 'gray'
  | 'brown'
  | 'light-yellow'
  | 'light-green'
  | 'peach'
  | 'lavender'
  | 'red-orange'
  | 'yellow-orange'
  | 'yellow-green'
  | 'teal'
  | 'indigo'
  | 'magenta'
  | 'dark-red'
  | 'dark-blue'
  | 'dark-yellow'
  | 'dark-green'
  | 'dark-orange'
  | 'dark-purple';

export interface PaintSwatch {
  readonly id: MixedColorId;
  readonly color: Color;
  readonly name: SpokenHandle;
}

export const PAINT_SWATCHES: Readonly<Record<MixedColorId, PaintSwatch>> = {
  red: { id: 'red', color: rgba(220, 38, 38), name: colorNames.red },
  orange: { id: 'orange', color: rgba(245, 130, 32), name: colorNames.orange },
  yellow: { id: 'yellow', color: rgba(250, 204, 21), name: colorNames.yellow },
  green: { id: 'green', color: rgba(34, 160, 70), name: colorNames.green },
  blue: { id: 'blue', color: rgba(37, 84, 199), name: colorNames.blue },
  purple: { id: 'purple', color: rgba(128, 60, 190), name: colorNames.purple },
  white: { id: 'white', color: rgba(255, 255, 255), name: colorNames.white },
  black: { id: 'black', color: rgba(30, 30, 30), name: colorNames.black },
  pink: { id: 'pink', color: rgba(240, 110, 170), name: colorNames.pink },
  'sky-blue': { id: 'sky-blue', color: rgba(64, 182, 235), name: strings.skyBlue },
  gray: { id: 'gray', color: rgba(140, 140, 140), name: colorNames.gray },
  brown: { id: 'brown', color: rgba(130, 82, 45), name: colorNames.brown },
  'light-yellow': { id: 'light-yellow', color: rgba(253, 232, 130), name: strings.lightYellow },
  'light-green': { id: 'light-green', color: rgba(130, 212, 148), name: strings.lightGreen },
  peach: { id: 'peach', color: rgba(250, 185, 130), name: strings.peach },
  lavender: { id: 'lavender', color: rgba(186, 144, 224), name: strings.lavender },
  'red-orange': { id: 'red-orange', color: rgba(235, 84, 34), name: strings.redOrange },
  'yellow-orange': { id: 'yellow-orange', color: rgba(250, 168, 25), name: strings.yellowOrange },
  'yellow-green': { id: 'yellow-green', color: rgba(138, 190, 48), name: strings.yellowGreen },
  teal: { id: 'teal', color: rgba(28, 138, 148), name: strings.teal },
  indigo: { id: 'indigo', color: rgba(84, 68, 196), name: strings.indigo },
  magenta: { id: 'magenta', color: rgba(182, 48, 128), name: strings.magenta },
  'dark-red': { id: 'dark-red', color: rgba(132, 24, 28), name: strings.darkRed },
  'dark-blue': { id: 'dark-blue', color: rgba(22, 46, 118), name: strings.darkBlue },
  'dark-yellow': { id: 'dark-yellow', color: rgba(118, 108, 32), name: strings.darkYellow },
  'dark-green': { id: 'dark-green', color: rgba(20, 92, 44), name: strings.darkGreen },
  'dark-orange': { id: 'dark-orange', color: rgba(154, 72, 20), name: strings.darkOrange },
  'dark-purple': { id: 'dark-purple', color: rgba(74, 32, 114), name: strings.darkPurple },
};

export const BASE_PAINT_IDS: readonly BasePaintId[] = [
  'red',
  'yellow',
  'blue',
  'white',
  'black',
  'orange',
  'green',
  'purple',
];

export function basePaintsFor(band: Band): readonly BasePaintId[] {
  return visualBand(band) === 'band-3-5'
    ? ['red', 'yellow', 'blue', 'white', 'black']
    : ['red', 'yellow', 'blue', 'orange', 'green', 'purple', 'white', 'black'];
}

function pairKey(a: BasePaintId, b: BasePaintId): string {
  return a <= b ? `${a}+${b}` : `${b}+${a}`;
}

/**
 * Real subtractive tempera/artist paint mixing table (RYB pigment model, never RGB light mixing).
 * Keys are sorted alphabetically so mixPaints(a, b) always equals mixPaints(b, a).
 */
const PIGMENT_MIX_TABLE: Readonly<Record<string, MixedColorId>> = {
  // Primary pairs
  [pairKey('red', 'yellow')]: 'orange',
  [pairKey('blue', 'yellow')]: 'green',
  [pairKey('blue', 'red')]: 'purple',

  // Tints with white
  [pairKey('red', 'white')]: 'pink',
  [pairKey('blue', 'white')]: 'sky-blue',
  [pairKey('black', 'white')]: 'gray',
  [pairKey('yellow', 'white')]: 'light-yellow',
  [pairKey('green', 'white')]: 'light-green',
  [pairKey('orange', 'white')]: 'peach',
  [pairKey('purple', 'white')]: 'lavender',

  // Shades with black
  [pairKey('red', 'black')]: 'dark-red',
  [pairKey('blue', 'black')]: 'dark-blue',
  [pairKey('yellow', 'black')]: 'dark-yellow',
  [pairKey('green', 'black')]: 'dark-green',
  [pairKey('orange', 'black')]: 'dark-orange',
  [pairKey('purple', 'black')]: 'dark-purple',

  // Complementary pairs -> brown
  [pairKey('red', 'green')]: 'brown',
  [pairKey('orange', 'blue')]: 'brown',
  [pairKey('yellow', 'purple')]: 'brown',

  // Analogous / tertiary pigment mixes
  [pairKey('red', 'orange')]: 'red-orange',
  [pairKey('yellow', 'orange')]: 'yellow-orange',
  [pairKey('yellow', 'green')]: 'yellow-green',
  [pairKey('blue', 'green')]: 'teal',
  [pairKey('blue', 'purple')]: 'indigo',
  [pairKey('red', 'purple')]: 'magenta',

  // Secondary + secondary pigment mixes -> muddy brown
  [pairKey('orange', 'green')]: 'brown',
  [pairKey('orange', 'purple')]: 'brown',
  [pairKey('green', 'purple')]: 'brown',
};

/** Returns the real pigment paint result of mixing two base paints. Commutative for every pair. */
export function mixPaints(first: BasePaintId, second: BasePaintId): PaintSwatch {
  if (first === second) return PAINT_SWATCHES[first];
  const resultId = PIGMENT_MIX_TABLE[pairKey(first, second)];
  if (resultId === undefined) {
    // Every pair of BASE_PAINT_IDS is listed above; this fallback keeps total coverage.
    return PAINT_SWATCHES.brown;
  }
  return PAINT_SWATCHES[resultId];
}

export interface PredictMixRound {
  readonly id: string;
  readonly first: BasePaintId;
  readonly second: BasePaintId;
  readonly answer: MixedColorId;
  readonly choices: readonly MixedColorId[];
  readonly explain: SpokenHandle;
}

interface Recipe {
  readonly id: string;
  readonly first: BasePaintId;
  readonly second: BasePaintId;
  readonly distractors: readonly [MixedColorId, MixedColorId];
  readonly explain: SpokenHandle;
  readonly olderOnly?: boolean;
}

const PREDICT_RECIPES: readonly Recipe[] = [
  {
    id: 'blue-yellow',
    first: 'blue',
    second: 'yellow',
    distractors: ['purple', 'orange'],
    explain: strings.explainBlueYellow,
  },
  {
    id: 'red-yellow',
    first: 'red',
    second: 'yellow',
    distractors: ['green', 'purple'],
    explain: strings.explainRedYellow,
  },
  {
    id: 'red-blue',
    first: 'red',
    second: 'blue',
    distractors: ['green', 'orange'],
    explain: strings.explainRedBlue,
  },
  {
    id: 'red-white',
    first: 'red',
    second: 'white',
    distractors: ['orange', 'purple'],
    explain: strings.explainRedWhite,
  },
  {
    id: 'blue-white',
    first: 'blue',
    second: 'white',
    distractors: ['green', 'purple'],
    explain: strings.explainBlueWhite,
  },
  {
    id: 'black-white',
    first: 'black',
    second: 'white',
    distractors: ['blue', 'brown'],
    explain: strings.explainBlackWhite,
  },
  {
    id: 'red-green',
    first: 'red',
    second: 'green',
    distractors: ['purple', 'orange'],
    explain: strings.explainRedGreen,
    olderOnly: true,
  },
  {
    id: 'orange-blue',
    first: 'orange',
    second: 'blue',
    distractors: ['green', 'purple'],
    explain: strings.explainOrangeBlue,
    olderOnly: true,
  },
  {
    id: 'blue-green',
    first: 'blue',
    second: 'green',
    distractors: ['purple', 'orange'],
    explain: strings.explainBlueGreen,
    olderOnly: true,
  },
  {
    id: 'yellow-green',
    first: 'yellow',
    second: 'green',
    distractors: ['orange', 'blue'],
    explain: strings.explainYellowGreen,
    olderOnly: true,
  },
];

/** Builds a deterministic sequence of paint-mixing prediction rounds for a band. */
export function buildPredictMixRounds(band: Band, seed: number): readonly PredictMixRound[] {
  const random = createRandom(seed);
  const youngest = visualBand(band) === 'band-3-5';
  const eligible = PREDICT_RECIPES.filter((recipe) => !youngest || recipe.olderOnly !== true);
  return random.shuffle(eligible).map((recipe) => {
    const answer = mixPaints(recipe.first, recipe.second).id;
    const choices = random.shuffle([answer, recipe.distractors[0], recipe.distractors[1]]);
    return {
      id: recipe.id,
      first: recipe.first,
      second: recipe.second,
      answer,
      choices,
      explain: recipe.explain,
    };
  });
}

export type ColorTemperature = 'warm' | 'cool';

export interface WarmCoolItem {
  readonly id: BasePaintId;
  readonly temperature: ColorTemperature;
}

/** The six canonical warm and cool colors taught in K-1 art (Core Knowledge). */
export const WARM_COOL_ITEMS: readonly WarmCoolItem[] = [
  { id: 'red', temperature: 'warm' },
  { id: 'orange', temperature: 'warm' },
  { id: 'yellow', temperature: 'warm' },
  { id: 'blue', temperature: 'cool' },
  { id: 'green', temperature: 'cool' },
  { id: 'purple', temperature: 'cool' },
];

export function temperatureOf(id: BasePaintId): ColorTemperature | null {
  return WARM_COOL_ITEMS.find((item) => item.id === id)?.temperature ?? null;
}

/** Builds a deterministic shuffled deck of the six warm and cool colors to sort. */
export function buildWarmCoolDeck(seed: number): readonly WarmCoolItem[] {
  const random = createRandom(seed);
  return random.shuffle(WARM_COOL_ITEMS);
}
