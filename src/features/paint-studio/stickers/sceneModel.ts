import { visualBand, type Band } from '../../../core/bands.ts';
import {
  MAX_STICKER_SIZE,
  MIN_STICKER_SIZE,
  SCENE_STICKER_LIMITS,
  type SceneBackground,
  type SceneSticker,
  type StickerSceneWorkData,
} from '../../../core/storage/works.ts';
import { strings as emojiNames, type EmojiId } from '../../../core/strings/shared/emoji.ts';

export function isEmojiId(id: string): id is EmojiId {
  return Object.hasOwn(emojiNames, id);
}

export interface StickerSceneDraft {
  readonly background: SceneBackground;
  readonly stickers: readonly SceneSticker[];
}

const TURN_STEP_DEGREES = 45;
export const SIZE_STEP = 0.25;
const DEFAULT_STICKER_SIZE = 1;

/** Base sticker width as a fraction of the 16:10 stage width. */
export const BASE_STICKER_RATIO = 0.12;

export function maxStickersFor(band: Band): number {
  return SCENE_STICKER_LIMITS[visualBand(band)];
}

/** Youngest children pick up, put down, and take away stickers. Older bands add copy, turn, size, and front. */
export function allowsArrange(band: Band): boolean {
  return band !== 'band-3-5';
}

export function createEmptyScene(): StickerSceneDraft {
  return {
    background: { kind: 'preset', id: 'meadow' },
    stickers: [],
  };
}

export function clampCoord(value: number): number {
  if (!Number.isFinite(value)) return 0.5;
  return Math.max(0.05, Math.min(0.95, value));
}

export function clampSize(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_STICKER_SIZE;
  return Math.max(MIN_STICKER_SIZE, Math.min(MAX_STICKER_SIZE, Number(value.toFixed(2))));
}

export function normalizeRotation(degrees: number): number {
  if (!Number.isFinite(degrees)) return 0;
  const wrapped = ((degrees % 360) + 360) % 360;
  return wrapped > 180 ? wrapped - 360 : wrapped;
}

/** Stage height divided by width (10 / 16) so overlap checks measure true visual proportions. */
const STAGE_ASPECT = 10 / 16;

/** Maximum fraction of the smaller sticker a newly placed sticker may cover when a free spot exists. */
export const MAX_NEW_STICKER_OVERLAP = 0.25;

/** Fixed well-spread places across the 16:10 scene. Rows 1 and 2 fit even at max sticker size (2.2). */
const STICKER_SPOTS: ReadonlyArray<{ readonly x: number; readonly y: number }> = [
  { x: 0.2, y: 0.68 },
  { x: 0.5, y: 0.68 },
  { x: 0.8, y: 0.68 },
  { x: 0.2, y: 0.26 },
  { x: 0.5, y: 0.26 },
  { x: 0.8, y: 0.26 },
  { x: 0.35, y: 0.47 },
  { x: 0.65, y: 0.47 },
  { x: 0.35, y: 0.82 },
  { x: 0.65, y: 0.82 },
  { x: 0.14, y: 0.47 },
  { x: 0.86, y: 0.47 },
  { x: 0.35, y: 0.2 },
  { x: 0.65, y: 0.2 },
  { x: 0.5, y: 0.47 },
  { x: 0.5, y: 0.84 },
];

/** Fraction of the smaller sticker box covered by the other box in isotropic stage units. */
export function stickerOverlapRatio(
  a: Pick<SceneSticker, 'x' | 'y' | 'size'>,
  b: Pick<SceneSticker, 'x' | 'y' | 'size'>,
): number {
  const halfA = (BASE_STICKER_RATIO * a.size) / 2;
  const halfB = (BASE_STICKER_RATIO * b.size) / 2;
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y) * STAGE_ASPECT;
  const overlapW = Math.max(0, halfA + halfB - dx);
  const overlapH = Math.max(0, halfA + halfB - dy);
  const intersection = overlapW * overlapH;
  if (intersection <= 0) return 0;
  const minArea = Math.min((halfA * 2) ** 2, (halfB * 2) ** 2);
  return minArea > 0 ? intersection / minArea : 0;
}

function maxOverlapWith(candidate: Pick<SceneSticker, 'x' | 'y' | 'size'>, existing: readonly SceneSticker[]): number {
  let worst = 0;
  for (const sticker of existing) {
    worst = Math.max(worst, stickerOverlapRatio(candidate, sticker));
  }
  return worst;
}

