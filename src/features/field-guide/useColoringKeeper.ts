import { useCallback, useEffect, useRef, useState } from 'react';
import { kitScheduler } from '../../activityShell/kitTime.ts';
import { useScope } from '../../activityShell/useScope.ts';
import { quitWork } from '../../app/kiosk/quitWork.ts';
import { useAudio } from '../../audio/AudioProvider.tsx';
import type { Page } from '../../core/curriculum/journal.ts';
import type { TopicId } from '../../core/curriculum/topicIds.ts';
import { useBoundedPictures } from '../paint-studio/boundedPictures.ts';
import { strings as studio } from '../paint-studio/strings.ts';
import { Autosaver, type SavablePicture } from '../paint-studio/studio/autosave.ts';
import { AUTOSAVE_DELAY_MS, AUTOSAVE_MAX_WAIT_MS } from '../paint-studio/studio/timing.ts';
import { encodeColoring } from './coloringPicture.ts';

/** The coloring page as the gallery's saver sees it. */
class ColoringSource implements SavablePicture {
  version = 0;
  readonly stroking = false;
  readonly sheet = 0;
  private page: Page | null = null;
  private readonly listeners = new Set<() => void>();

  get blank(): boolean {
    return this.page === null || (this.page.lines.length === 0 && this.page.fills.every((fill) => fill === null));
  }

  /** The newest page. Read only after `change`, which every save follows. */
  get latest(): Page {
    if (this.page === null) throw new Error('Nothing was colored.');
    return this.page;
  }

  change(page: Page): void {
    this.page = page;
    this.version += 1;
    for (const listener of this.listeners) listener();
  }

  end(): void {}

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}

/** Saves everything now. False means the gallery could not take it, so stay on the page. */
export type KeepColoring = () => Promise<boolean>;

/**
 * Puts what a child colors into their gallery, by the paint studio's rules: on its own after a
 * pause, and before the page is let go. Each visit to a page is one new picture, so a later visit
 * never overwrites a picture the child has since painted on in the studio.
 */
export function useColoringKeeper(topic: TopicId) {
  const pictures = useBoundedPictures();
  const scope = useScope();
  const audio = useAudio();
  const [source] = useState(() => new ColoringSource());
  const [failed, setFailed] = useState(false);
  const saver = useRef<Autosaver<ColoringSource> | null>(null);

  const keep = useCallback<KeepColoring>(async () => {
    const current = saver.current;
    if (current === null) return true;
    const wasFailing = current.failing;
    const kept = await current.keep();
    // The first failure speaks through onFailingChange. Say it again on each further try.
    if (!kept && wasFailing) void audio.speak(studio.pictureNotSaved);
    return kept;
  }, [audio]);

  useEffect(() => {
    const next = new Autosaver<ColoringSource>(
      {
        scope,
        delayMs: AUTOSAVE_DELAY_MS,
        maxWaitMs: AUTOSAVE_MAX_WAIT_MS,
        now: () => kitScheduler.monotonic(),
        encode: async (picture) => encodeColoring(topic, picture.latest),
        save: pictures.save,
        onFailingChange: (failing) => {
          setFailed(failing);
          if (failing) void audio.speak(studio.pictureNotSaved);
        },
      },
      { studio: source, id: null, savedVersion: source.version },
    );
    saver.current = next;
    const release = quitWork.hold({ pending: () => next.hasUnsavedChanges, finish: keep });
    return () => {
      release();
      next.dispose();
    };
  }, [audio, keep, pictures, scope, source, topic]);

  const change = useCallback((page: Page) => source.change(page), [source]);
  return { change, keep, failed };
}
