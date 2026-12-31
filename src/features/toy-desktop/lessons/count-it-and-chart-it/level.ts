import { createRandom } from '../../../../core/activityKit/random.ts';
import { isBandAtLeast, type Band } from '../../../../core/bands.ts';
import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';

export type ChartMode = 'meadow' | 'table' | 'weather-week' | 'scaled-bars' | 'weather-months' | 'investigate';
export type ChartQuestion = 'most' | 'fewest' | 'how-many-more';
export type BarScale = 1 | 2 | 5 | 10;
export type MonthId = 'march' | 'april' | 'may' | 'june' | 'july' | 'august';
export type DayId = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
export type WeatherId = 'sun' | 'cloud' | 'rain' | 'wind';
export type ChartItemId =
  | 'frog'
  | 'butterfly'
  | 'rabbit'
  | 'snail'
  | 'ladybug'
  | 'duck'
  | 'fish'
  | 'turtle'
  | 'crab'
  | 'bee'
  | 'tulip'
  | 'sunflower'
  | 'caterpillar'
  | 'ant'
  | 'apple'
  | 'banana'
  | 'pear'
  | 'orange'
  | 'strawberry'
  | 'cherries'
  | WeatherId;

export interface ChartCategory<Id extends ChartItemId = ChartItemId> {
  readonly id: Id;
  readonly count: number;
  readonly colorIndex: number;
}

export interface MeadowItem {
  readonly key: string;
  readonly id: ChartItemId;
  /** Position in 0..100 percent of the meadow container. */
  readonly x: number;
  readonly y: number;
}

export interface WeatherDay {
  readonly day: DayId;
  readonly weather: WeatherId;
}

export interface MonthCount {
  readonly month: MonthId;
  readonly count: number;
  readonly colorIndex: number;
}

export type InvestigationId = 'meadow-rain' | 'trail-visitors' | 'garden-harvest' | 'sunshine-days';
export type ChartChoice = 'bar' | 'line';

export interface InvestigationRow {
  readonly id: string;
  readonly emoji: EmojiId;
  /** Shown initially in the table; null means missing value. */
  readonly rawValue: number | null;
  /** True clean value after fixing missing or impossible entry. */
  readonly cleanValue: number;
  readonly issue: 'ok' | 'missing' | 'impossible';
}

export interface InvestigationScenario {
  readonly id: InvestigationId;
  readonly questionChoices: readonly [string, string, string];
  readonly rightQuestion: string;
  readonly rows: readonly InvestigationRow[];
  readonly badRowId: string;
  readonly rightChart: ChartChoice;
  readonly claimChoices: readonly [string, string, string];
  readonly rightClaim: string;
}

export type CountChartLevel =
  | {
      readonly mode: 'meadow';
      readonly difficulty: number;
      readonly theme: 'meadow';
      readonly categories: readonly ChartCategory[];
      readonly meadowItems: readonly MeadowItem[];
      readonly question: ChartQuestion;
      readonly comparePair: readonly [ChartItemId, ChartItemId] | null;
      readonly answer: ChartItemId | number;
      readonly numberChoices: readonly number[];
    }
  | {
      readonly mode: 'table';
      readonly difficulty: number;
      readonly theme: 'meadow' | 'pond' | 'garden' | 'fruit';
      readonly categories: readonly ChartCategory[];
      readonly question: ChartQuestion;
      readonly comparePair: readonly [ChartItemId, ChartItemId] | null;
      readonly answer: ChartItemId | number;
      readonly numberChoices: readonly number[];
    }
  | {
      readonly mode: 'weather-week';
      readonly difficulty: number;
      readonly days: readonly WeatherDay[];
      readonly categories: readonly ChartCategory<WeatherId>[];
      readonly question: 'most' | 'how-many-more';
      readonly comparePair: readonly [WeatherId, WeatherId] | null;
      readonly answer: WeatherId | number;
      readonly numberChoices: readonly number[];
    }
  | {
      readonly mode: 'scaled-bars';
      readonly difficulty: number;
      readonly theme: 'meadow' | 'pond' | 'garden' | 'fruit';
      readonly scale: Exclude<BarScale, 1>;
      readonly maxTick: number;
      readonly categories: readonly ChartCategory[];
      readonly comparePair: readonly [ChartItemId, ChartItemId];
      readonly answer: number;
      readonly numberChoices: readonly number[];
    }
  | {
      readonly mode: 'weather-months';
      readonly difficulty: number;
      readonly scale: 2 | 5;
      readonly maxTick: number;
      readonly months: readonly MonthCount[];
      readonly answer: MonthId;
    }
  | {
      readonly mode: 'investigate';
      readonly difficulty: number;
      readonly scenarioId: InvestigationId;
      readonly questionChoices: readonly string[];
      readonly rightQuestion: string;
      readonly rows: readonly InvestigationRow[];
      readonly badRowId: string;
      readonly total: number;
      readonly rightChart: ChartChoice;
      readonly claimChoices: readonly string[];
      readonly rightClaim: string;
    };

