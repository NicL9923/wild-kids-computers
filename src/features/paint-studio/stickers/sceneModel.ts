import type { Band } from '../../../core/bands.ts';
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
  return SCENE_STICKER_LIMITS[band];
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

export function addSticker(
  stickers: readonly SceneSticker[],
  maxStickers: number,
  newId: string,
  emoji: string,
): { stickers: SceneSticker[]; id: string } | null {
  if (stickers.length >= maxStickers) return null;
  // Stagger each newly added sticker slightly so repeated taps stay easy to pick up separately.
  const offset = (stickers.length % 5) * 0.04 - 0.08;
  const created: SceneSticker = {
    id: newId,
    emoji,
    x: clampCoord(0.5 + offset),
    y: clampCoord(0.55 + ((stickers.length % 3) - 1) * 0.04),
    size: DEFAULT_STICKER_SIZE,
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
  const copy: SceneSticker = {
    ...source,
    id: newId,
    x: clampCoord(source.x + 0.06),
    y: clampCoord(source.y + 0.06),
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
