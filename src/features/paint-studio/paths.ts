import { isSafeId } from '../../core/platform/names.ts';

/** The paint studio's own screens. */
export const PAINT_STUDIO_PATH = '/paint';
export const PAINT_GALLERY_PATH = '/paint/gallery';
export const PAINT_MOVING_PICTURES_PATH = '/paint/moving';
export const PAINT_BOOK_PATH = '/paint/book';
export const PAINT_STICKERS_PATH = '/paint/stickers';

/** The search parameters the studio reads: a gallery picture to open. */
export interface StudioSearch {
  readonly picture?: string;
}

/** Parses the studio's search parameters. Anything unexpected is dropped, never thrown. */
export function parseStudioSearch(search: Record<string, unknown>): StudioSearch {
  const picture = search.picture;
  return isSafeId(picture) ? { picture } : {};
}

/** The search parameters Moving pictures reads: a saved movie to open. */
export interface MovingSearch {
  readonly movie?: string;
}

/** Parses Moving pictures search parameters. Anything unexpected is dropped, never thrown. */
export function parseMovingSearch(search: Record<string, unknown>): MovingSearch {
  const movie = search.movie;
  return isSafeId(movie) ? { movie } : {};
}

/** The search parameters Make a book reads: a saved book to open. */
export interface BookSearch {
  readonly book?: string;
}

/** Parses Make a book search parameters. Anything unexpected is dropped, never thrown. */
export function parseBookSearch(search: Record<string, unknown>): BookSearch {
  const book = search.book;
  return isSafeId(book) ? { book } : {};
}

/** The search parameters Sticker scenes reads: a saved scene to open. */
export interface StickerSceneSearch {
  readonly scene?: string;
}

/** Parses Sticker scenes search parameters. Anything unexpected is dropped, never thrown. */
export function parseStickerSceneSearch(search: Record<string, unknown>): StickerSceneSearch {
  const scene = search.scene;
  return isSafeId(scene) ? { scene } : {};
}