function pickFreeSpot(
  candidates: ReadonlyArray<{ readonly x: number; readonly y: number }>,
  existing: readonly SceneSticker[],
  size: number,
): { readonly x: number; readonly y: number } {
  let best: { readonly x: number; readonly y: number } | null = null;
  let bestOverlap = Number.POSITIVE_INFINITY;
  for (const raw of candidates) {
    const spot = { x: clampCoord(raw.x), y: clampCoord(raw.y) };
    const overlap = maxOverlapWith({ ...spot, size }, existing);
    if (overlap <= MAX_NEW_STICKER_OVERLAP) return spot;
    if (overlap < bestOverlap) {
      bestOverlap = overlap;
      best = spot;
    }
  }
  return best ?? { x: 0.5, y: 0.5 };
}

export function addSticker(
  stickers: readonly SceneSticker[],
  maxStickers: number,
  newId: string,
  emoji: string,
  size: number = DEFAULT_STICKER_SIZE,
): { stickers: SceneSticker[]; id: string } | null {
  if (stickers.length >= maxStickers) return null;
  const clampedSize = clampSize(size);
  const spot = pickFreeSpot(STICKER_SPOTS, stickers, clampedSize);
  const created: SceneSticker = {
    id: newId,
    emoji,
    x: spot.x,
    y: spot.y,
    size: clampedSize,
    rotation: 0,
  };
  return { stickers: [...stickers, created], id: newId };
}

export function moveSticker(stickers: readonly SceneSticker[], id: string, x: number, y: number): SceneSticker[] {
  const cx = clampCoord(x);
  const cy = clampCoord(y);
  return stickers.map((sticker) => (sticker.id === id ? { ...sticker, x: cx, y: cy } : sticker));
}

export function duplicateSticker(
  stickers: readonly SceneSticker[],
  id: string,
  maxStickers: number,
  newId: string,
): { stickers: SceneSticker[]; id: string } | null {
  if (stickers.length >= maxStickers) return null;
  const source = stickers.find((sticker) => sticker.id === id);
  if (source === undefined) return null;
  // Step far enough beside the original that overlap stays <= 25% even at maximum sticker size.
  const stepX = BASE_STICKER_RATIO * source.size * 0.85;
  const stepY = stepX / STAGE_ASPECT;
  const nearby: ReadonlyArray<{ readonly x: number; readonly y: number }> = [
    { x: source.x + stepX, y: source.y },
    { x: source.x - stepX, y: source.y },
    { x: source.x, y: source.y + stepY },
    { x: source.x, y: source.y - stepY },
    { x: source.x + stepX, y: source.y + stepY },
    { x: source.x - stepX, y: source.y + stepY },
    { x: source.x + stepX, y: source.y - stepY },
    { x: source.x - stepX, y: source.y - stepY },
    ...STICKER_SPOTS,
  ];
  const spot = pickFreeSpot(nearby, stickers, source.size);
  const copy: SceneSticker = {
    ...source,
    id: newId,
    x: spot.x,
    y: spot.y,
  };
  return { stickers: [...stickers, copy], id: newId };
}

export function rotateSticker(
  stickers: readonly SceneSticker[],
  id: string,
  deltaDegrees = TURN_STEP_DEGREES,
): SceneSticker[] {
  return stickers.map((sticker) =>
    sticker.id === id ? { ...sticker, rotation: normalizeRotation(sticker.rotation + deltaDegrees) } : sticker,
  );
}

export function resizeSticker(stickers: readonly SceneSticker[], id: string, delta: number): SceneSticker[] {
  return stickers.map((sticker) =>
    sticker.id === id ? { ...sticker, size: clampSize(sticker.size + delta) } : sticker,
  );
}

export function bringStickerToFront(stickers: readonly SceneSticker[], id: string): SceneSticker[] {
  const target = stickers.find((sticker) => sticker.id === id);
  if (target === undefined) return [...stickers];
  const rest = stickers.filter((sticker) => sticker.id !== id);
  return [...rest, target];
}

export function removeSticker(stickers: readonly SceneSticker[], id: string): SceneSticker[] {
  return stickers.filter((sticker) => sticker.id !== id);
}

export function hasSceneContent(scene: StickerSceneDraft): boolean {
  return scene.stickers.length > 0 || scene.background.kind === 'picture' || scene.background.id !== 'meadow';
}

export function serializeSceneData(scene: StickerSceneDraft): string {
  const manifest: StickerSceneWorkData = {
    version: 1,
    kind: 'sticker-scene',
    background: scene.background,
    stickers: [...scene.stickers],
  };
  return JSON.stringify(manifest);
}
