import { describe, expect, it } from 'vitest';
import { BANDS } from '../bands.ts';
import {
  MAX_MOVIE_FRAMES,
  MOVIE_FRAME_LIMITS,
  MOVIE_SPEED_FPS,
  MOVIE_SPEEDS,
  movieFrameDelayMs,
  parseWorkData,
  referencedWorkAssets,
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
    for (const band of BANDS) expect(MOVIE_FRAME_LIMITS[band]).toBeLessThanOrEqual(MAX_MOVIE_FRAMES);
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
