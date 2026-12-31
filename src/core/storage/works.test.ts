import { describe, expect, it } from 'vitest';
import { BANDS, visualBand } from '../bands.ts';
import {
  BOOK_PAGE_LIMITS,
  MAX_BOOK_PAGES,
  MAX_BOOK_TEXT_CHARS,
  MAX_MOVIE_FRAMES,
  MAX_SCENE_STICKERS,
  MOVIE_FRAME_LIMITS,
  MOVIE_SPEED_FPS,
  MOVIE_SPEEDS,
  SCENE_STICKER_LIMITS,
  movieFrameDelayMs,
  parseWorkData,
  referencedWorkAssets,
  validateWork,
} from './works.ts';

describe('movie work schema and limits', () => {
  it('never exceeds 3 pictures per second at any speed', () => {
    for (const speed of MOVIE_SPEEDS) {
      expect(MOVIE_SPEED_FPS[speed]).toBeLessThanOrEqual(3);
      expect(movieFrameDelayMs(speed)).toBeGreaterThanOrEqual(334);
      expect(1000 / movieFrameDelayMs(speed)).toBeLessThanOrEqual(3);
    }
  });

  it('caps frame counts per band from 4 to 24', () => {
    expect(MOVIE_FRAME_LIMITS['band-3-5']).toBe(4);
    expect(MOVIE_FRAME_LIMITS['band-6-8']).toBe(12);
    expect(MOVIE_FRAME_LIMITS['band-9-12']).toBe(24);
    for (const band of BANDS) expect(MOVIE_FRAME_LIMITS[visualBand(band)]).toBeLessThanOrEqual(MAX_MOVIE_FRAMES);
  });

  it('parses valid movie manifests and reports referenced assets', () => {
    const data = {
      version: 1 as const,
      kind: 'movie' as const,
      speed: 'fast' as const,
      frames: ['frame-a', 'frame-b'],
    };
    const parsed = parseWorkData('movie', JSON.stringify(data));
    expect(parsed).toEqual({ ok: true, value: data });
    expect(referencedWorkAssets('movie', data)).toEqual(['frame-a', 'frame-b']);
  });

  it('rejects bad JSON, missing fields, future versions, unsafe ids, and out-of-range frame counts', () => {
    expect(parseWorkData('movie', '{')).toEqual({ ok: false, reason: 'invalid' });
    expect(parseWorkData('movie', JSON.stringify({ version: 2, kind: 'movie', speed: 'slow', frames: ['a'] }))).toEqual(
      { ok: false, reason: 'future-version' },
    );
    expect(parseWorkData('movie', JSON.stringify({ version: 1, kind: 'movie', speed: 'slow', frames: [] }))).toEqual({
      ok: false,
      reason: 'invalid',
    });
    expect(
      parseWorkData(
        'movie',
        JSON.stringify({
          version: 1,
          kind: 'movie',
          speed: 'slow',
          frames: Array.from({ length: 25 }, (_, i) => `f-${i}`),
        }),
      ),
    ).toEqual({ ok: false, reason: 'invalid' });
    expect(
      parseWorkData('movie', JSON.stringify({ version: 1, kind: 'movie', speed: 'slow', frames: ['../bad'] })),
    ).toEqual({ ok: false, reason: 'invalid' });
    expect(
      parseWorkData('movie', JSON.stringify({ version: 1, kind: 'movie', speed: 'turbo', frames: ['a'] })),
    ).toEqual({ ok: false, reason: 'invalid' });
    expect(
      parseWorkData('movie', JSON.stringify({ version: 1, kind: 'movie', speed: 'slow', frames: ['a'], extra: 1 })),
    ).toEqual({ ok: false, reason: 'invalid' });
  });
});

