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

export const BOOK_PAGE_LIMITS: Readonly<Record<Band, number>> = {
  'band-3-5': 6,
  'band-6-8': 8,
  'band-9-12': 12,
};

export const MAX_BOOK_PAGES = 12;
export const MAX_BOOK_TITLE_CHARS = 80;
export const MAX_BOOK_AUTHOR_CHARS = 60;
export const MAX_BOOK_TEXT_CHARS = 1200;

const bookPageSchema = z.strictObject({
  id: safeIdSchema,
  /** Optional painting asset id stored under this work's assets/. */
  pictureAsset: safeIdSchema.nullable(),
  /** Short line or full page of story text. Kept empty for ages 3 to 5. */
  text: z.string().max(MAX_BOOK_TEXT_CHARS),
});

export type BookPageData = z.infer<typeof bookPageSchema>;

const bookWorkSchema = z.strictObject({
  version: z.literal(1),
  kind: z.literal('book'),
  title: z.string().max(MAX_BOOK_TITLE_CHARS),
  author: z.string().max(MAX_BOOK_AUTHOR_CHARS),
  pages: z.array(bookPageSchema).min(1).max(MAX_BOOK_PAGES),
});

export type BookWorkData = z.infer<typeof bookWorkSchema>;

export const SCENE_BACKGROUNDS = ['meadow', 'pond'] as const;
export type SceneBackgroundPreset = (typeof SCENE_BACKGROUNDS)[number];

export const SCENE_STICKER_LIMITS: Readonly<Record<Band, number>> = {
  'band-3-5': 16,
  'band-6-8': 30,
  'band-9-12': 40,
};

export const MAX_SCENE_STICKERS = 40;
export const MIN_STICKER_SIZE = 0.5;
export const MAX_STICKER_SIZE = 2.2;

const sceneBackgroundSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('preset'), id: z.enum(SCENE_BACKGROUNDS) }),
  z.strictObject({ kind: z.literal('picture'), assetId: safeIdSchema }),
]);

export type SceneBackground = z.infer<typeof sceneBackgroundSchema>;

const sceneStickerSchema = z.strictObject({
  id: safeIdSchema,
  emoji: safeIdSchema,
  /** Normalized 0..1 center position across the 16:10 stage. */
  x: z.number().finite().min(0).max(1),
  y: z.number().finite().min(0).max(1),
  size: z.number().finite().min(MIN_STICKER_SIZE).max(MAX_STICKER_SIZE),
  rotation: z.number().finite().min(-360).max(360),
});

export type SceneSticker = z.infer<typeof sceneStickerSchema>;

const stickerSceneWorkSchema = z.strictObject({
  version: z.literal(1),
  kind: z.literal('sticker-scene'),
  background: sceneBackgroundSchema,
  /** Ordered back-to-front; the last sticker draws on top. */
  stickers: z.array(sceneStickerSchema).max(MAX_SCENE_STICKERS),
});

export type StickerSceneWorkData = z.infer<typeof stickerSceneWorkSchema>;

export type WorkDataByKind = {
  movie: MovieWorkData;
  book: BookWorkData;
  'sticker-scene': StickerSceneWorkData;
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
  const isFuture = typeof versionField === 'number' && Number.isInteger(versionField) && versionField > 1;
  switch (kind) {
    case 'movie': {
      if (isFuture) return { ok: false, reason: 'future-version' };
      const parsed = movieWorkSchema.safeParse(raw);
      return parsed.success
        ? // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- narrowed by switch on kind
          { ok: true, value: parsed.data as WorkDataByKind[K] }
        : { ok: false, reason: 'invalid' };
    }
    case 'book': {
      if (isFuture) return { ok: false, reason: 'future-version' };
      const parsed = bookWorkSchema.safeParse(raw);
      return parsed.success
        ? // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- narrowed by switch on kind
          { ok: true, value: parsed.data as WorkDataByKind[K] }
        : { ok: false, reason: 'invalid' };
    }
    case 'sticker-scene': {
      if (isFuture) return { ok: false, reason: 'future-version' };
      const parsed = stickerSceneWorkSchema.safeParse(raw);
      return parsed.success
        ? // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- narrowed by switch on kind
          { ok: true, value: parsed.data as WorkDataByKind[K] }
        : { ok: false, reason: 'invalid' };
    }
  }
}

/** Asset ids a valid saved work manifest requires to exist beside data.json. */
export function referencedWorkAssets<K extends WorkKind>(kind: K, data: WorkDataByKind[K]): readonly string[] {
  switch (kind) {
    case 'movie':
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- narrowed by switch on kind
      return (data as MovieWorkData).frames;
    case 'book':
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- narrowed by switch on kind
      return (data as BookWorkData).pages.flatMap((page) => (page.pictureAsset === null ? [] : [page.pictureAsset]));
    case 'sticker-scene': {
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- narrowed by switch on kind
      const bg = (data as StickerSceneWorkData).background;
      return bg.kind === 'picture' ? [bg.assetId] : [];
    }
  }
}