const THEMES: readonly {
  readonly id: 'meadow' | 'pond' | 'garden' | 'fruit';
  readonly pool: readonly ChartItemId[];
}[] = [
  { id: 'meadow', pool: ['frog', 'butterfly', 'rabbit', 'snail', 'ladybug', 'duck'] },
  { id: 'pond', pool: ['fish', 'turtle', 'duck', 'frog', 'snail', 'crab'] },
  { id: 'garden', pool: ['bee', 'tulip', 'sunflower', 'caterpillar', 'ant', 'ladybug'] },
  { id: 'fruit', pool: ['apple', 'banana', 'pear', 'orange', 'strawberry', 'cherries'] },
];

/** Fixed grid slots inside the meadow so animals never overlap and stay easy to tap. */
const MEADOW_SLOTS: readonly { readonly x: number; readonly y: number }[] = [
  { x: 16, y: 20 },
  { x: 38, y: 18 },
  { x: 62, y: 20 },
  { x: 84, y: 22 },
  { x: 22, y: 48 },
  { x: 46, y: 46 },
  { x: 70, y: 50 },
  { x: 86, y: 56 },
  { x: 16, y: 78 },
  { x: 38, y: 76 },
  { x: 62, y: 80 },
  { x: 84, y: 80 },
];

/** Strictly distinct counts summing to 10 (3 groups) or 10/11/12 (4 groups). */
const MEADOW_SPLITS_3: readonly (readonly number[])[] = [
  [5, 3, 2],
  [6, 3, 1],
  [5, 4, 1],
];

const MEADOW_SPLITS_4: readonly (readonly number[])[] = [
  [4, 3, 2, 1],
  [5, 3, 2, 1],
  [5, 4, 2, 1],
];