describe('book work schema and limits', () => {
  it('caps page counts per band from 6 to 12', () => {
    expect(BOOK_PAGE_LIMITS['band-3-5']).toBe(6);
    expect(BOOK_PAGE_LIMITS['band-6-8']).toBe(8);
    expect(BOOK_PAGE_LIMITS['band-9-12']).toBe(12);
    for (const band of BANDS) expect(BOOK_PAGE_LIMITS[visualBand(band)]).toBeLessThanOrEqual(MAX_BOOK_PAGES);
  });

  it('parses valid book manifests and reports referenced picture assets', () => {
    const data = {
      version: 1 as const,
      kind: 'book' as const,
      title: 'My fox book',
      author: 'Sam',
      pages: [
        { id: 'page-1', pictureAsset: 'pic-a', text: 'Once upon a time.' },
        { id: 'page-2', pictureAsset: null, text: 'The end.' },
      ],
    };
    expect(parseWorkData('book', JSON.stringify(data))).toEqual({ ok: true, value: data });
    expect(referencedWorkAssets('book', data)).toEqual(['pic-a']);
  });

  it('rejects bad JSON, future versions, empty pages, oversized text, and unsafe ids', () => {
    expect(parseWorkData('book', '{')).toEqual({ ok: false, reason: 'invalid' });
    expect(
      parseWorkData(
        'book',
        JSON.stringify({
          version: 2,
          kind: 'book',
          title: '',
          author: '',
          pages: [{ id: 'p1', pictureAsset: null, text: '' }],
        }),
      ),
    ).toEqual({ ok: false, reason: 'future-version' });
    expect(
      parseWorkData('book', JSON.stringify({ version: 1, kind: 'book', title: '', author: '', pages: [] })),
    ).toEqual({
      ok: false,
      reason: 'invalid',
    });
    expect(
      parseWorkData(
        'book',
        JSON.stringify({
          version: 1,
          kind: 'book',
          title: '',
          author: '',
          pages: [{ id: 'p1', pictureAsset: null, text: 'a'.repeat(MAX_BOOK_TEXT_CHARS + 1) }],
        }),
      ),
    ).toEqual({ ok: false, reason: 'invalid' });
    expect(
      parseWorkData(
        'book',
        JSON.stringify({
          version: 1,
          kind: 'book',
          title: '',
          author: '',
          pages: Array.from({ length: MAX_BOOK_PAGES + 1 }, (_, i) => ({ id: `p-${i}`, pictureAsset: null, text: '' })),
        }),
      ),
    ).toEqual({ ok: false, reason: 'invalid' });
    expect(
      parseWorkData(
        'book',
        JSON.stringify({
          version: 1,
          kind: 'book',
          title: '',
          author: '',
          pages: [{ id: '../bad', pictureAsset: null, text: '' }],
        }),
      ),
    ).toEqual({ ok: false, reason: 'invalid' });
  });
});

describe('sticker-scene work schema and limits', () => {
  it('caps sticker counts per band from 16 to 40', () => {
    expect(SCENE_STICKER_LIMITS['band-3-5']).toBe(16);
    expect(SCENE_STICKER_LIMITS['band-6-8']).toBe(30);
    expect(SCENE_STICKER_LIMITS['band-9-12']).toBe(40);
    for (const band of BANDS) expect(SCENE_STICKER_LIMITS[visualBand(band)]).toBeLessThanOrEqual(MAX_SCENE_STICKERS);
  });

  it('parses preset and painting sticker-scene manifests and reports referenced assets', () => {
    const presetScene = {
      version: 1 as const,
      kind: 'sticker-scene' as const,
      background: { kind: 'preset' as const, id: 'pond' as const },
      stickers: [{ id: 's1', emoji: 'frog', x: 0.4, y: 0.6, size: 1, rotation: 0 }],
    };
    expect(parseWorkData('sticker-scene', JSON.stringify(presetScene))).toEqual({ ok: true, value: presetScene });
    expect(referencedWorkAssets('sticker-scene', presetScene)).toEqual([]);

    const paintedScene = {
      version: 1 as const,
      kind: 'sticker-scene' as const,
      background: { kind: 'picture' as const, assetId: 'bg-pic' },
      stickers: [],
    };
    expect(parseWorkData('sticker-scene', JSON.stringify(paintedScene))).toEqual({ ok: true, value: paintedScene });
    expect(referencedWorkAssets('sticker-scene', paintedScene)).toEqual(['bg-pic']);
  });

  it('rejects bad JSON, future versions, invalid backgrounds, bad coordinates, and extra stickers', () => {
    expect(parseWorkData('sticker-scene', 'not json')).toEqual({ ok: false, reason: 'invalid' });
    expect(
      parseWorkData(
        'sticker-scene',
        JSON.stringify({
          version: 2,
          kind: 'sticker-scene',
          background: { kind: 'preset', id: 'meadow' },
          stickers: [],
        }),
      ),
    ).toEqual({ ok: false, reason: 'future-version' });
    expect(
      parseWorkData(
        'sticker-scene',
        JSON.stringify({
          version: 1,
          kind: 'sticker-scene',
          background: { kind: 'preset', id: 'volcano' },
          stickers: [],
        }),
      ),
    ).toEqual({ ok: false, reason: 'invalid' });
    expect(
      parseWorkData(
        'sticker-scene',
        JSON.stringify({
          version: 1,
          kind: 'sticker-scene',
          background: { kind: 'preset', id: 'meadow' },
          stickers: [{ id: 's1', emoji: 'fox', x: 1.5, y: 0.5, size: 1, rotation: 0 }],
        }),
      ),
    ).toEqual({ ok: false, reason: 'invalid' });
    expect(
      parseWorkData(
        'sticker-scene',
        JSON.stringify({
          version: 1,
          kind: 'sticker-scene',
          background: { kind: 'preset', id: 'meadow' },
          stickers: Array.from({ length: MAX_SCENE_STICKERS + 1 }, (_, i) => ({
            id: `s-${i}`,
            emoji: 'fox',
            x: 0.5,
            y: 0.5,
            size: 1,
            rotation: 0,
          })),
        }),
      ),
    ).toEqual({ ok: false, reason: 'invalid' });
  });
});

