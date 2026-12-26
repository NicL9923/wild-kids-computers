import { createRandom } from '../../../../core/activityKit/random.ts';
import type { Band } from '../../../../core/bands.ts';

/** Every part the lesson can teach across the desktop, laptop, and tablet scenes. */
export const PARTS = ['screen', 'keyboard', 'mouse', 'speaker', 'trackpad', 'camera', 'headphones', 'charger'] as const;
export type PartId = (typeof PARTS)[number];

/** The kinds of computer shown in the scene. */
export const SCENES = ['desktop', 'laptop', 'tablet'] as const;
export type SceneKind = (typeof SCENES)[number];

/** The scene in board units. CSS scales the board to the stage. */
export const BOARD = { width: 1000, height: 600 } as const;

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** The parts each computer has, in the order they join as difficulty rises. */
export const SCENE_PARTS: Readonly<Record<SceneKind, readonly PartId[]>> = {
  desktop: ['screen', 'keyboard', 'mouse', 'speaker', 'trackpad', 'camera', 'headphones', 'charger'],
  laptop: ['screen', 'keyboard', 'trackpad', 'speaker', 'mouse', 'camera', 'headphones', 'charger'],
  tablet: ['screen', 'camera', 'speaker', 'headphones', 'charger'],
};

/**
 * Where each part stands in each scene. Every part is one clear button, well apart from the
 * others, and every dimension stays at least 78 board units so the youngest band keeps 72 CSS px.
 */
export const LAYOUTS: Readonly<Record<SceneKind, Readonly<Partial<Record<PartId, Box>>>>> = {
  desktop: {
    camera: { x: 430, y: 6, width: 140, height: 84 },
    screen: { x: 300, y: 98, width: 400, height: 274 },
    speaker: { x: 130, y: 110, width: 120, height: 240 },
    headphones: { x: 750, y: 110, width: 160, height: 150 },
    charger: { x: 760, y: 280, width: 140, height: 100 },
    trackpad: { x: 60, y: 420, width: 170, height: 150 },
    keyboard: { x: 270, y: 430, width: 460, height: 124 },
    mouse: { x: 790, y: 420, width: 120, height: 150 },
  },
  laptop: {
    camera: { x: 455, y: 12, width: 90, height: 80 },
    screen: { x: 250, y: 98, width: 500, height: 200 },
    speaker: { x: 280, y: 306, width: 440, height: 78 },
    keyboard: { x: 280, y: 390, width: 440, height: 96 },
    trackpad: { x: 420, y: 494, width: 160, height: 80 },
    headphones: { x: 36, y: 200, width: 150, height: 150 },
    charger: { x: 800, y: 220, width: 160, height: 120 },
    mouse: { x: 815, y: 390, width: 120, height: 150 },
  },
  tablet: {
    camera: { x: 456, y: 20, width: 88, height: 80 },
    screen: { x: 240, y: 112, width: 520, height: 320 },
    speaker: { x: 350, y: 444, width: 300, height: 80 },
    headphones: { x: 36, y: 190, width: 155, height: 155 },
    charger: { x: 805, y: 230, width: 160, height: 120 },
  },
};

/** `name`: the child hears the part's name. `clue`: the child hears what the part does. */
type PartsMode = 'name' | 'clue';

/** Parts whose job a young child knows from daily life: these are asked by what they do first. */
const EASY_CLUES: readonly PartId[] = ['screen', 'keyboard', 'speaker', 'headphones'];

interface PartsRow {
  /** How many parts are on the desk (up to what the scene holds). */
  readonly parts: number;
  /** What the child hears. */
  readonly mode: PartsMode;
  /** True when only the parts in `EASY_CLUES` are asked for. */
  readonly easyOnly: boolean;
}

const EASIEST: PartsRow = { parts: 3, mode: 'name', easyOnly: false };

/** Per difficulty: how many parts are on the desk, and what the child hears. */
export const DIFFICULTY: readonly PartsRow[] = [
  EASIEST,
  { parts: 4, mode: 'name', easyOnly: false },
  { parts: 5, mode: 'name', easyOnly: false },
  { parts: 6, mode: 'name', easyOnly: false },
  { parts: 8, mode: 'clue', easyOnly: true },
  { parts: 8, mode: 'clue', easyOnly: false },
];

export interface PartsLevel {
  /** Which computer the scene shows. */
  readonly scene: SceneKind;
  /** The parts on the desk, in the order they join it. */
  readonly parts: readonly PartId[];
  /** The part to find. */
  readonly target: PartId;
  readonly mode: PartsMode;
}

/**
 * A desktop, laptop, or tablet on a desk. Difficulty adds parts, then asks by what a part does
 * instead of its name, first for the parts a child sees used every day.
 */
export function generateLevel(seed: number, difficulty: number, _band: Band): PartsLevel {
  const random = createRandom(seed);
  const scene = random.pick(SCENES);
  const row = DIFFICULTY[Math.min(Math.max(difficulty, 1), DIFFICULTY.length) - 1] ?? EASIEST;
  const parts = SCENE_PARTS[scene].slice(0, row.parts);
  const easy = parts.filter((part) => EASY_CLUES.includes(part));
  const pool = row.easyOnly && easy.length > 0 ? easy : parts;
  return { scene, parts, target: random.pick(pool), mode: row.mode };
}
