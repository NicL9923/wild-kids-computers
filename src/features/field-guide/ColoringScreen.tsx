import { useLayoutEffect, type RefObject } from 'react';
import type { Page } from '../../core/curriculum/journal.ts';
import type { TopicId } from '../../core/curriculum/topicIds.ts';
import { t } from '../../core/strings/defineStrings.ts';
import { strings as studio } from '../paint-studio/strings.ts';
import { ColorPage } from './ColorPage.tsx';
import { useColoringKeeper, type KeepColoring } from './useColoringKeeper.ts';

interface Props {
  readonly topic: TopicId;
  readonly page: Page | undefined;
  readonly save: (page: Page) => void;
  readonly checkpoint: (() => boolean) | undefined;
  /** Whoever leaves this screen calls what is here first. */
  readonly keepRef: RefObject<KeepColoring | null>;
}

export function ColoringScreen({ topic, page, save, checkpoint, keepRef }: Props) {
  const { change, hold, keep, failed } = useColoringKeeper(topic);
  // In the same step as the page itself, so nobody can leave a page on screen without saving it.
  useLayoutEffect(() => {
    keepRef.current = keep;
    return () => {
      keepRef.current = null;
    };
  }, [keep, keepRef]);
  return (
    <>
      {failed && <p role='alert'>{t(studio.pictureNotSaved)}</p>}
      <ColorPage
        topic={topic}
        page={page}
        checkpoint={checkpoint}
        holdLine={hold}
        save={(next) => {
          save(next);
          change(next);
        }}
      />
    </>
  );
}
