import { isSafeId } from '../../core/platform/names.ts';

/** The paint studio's own screens. */
export const PAINT_STUDIO_PATH = '/paint';
export const PAINT_GALLERY_PATH = '/paint/gallery';
export const PAINT_MOVING_PICTURES_PATH = '/paint/moving';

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