describe('unique identities and validateWork', () => {
  it('rejects duplicate frame, page, and sticker ids', () => {
    expect(
      parseWorkData('movie', JSON.stringify({ version: 1, kind: 'movie', speed: 'slow', frames: ['f1', 'f1'] })),
    ).toEqual({ ok: false, reason: 'invalid' });
    expect(
      parseWorkData(
        'book',
        JSON.stringify({
          version: 1,
          kind: 'book',
          title: 'Dup',
          author: '',
          pages: [
            { id: 'p1', pictureAsset: null, text: 'One' },
            { id: 'p1', pictureAsset: null, text: 'Two' },
          ],
        }),
      ),
    ).toEqual({ ok: false, reason: 'invalid' });
    expect(
      parseWorkData(
        'sticker-scene',
        JSON.stringify({
          version: 1,
          kind: 'sticker-scene',
          background: { kind: 'preset', id: 'meadow' },
          stickers: [
            { id: 's1', emoji: 'fox', x: 0.2, y: 0.2, size: 1, rotation: 0 },
            { id: 's1', emoji: 'owl', x: 0.8, y: 0.8, size: 1, rotation: 0 },
          ],
        }),
      ),
    ).toEqual({ ok: false, reason: 'invalid' });
  });

  it('requires asset ids to equal referenced assets and rejects duplicate or unsafe asset ids', () => {
    const movie = JSON.stringify({ version: 1, kind: 'movie', speed: 'medium', frames: ['f2', 'f1'] });
    expect(validateWork('movie', movie, ['f1', 'f2'])).toMatchObject({ ok: true, assets: ['f1', 'f2'] });
    expect(validateWork('movie', movie, ['f1'])).toMatchObject({ ok: false, reason: 'asset-mismatch' });
    expect(validateWork('movie', movie, ['f1', 'f2', 'extra'])).toMatchObject({ ok: false, reason: 'asset-mismatch' });
    expect(validateWork('movie', movie, ['f1', 'f1', 'f2'])).toMatchObject({ ok: false, reason: 'invalid' });
    expect(validateWork('movie', movie, ['f1', '../bad'])).toMatchObject({ ok: false, reason: 'invalid' });
    expect(
      validateWork(
        'movie',
        movie,
        Array.from({ length: 65 }, (_, i) => `a-${i}`),
      ),
    ).toMatchObject({ ok: false, reason: 'too-large' });
    expect(validateWork('movie', '{', [])).toMatchObject({ ok: false, reason: 'invalid' });
  });
});
