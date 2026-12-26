import { describe, expect, it } from 'vitest';
import { BANDS } from '../../../core/bands.ts';
import { DOCUMENT_HEIGHT, DOCUMENT_WIDTH } from '../../../core/paint/document.ts';
import { createSurface } from '../../../core/paint/surface.ts';
import { parseWorkData } from '../../../core/storage/works.ts';
import {
  appendBlankFrame,
  clampedSpeed,
  createFrameFromSurface,
  delayMsForBand,
  duplicateFrameAt,
  maxFramesFor,
  moveFrame,
  removeFrameAt,
  reorderFrameById,
  serializeMovieData,
  speedsFor,
  stepPlaybackIndex,
} from './movieModel.ts';

function solidFrame(id: string, red: number) {
  return createFrameFromSurface(id, createSurface(DOCUMENT_WIDTH, DOCUMENT_HEIGHT, { r: red, g: 40, b: 80, a: 255 }));
}

describe('movieModel', () => {
  it('enforces per-band frame and speed rules while staying at or under 3 fps', () => {
    expect(maxFramesFor('band-3-5')).toBe(4);
    expect(maxFramesFor('band-6-8')).toBe(12);
    expect(maxFramesFor('band-9-12')).toBe(24);
    expect(speedsFor('band-3-5')).toEqual(['medium']);
    expect(clampedSpeed('band-3-5', 'fast')).toBe('medium');
    expect(speedsFor('band-6-8')).toEqual(['slow', 'medium', 'fast']);
    expect(speedsFor('band-9-12')).toEqual(['slow', 'medium', 'fast']);
    for (const band of BANDS) {
      for (const speed of speedsFor(band)) {
        expect(delayMsForBand(band, speed)).toBeGreaterThanOrEqual(334);
      }
    }
  });

  it('adds, duplicates, removes, and reorders frames safely', () => {
    const start = [solidFrame('a', 10), solidFrame('b', 100)];
    const blank = appendBlankFrame(start, 0, 4, 'c');
    expect(blank?.frames.map((f) => f.id)).toEqual(['a', 'c', 'b']);
    expect(blank?.index).toBe(1);

    const copy = duplicateFrameAt(blank?.frames ?? [], 2, 4, 'd');
    expect(copy?.frames.map((f) => f.id)).toEqual(['a', 'c', 'b', 'd']);
    expect(copy?.frames[3]?.doc.doc.paint.data[0]).toBe(100);
    // At limit (4) no more frames can be added or copied.
    expect(appendBlankFrame(copy?.frames ?? [], 0, 4, 'e')).toBeNull();
    expect(duplicateFrameAt(copy?.frames ?? [], 0, 4, 'f')).toBeNull();

    const moved = moveFrame(copy?.frames ?? [], 3, 0);
    expect(moved.frames.map((f) => f.id)).toEqual(['d', 'a', 'c', 'b']);
    expect(moved.index).toBe(0);

    expect(reorderFrameById(moved.frames, 'b', 'a').map((f) => f.id)).toEqual(['d', 'b', 'a', 'c']);

    const removed = removeFrameAt(start, 0);
    expect(removed?.frames.map((f) => f.id)).toEqual(['b']);
    // Cannot remove the last remaining frame.
    expect(removeFrameAt(removed?.frames ?? [], 0)).toBeNull();
  });

  it('steps playback forward and backward around the loop', () => {
    expect(stepPlaybackIndex(0, 3, 1)).toBe(1);
    expect(stepPlaybackIndex(2, 3, 1)).toBe(0);
    expect(stepPlaybackIndex(0, 3, -1)).toBe(2);
    expect(stepPlaybackIndex(0, 0, 1)).toBe(0);
  });

  it('serializes movie metadata accepted by parseWorkData', () => {
    const frames = [solidFrame('one', 20), solidFrame('two', 200)];
    const json = serializeMovieData('slow', frames);
    expect(parseWorkData('movie', json)).toEqual({
      ok: true,
      value: { version: 1, kind: 'movie', speed: 'slow', frames: ['one', 'two'] },
    });
  });
});
