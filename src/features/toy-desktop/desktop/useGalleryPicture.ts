import { useEffect, useState } from 'react';
import { withDeadline } from '../../../core/activityKit/deadline.ts';
import { systemScheduler } from '../../../core/activityKit/scheduler.ts';
import type { DesktopKit } from './desktopContext.ts';

/**
 * How long reading a painting may take before the viewer gives up on it, in milliseconds. One PNG
 * read takes well under a second on a slow laptop, and the child looks at an empty frame meanwhile.
 */
export const GALLERY_READ_DEADLINE_MS = 5_000;

/** Real time: a test that pins the kit clock cannot stop the deadline. */
const realTime = systemScheduler();

/** A painting from the gallery: loading, shown from an image URL, gone, or not read in time. */
export type GalleryPicture =
  | { status: 'loading' }
  | { status: 'shown'; url: string }
  | { status: 'gone' }
  | { status: 'timed-out' };

/**
 * Reads a painting from the child's gallery while a picture viewer or wallpaper shows it. A read
 * that does not answer within GALLERY_READ_DEADLINE_MS is given up, and its late answer is dropped.
 * A new `attempt` reads the same painting again.
 */
export function useGalleryPicture(
  pictures: DesktopKit['pictures'],
  pictureId: string | null,
  attempt = 0,
): GalleryPicture {
  const [loaded, setLoaded] = useState<{ pictureId: string; attempt: number; picture: GalleryPicture } | null>(null);
  useEffect(() => {
    if (pictureId === null) return undefined;
    let cancelled = false;
    let made: string | null = null;
    const read = async () => {
      let picture: GalleryPicture;
      try {
        const result = await withDeadline(
          pictures.read(pictureId, 'picture'),
          GALLERY_READ_DEADLINE_MS,
          realTime,
          'Reading the painting',
        );
        if (cancelled) return;
        made = result.ok ? URL.createObjectURL(new Blob([result.value.slice()], { type: 'image/png' })) : null;
        picture = made === null ? { status: 'gone' } : { status: 'shown', url: made };
      } catch {
        picture = { status: 'timed-out' };
      }
      if (!cancelled) setLoaded({ pictureId, attempt, picture });
    };
    void read();
    return () => {
      cancelled = true;
      if (made !== null) URL.revokeObjectURL(made);
    };
  }, [pictures, pictureId, attempt]);
  if (loaded === null || loaded.pictureId !== pictureId || loaded.attempt !== attempt) return { status: 'loading' };
  return loaded.picture;
}
