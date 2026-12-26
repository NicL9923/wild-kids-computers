import { describe, expect, it } from 'vitest';
import { parseWorkData } from '../../../core/storage/works.ts';
import {
  addSticker,
  allowsArrange,
  bringStickerToFront,
  clampCoord,
  clampSize,
  createEmptyScene,
  duplicateSticker,
  hasSceneContent,
  maxStickersFor,
  moveSticker,
  normalizeRotation,
  removeSticker,
  resizeSticker,
  rotateSticker,
  serializeSceneData,
} from './sceneModel.ts';

describe('sceneModel', () => {
  it('enforces per-band sticker limits and arrangement controls', () => {
    expect(maxStickersFor('band-3-5')).toBe(16);
    expect(maxStickersFor('band-6-8')).toBe(30);
    expect(maxStickersFor('band-9-12')).toBe(40);
    expect(allowsArrange('band-3-5')).toBe(false);
    expect(allowsArrange('band-6-8')).toBe(true);
    expect(allowsArrange('band-9-12')).toBe(true);
  });

  it('clamps coordinates, sizes, and rotation angles', () => {
    expect(clampCoord(-2)).toBe(0.05);
    expect(clampCoord(2)).toBe(0.95);
    expect(clampCoord(Number.NaN)).toBe(0.5);
    expect(clampSize(0.1)).toBe(0.5);
    expect(clampSize(9)).toBe(2.2);
    expect(normalizeRotation(225)).toBe(-135);
    expect(normalizeRotation(-225)).toBe(135);
    expect(normalizeRotation(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it('adds, moves, duplicates, rotates, resizes, brings to front, and removes stickers', () => {
    const empty = createEmptyScene();
    expect(hasSceneContent(empty)).toBe(false);

    const first = addSticker(empty.stickers, 2, 's1', 'fox');
    expect(first?.id).toBe('s1');
    const second = addSticker(first?.stickers ?? [], 2, 's2', 'frog');
    expect(second?.stickers.map((s) => s.id)).toEqual(['s1', 's2']);
    // Respects max sticker limit.
    expect(addSticker(second?.stickers ?? [], 2, 's3', 'duck')).toBeNull();
    expect(duplicateSticker(second?.stickers ?? [], 's1', 2, 's3')).toBeNull();

    const moved = moveSticker(second?.stickers ?? [], 's1', 0.25, 0.75);
    expect(moved[0]).toMatchObject({ id: 's1', x: 0.25, y: 0.75 });

    const turned = rotateSticker(moved, 's1', 45);
    expect(turned[0]?.rotation).toBe(45);

    const bigger = resizeSticker(turned, 's1', 0.5);
    expect(bigger[0]?.size).toBe(1.5);

    const front = bringStickerToFront(bigger, 's1');
    expect(front.map((s) => s.id)).toEqual(['s2', 's1']);

    const copied = duplicateSticker(front, 's1', 5, 's3');
    expect(copied?.stickers.map((s) => s.id)).toEqual(['s2', 's1', 's3']);

    const scene = { background: { kind: 'preset' as const, id: 'pond' as const }, stickers: copied?.stickers ?? [] };
    expect(hasSceneContent(scene)).toBe(true);
    const json = serializeSceneData(scene);
    expect(parseWorkData('sticker-scene', json)).toEqual({
      ok: true,
      value: { version: 1, kind: 'sticker-scene', ...scene },
    });

    const removed = removeSticker(scene.stickers, 's1');
    expect(removed.map((s) => s.id)).toEqual(['s2', 's3']);
  });
});