const DAYS_OF_WEEK: readonly DayId[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const WEATHER_TYPES: readonly WeatherId[] = ['sun', 'cloud', 'rain', 'wind'];

/** Strictly distinct counts summing to 7 across 3 weather types (with 4th at 0 omitted). */
const WEATHER_WEEK_SPLITS: readonly (readonly number[])[] = [
  [4, 2, 1],
  [4, 3, 0],
];

const MONTH_GROUPS: readonly (readonly MonthId[])[] = [
  ['march', 'april', 'may', 'june'],
  ['april', 'may', 'june', 'july'],
  ['may', 'june', 'july', 'august'],
];

export const INVESTIGATIONS: readonly InvestigationScenario[] = [
  {
    id: 'meadow-rain',
    questionChoices: ['inv-rain-q-good', 'inv-rain-q-opinion', 'inv-rain-q-future'],
    rightQuestion: 'inv-rain-q-good',
    rows: [
      { id: 'april', emoji: 'rain', rawValue: 10, cleanValue: 10, issue: 'ok' },
      { id: 'may', emoji: 'rain', rawValue: 14, cleanValue: 14, issue: 'ok' },
      { id: 'june', emoji: 'rain', rawValue: 42, cleanValue: 12, issue: 'impossible' },
      { id: 'july', emoji: 'rain', rawValue: 6, cleanValue: 6, issue: 'ok' },
    ],
    badRowId: 'june',
    rightChart: 'line',
    claimChoices: ['inv-rain-c-right', 'inv-rain-c-wrong', 'inv-rain-c-over'],
    rightClaim: 'inv-rain-c-right',
  },
  {
    id: 'trail-visitors',
    questionChoices: ['inv-trail-q-good', 'inv-trail-q-opinion', 'inv-trail-q-why'],
    rightQuestion: 'inv-trail-q-good',
    rows: [
      { id: 'creek', emoji: 'water-drop', rawValue: 30, cleanValue: 30, issue: 'ok' },
      { id: 'oak', emoji: 'tree', rawValue: 15, cleanValue: 15, issue: 'ok' },
      { id: 'pine', emoji: 'pine-tree', rawValue: null, cleanValue: 25, issue: 'missing' },
      { id: 'hill', emoji: 'mountain', rawValue: 20, cleanValue: 20, issue: 'ok' },
    ],
    badRowId: 'pine',
    rightChart: 'bar',
    claimChoices: ['inv-trail-c-right', 'inv-trail-c-wrong', 'inv-trail-c-over'],
    rightClaim: 'inv-trail-c-right',
  },
  {
    id: 'garden-harvest',
    questionChoices: ['inv-garden-q-good', 'inv-garden-q-opinion', 'inv-garden-q-who'],
    rightQuestion: 'inv-garden-q-good',
    rows: [
      { id: 'carrot', emoji: 'carrot', rawValue: 20, cleanValue: 20, issue: 'ok' },
      { id: 'tomato', emoji: 'tomato', rawValue: -4, cleanValue: 16, issue: 'impossible' },
      { id: 'peas', emoji: 'peas', rawValue: 12, cleanValue: 12, issue: 'ok' },
      { id: 'pepper', emoji: 'pepper', rawValue: 8, cleanValue: 8, issue: 'ok' },
    ],
    badRowId: 'tomato',
    rightChart: 'bar',
    claimChoices: ['inv-garden-c-right', 'inv-garden-c-wrong', 'inv-garden-c-over'],
    rightClaim: 'inv-garden-c-right',
  },
  {
    id: 'sunshine-days',
    questionChoices: ['inv-sun-q-good', 'inv-sun-q-opinion', 'inv-sun-q-future'],
    rightQuestion: 'inv-sun-q-good',
    rows: [
      { id: 'march', emoji: 'sun', rawValue: 10, cleanValue: 10, issue: 'ok' },
      { id: 'april', emoji: 'sun', rawValue: 15, cleanValue: 15, issue: 'ok' },
      { id: 'may', emoji: 'sun', rawValue: null, cleanValue: 20, issue: 'missing' },
      { id: 'june', emoji: 'sun', rawValue: 25, cleanValue: 25, issue: 'ok' },
    ],
    badRowId: 'may',
    rightChart: 'line',
    claimChoices: ['inv-sun-c-right', 'inv-sun-c-wrong', 'inv-sun-c-over'],
    rightClaim: 'inv-sun-c-right',
  },
];

export function sortRowsHighToLow<T extends { readonly count: number; readonly id: string }>(rows: readonly T[]): T[] {
  return [...rows].toSorted((a, b) => b.count - a.count || a.id.localeCompare(b.id));
}

/** Builds three unique positive number choices around `answer`, optionally seeding a scale trap. */
function buildNumberChoices(
  answer: number,
  step: number,
  random: ReturnType<typeof createRandom>,
  extraTrap?: number,
): number[] {
  const choices = new Set<number>([answer]);
  const candidates = [
    ...(extraTrap !== undefined && extraTrap > 0 ? [extraTrap] : []),
    answer + step,
    answer - step,
    answer + step * 2,
    answer + 1,
    answer - 1,
    answer + 2,
  ].filter((n) => n > 0 && n !== answer);
  for (const candidate of candidates) {
    if (choices.size >= 3) break;
    choices.add(candidate);
  }
  return random.shuffle([...choices]);
}

function makeMeadowItems(categories: readonly ChartCategory[], random: ReturnType<typeof createRandom>): MeadowItem[] {
  const flatIds = random.shuffle(categories.flatMap((cat) => Array.from({ length: cat.count }, () => cat.id)));
  const slots = random.shuffle([...MEADOW_SLOTS]).slice(0, flatIds.length);
  const items: MeadowItem[] = [];
  flatIds.forEach((id, i) => {
    const slot = slots[i];
    if (slot !== undefined) items.push({ key: `${id}-${String(i)}`, id, x: slot.x, y: slot.y });
  });
  return items;
}

export function generateLevel(seed: number, difficulty: number, band: Band): CountChartLevel {
  const random = createRandom(seed);
  const older = isBandAtLeast(band, 'band-9-12');
  const maxDiff = older ? 8 : 6;
  const clamped = Math.min(Math.max(Math.round(difficulty), 1), maxDiff);

  // Band 6 to 8 progression:
  // L1: meadow 3 groups (most)
  // L2: meadow 4 groups (fewest)
  // L3: meadow 4 groups (how many more)
  // L4: meadow weather week (7 days -> picture chart -> most or how many more)
  // L5: scaled bar chart counting by 2 or 5 (how many more)
  // L6: meadow weather across 4 months (which month had more rain?)
  if (!older) {
    if (clamped <= 3) {
      const themeEntry = THEMES[0];
      if (themeEntry === undefined) throw new Error('No chart themes defined.');
      const groupCount = clamped === 1 ? 3 : 4;
      const chosenIds = random.sample(themeEntry.pool, groupCount);
      const splits = groupCount === 3 ? MEADOW_SPLITS_3 : MEADOW_SPLITS_4;
      const counts = random.shuffle([...random.pick(splits)]);
      const categories: ChartCategory[] = chosenIds.map((id, index) => ({
        id,
        count: counts[index] ?? 1,
        colorIndex: index,
      }));
      const sorted = sortRowsHighToLow(categories);
      const highest = sorted[0];
      const lowest = sorted[sorted.length - 1];
      if (highest === undefined || lowest === undefined) throw new Error('No chart categories generated.');
      const meadowItems = makeMeadowItems(categories, random);
      if (clamped === 3) {
        const diff = highest.count - lowest.count;
        return {
          mode: 'meadow',
          difficulty: clamped,
          theme: 'meadow',
          categories,
          meadowItems,
          question: 'how-many-more',
          comparePair: [highest.id, lowest.id],
          answer: diff,
          numberChoices: buildNumberChoices(diff, 1, random),
        };
      }
      const question: ChartQuestion = clamped === 1 ? 'most' : 'fewest';
      return {
        mode: 'meadow',
        difficulty: clamped,
        theme: 'meadow',
        categories,
        meadowItems,
        question,
        comparePair: null,
        answer: question === 'most' ? highest.id : lowest.id,
        numberChoices: [],
      };
    }

    if (clamped === 4) {
      const chosenWeathers = random.sample(WEATHER_TYPES, 3);
      const split = WEATHER_WEEK_SPLITS[0];
      if (split === undefined) throw new Error('Missing weather split.');
      const counts = random.shuffle([...split]);
      const categories: ChartCategory<WeatherId>[] = chosenWeathers.map((id, index) => ({
        id,
        count: counts[index] ?? 1,
        colorIndex: index,
      }));
      const flat = random.shuffle(categories.flatMap((cat) => Array.from({ length: cat.count }, () => cat.id)));
      const days: WeatherDay[] = DAYS_OF_WEEK.map((day, idx) => ({
        day,
        weather: flat[idx] ?? 'sun',
      }));
      const sorted = sortRowsHighToLow(categories);
      const highest = sorted[0];
      const lowest = sorted[sorted.length - 1];
      if (highest === undefined || lowest === undefined) throw new Error('Missing weather categories.');
      const askDiff = random.next() < 0.5;
      if (askDiff) {
        const diff = highest.count - lowest.count;
        return {
          mode: 'weather-week',
          difficulty: clamped,
          days,
          categories,
          question: 'how-many-more',
          comparePair: [highest.id, lowest.id],
          answer: diff,
          numberChoices: buildNumberChoices(diff, 1, random),
        };
      }
      return {
        mode: 'weather-week',
        difficulty: clamped,
        days,
        categories,
        question: 'most',
        comparePair: null,
        answer: highest.id,
        numberChoices: [],
      };
    }

    if (clamped === 5) {
      const themeEntry = random.pick(THEMES);
      const scale: 2 | 5 = random.pick([2, 5]);
      const chosenIds = random.sample(themeEntry.pool, 4);
      const stepCounts = random.sample([1, 2, 3, 4, 5], 4);
      const categories: ChartCategory[] = chosenIds.map((id, index) => ({
        id,
        count: (stepCounts[index] ?? 1) * scale,
        colorIndex: index,
      }));
      const sorted = sortRowsHighToLow(categories);
      const hi = sorted[0];
      const lo = sorted[2] ?? sorted[sorted.length - 1];
      if (hi === undefined || lo === undefined) throw new Error('Missing scaled categories.');
      const diff = hi.count - lo.count;
      const stepDiff = diff / scale;
      return {
        mode: 'scaled-bars',
        difficulty: clamped,
        theme: themeEntry.id,
        scale,
        maxTick: 6 * scale,
        categories,
        comparePair: [hi.id, lo.id],
        answer: diff,
        numberChoices: buildNumberChoices(diff, scale, random, stepDiff),
      };
    }

    // L6: meadow weather across 4 months (scale 2).
    const monthIds = random.pick(MONTH_GROUPS);
    const scale = 2 as const;
    const stepCounts = random.sample([2, 3, 4, 5, 6], 4);
    const months: MonthCount[] = monthIds.map((month, index) => ({
      month,
      count: (stepCounts[index] ?? 2) * scale,
      colorIndex: index,
    }));
    const sorted = [...months].toSorted((a, b) => b.count - a.count);
    const top = sorted[0];
    if (top === undefined) throw new Error('Missing month counts.');
    return {
      mode: 'weather-months',
      difficulty: clamped,
      scale,
      maxTick: 14,
      months,
      answer: top.month,
    };
  }

  // Band 9 to 12 progression:
  // L1: table 3 groups (1..6, most)
  // L2: table 4 groups (1..9, fewest)
  // L3: table 4 groups (1..9, how many more)
  // L4: scaled bars counting by 2, 5, or 10 (how many more)
  // L5: meadow weather across 4 months (scale 2 or 5, which month had more rain?)
  // L6: data investigation (first 2 scenarios)
  // L7: data investigation (all 4 scenarios)
  // L8 (past): data investigation (all 4 scenarios, time-series and category mix)
  if (clamped <= 3) {
    const themeEntry = random.pick(THEMES);
    const groupCount = clamped === 1 ? 3 : 4;
    const maxCount = clamped === 1 ? 6 : 9;
    const chosenIds = random.sample(themeEntry.pool, groupCount);
    const candidates: number[] = [];
    for (let n = 1; n <= maxCount; n++) candidates.push(n);
    const counts = random.sample(candidates, groupCount);
    const categories: ChartCategory[] = chosenIds.map((id, index) => ({
      id,
      count: counts[index] ?? 1,
      colorIndex: index,
    }));
    const sorted = sortRowsHighToLow(categories);
    const highest = sorted[0];
    const lowest = sorted[sorted.length - 1];
    if (highest === undefined || lowest === undefined) throw new Error('Missing table categories.');
    if (clamped === 3) {
      const diff = highest.count - lowest.count;
      return {
        mode: 'table',
        difficulty: clamped,
        theme: themeEntry.id,
        categories,
        question: 'how-many-more',
        comparePair: [highest.id, lowest.id],
        answer: diff,
        numberChoices: buildNumberChoices(diff, 1, random),
      };
    }
    const question: ChartQuestion = clamped === 1 ? 'most' : 'fewest';
    return {
      mode: 'table',
      difficulty: clamped,
      theme: themeEntry.id,
      categories,
      question,
      comparePair: null,
      answer: question === 'most' ? highest.id : lowest.id,
      numberChoices: [],
    };
  }

  if (clamped === 4) {
    const themeEntry = random.pick(THEMES);
    const scale: 2 | 5 | 10 = random.pick([2, 5, 10]);
    const chosenIds = random.sample(themeEntry.pool, 4);
    const stepCounts = random.sample([1, 2, 3, 4, 5, 6], 4);
    const categories: ChartCategory[] = chosenIds.map((id, index) => ({
      id,
      count: (stepCounts[index] ?? 1) * scale,
      colorIndex: index,
    }));
    const sorted = sortRowsHighToLow(categories);
    const hi = sorted[0];
    const lo = sorted[2] ?? sorted[sorted.length - 1];
    if (hi === undefined || lo === undefined) throw new Error('Missing scaled categories.');
    const diff = hi.count - lo.count;
    const stepDiff = diff / scale;
    return {
      mode: 'scaled-bars',
      difficulty: clamped,
      theme: themeEntry.id,
      scale,
      maxTick: 6 * scale,
      categories,
      comparePair: [hi.id, lo.id],
      answer: diff,
      numberChoices: buildNumberChoices(diff, scale, random, stepDiff),
    };
  }

  if (clamped === 5) {
    const monthIds = random.pick(MONTH_GROUPS);
    const scale: 2 | 5 = random.pick([2, 5]);
    const stepCounts = random.sample([1, 2, 3, 4, 5], 4);
    const months: MonthCount[] = monthIds.map((month, index) => ({
      month,
      count: (stepCounts[index] ?? 1) * scale,
      colorIndex: index,
    }));
    const sorted = [...months].toSorted((a, b) => b.count - a.count);
    const top = sorted[0];
    if (top === undefined) throw new Error('Missing month counts.');
    return {
      mode: 'weather-months',
      difficulty: clamped,
      scale,
      maxTick: 6 * scale,
      months,
      answer: top.month,
    };
  }

  const pool = clamped === 6 ? INVESTIGATIONS.slice(0, 2) : INVESTIGATIONS;
  const scenario = random.pick(pool);
  const total = scenario.rows.reduce((sum, row) => sum + row.cleanValue, 0);
  return {
    mode: 'investigate',
    difficulty: clamped,
    scenarioId: scenario.id,
    questionChoices: random.shuffle([...scenario.questionChoices]),
    rightQuestion: scenario.rightQuestion,
    rows: scenario.rows,
    badRowId: scenario.badRowId,
    total,
    rightChart: scenario.rightChart,
    claimChoices: random.shuffle([...scenario.claimChoices]),
    rightClaim: scenario.rightClaim,
  };
}
