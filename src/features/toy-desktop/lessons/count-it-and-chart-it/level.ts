import { createRandom } from '../../../../core/activityKit/random.ts';
import { isBandAtLeast, type Band } from '../../../../core/bands.ts';
import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';

type ChartMode = 'meadow' | 'table';
type ChartQuestion = 'most' | 'fewest';

interface ChartCategory {
  readonly id: EmojiId;
  readonly count: number;
  readonly colorIndex: number;
}

interface MeadowItem {
  readonly key: string;
  readonly id: EmojiId;
  /** Position in 0..100 percent of the meadow container. */
  readonly x: number;
  readonly y: number;
}

export interface CountChartLevel {
  readonly mode: ChartMode;
  readonly theme: 'meadow' | 'pond' | 'garden' | 'fruit';
  readonly categories: readonly ChartCategory[];
  readonly meadowItems: readonly MeadowItem[];
  readonly question: ChartQuestion;
  readonly answer: EmojiId;
}

const THEMES: readonly {
  readonly id: CountChartLevel['theme'];
  readonly pool: readonly EmojiId[];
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

export function sortRowsHighToLow<T extends { readonly count: number; readonly id: EmojiId }>(rows: readonly T[]): T[] {
  return [...rows].toSorted((a, b) => b.count - a.count || a.id.localeCompare(b.id));
}

export function generateLevel(seed: number, difficulty: number, band: Band): CountChartLevel {
  const random = createRandom(seed);
  const clamped = Math.min(Math.max(Math.round(difficulty), 1), 4);
  const mode: ChartMode = isBandAtLeast(band, 'band-9-12') ? 'table' : 'meadow';
  const themeEntry = mode === 'meadow' ? THEMES[0] : random.pick(THEMES);
  if (themeEntry === undefined) throw new Error('No chart themes defined.');
  const groupCount = mode === 'table' || clamped >= 3 ? 4 : 3;
  const chosenIds = random.sample(themeEntry.pool, groupCount);

  let counts: number[];
  if (mode === 'meadow') {
    const splits = groupCount === 3 ? MEADOW_SPLITS_3 : MEADOW_SPLITS_4;
    counts = random.shuffle([...random.pick(splits)]);
  } else {
    const maxCount = clamped <= 2 ? 7 : 9;
    const candidates: number[] = [];
    for (let n = 1; n <= maxCount; n++) candidates.push(n);
    counts = random.sample(candidates, groupCount);
  }

  const categories: ChartCategory[] = chosenIds.map((id, index) => ({
    id,
    count: counts[index] ?? 1,
    colorIndex: index,
  }));

  const question: ChartQuestion = clamped <= 2 ? 'most' : random.pick(['most', 'fewest']);
  const sorted = sortRowsHighToLow(categories);
  const highest = sorted[0];
  const lowest = sorted[sorted.length - 1];
  if (highest === undefined || lowest === undefined) throw new Error('No chart categories generated.');
  const answer = question === 'most' ? highest.id : lowest.id;

  const meadowItems: MeadowItem[] = [];
  if (mode === 'meadow') {
    const flatIds = random.shuffle(categories.flatMap((cat) => Array.from({ length: cat.count }, () => cat.id)));
    const slots = random.shuffle([...MEADOW_SLOTS]).slice(0, flatIds.length);
    flatIds.forEach((id, i) => {
      const slot = slots[i];
      if (slot !== undefined) {
        meadowItems.push({ key: `${id}-${String(i)}`, id, x: slot.x, y: slot.y });
      }
    });
  }

  return { mode, theme: themeEntry.id, categories, meadowItems, question, answer };
}
