import { z } from 'zod';
import type { Band } from '../bands.ts';
import type { WorkKind } from '../platform/names.ts';
import { safeIdSchema } from '../platform/validation.ts';

/**
 * Schemas for multi-file saved works. Each kind keeps a versioned JSON manifest beside its
 * thumbnail PNG and assets/. Add new kinds (for example books and sticker scenes) to WORK_KINDS
 * in src/core/platform/names.ts and add their schema case in `parseWorkData` below.
 */

export const MOVIE_SPEEDS = ['slow', 'medium', 'fast'] as const;
export type MovieSpeed = (typeof MOVIE_SPEEDS)[number];

/** Never exceed 3 pictures per second, keeping playback inside the WCAG flash limit. */
export const MOVIE_SPEED_FPS: Readonly<Record<MovieSpeed, 1 | 2 | 3>> = {
  slow: 1,
  medium: 2,
  fast: 3,
};

/** Frame duration in milliseconds, rounded up so actual speed never exceeds the fps cap. */
export function movieFrameDelayMs(speed: MovieSpeed): number {
  return Math.ceil(1000 / MOVIE_SPEED_FPS[speed]);
}

export const MOVIE_FRAME_LIMITS: Readonly<Record<Band, number>> = {
  'band-3-5': 4,
  'band-6-8': 12,
  'band-9-12': 24,
};

export const MAX_MOVIE_FRAMES = 24;

const movieWorkSchema = z.strictObject({
  version: z.literal(1),
  kind: z.literal('movie'),
  speed: z.enum(MOVIE_SPEEDS),
  /** Ordered list of frame asset ids stored under this work's assets/. */
  frames: z.array(safeIdSchema).min(1).max(MAX_MOVIE_FRAMES),
});

export type MovieWorkData = z.infer<typeof movieWorkSchema>;

export type WorkDataByKind = {
  movie: MovieWorkData;
};

export type WorkDataResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly reason: 'invalid' | 'future-version' };

/** Parses and validates a saved work manifest for its kind. Never throws on bad JSON. */
export function parseWorkData<K extends WorkKind>(kind: K, text: string): WorkDataResult<WorkDataByKind[K]> {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'invalid' };
  }
  const versionField = typeof raw === 'object' && raw !== null ? (Reflect.get(raw, 'version') as unknown) : undefined;
  switch (kind) {
    case 'movie': {
      if (typeof versionField === 'number' && Number.isInteger(versionField) && versionField > 1) {
        return { ok: false, reason: 'future-version' };
      }
      const parsed = movieWorkSchema.safeParse(raw);
      return parsed.success ? { ok: true, value: parsed.data } : { ok: false, reason: 'invalid' };
    }
  }
}

/** Asset ids a valid saved work manifest requires to exist beside data.json. */
export function referencedWorkAssets<K extends WorkKind>(kind: K, data: WorkDataByKind[K]): readonly string[] {
  switch (kind) {
    case 'movie':
      return data.frames;
  }
}
