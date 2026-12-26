import { describe, expect, it } from 'vitest';
import { MAX_STICKER_SIZE, parseWorkData } from '../../../core/storage/works.ts';
import {
  MAX_NEW_STICKER_OVERLAP,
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
  stickerOverlapRatio,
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

  it('spreads new stickers so none covers more than a quarter of another at default and max size', () => {
    let list = createEmptyScene().stickers;
    for (let i = 0; i < 6; i++) {
      const next = addSticker(list, 16, `m-${i}`, 'fox', MAX_STICKER_SIZE);
      expect(next).not.toBeNull();
      const added = next?.stickers.at(-1);
      expect(added).toBeDefined();
      const worst = added === undefined ? 1 : Math.max(0, ...list.map((item) => stickerOverlapRatio(added, item)));
      expect(worst).toBeLessThanOrEqual(MAX_NEW_STICKER_OVERLAP);
      list = next?.stickers ?? list;
    }

    // Default-size stickers stay well-spread across a busy scene of 12.
    let smallList = createEmptyScene().stickers;
    for (let i = 0; i < 12; i++) {
      const next = addSticker(smallList, 16, `s-${i}`, 'duck');
      const added = next?.stickers.at(-1);
      expect(added).toBeDefined();
      const worst = added === undefined ? 1 : Math.max(0, ...smallList.map((item) => stickerOverlapRatio(added, item)));
      expect(worst).toBeLessThanOrEqual(MAX_NEW_STICKER_OVERLAP);
      smallList = next?.stickers ?? smallList;
    }
  });

  it('places copied stickers beside the original without piling up, even at max sticker size', () => {
    const start = addSticker(createEmptyScene().stickers, 16, 'orig', 'frog', MAX_STICKER_SIZE);
    expect(start).not.toBeNull();
    let list = start?.stickers ?? [];
    for (let i = 0; i < 4; i++) {
      const copied = duplicateSticker(list, 'orig', 16, `copy-${i}`);
      expect(copied).not.toBeNull();
      const added = copied?.stickers.at(-1);
      expect(added).toBeDefined();
      const worst = added === undefined ? 1 : Math.max(0, ...list.map((item) => stickerOverlapRatio(added, item)));
      expect(worst).toBeLessThanOrEqual(MAX_NEW_STICKER_OVERLAP);
      list = copied?.stickers ?? list;
    }
  });
});
