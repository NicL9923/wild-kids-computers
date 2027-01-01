import { useEffect, useState } from 'react';
import type { ProfilePictures, ProfileWorks } from '../../../app/session/sessionStore.ts';
import type { PictureSummary } from '../../../core/platform/bridge.ts';
import { t, type SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { PictureThumbnail } from '../gallery/PictureThumbnail.tsx';
import { strings as paintStrings } from '../strings.ts';
import { EmojiPicture, StudioButton } from '../studio/controls.tsx';
import { PickerPanel } from '../studio/panels.tsx';
import { BookSourceTabs } from './scenes/BookSourceTabs.tsx';
import { strings } from './strings.ts';

/** Picks one painting from the active child's gallery (or a sticker scene / robot drawing). */
export function BookPicturePicker({
  pictures,
  works,
  title,
  onPick,
  onPickBytes,
  onGoPaint,
  onBeforeLeave,
  onClose,
  say,
}: {
  pictures: ProfilePictures;
  works?: ProfileWorks;
  title: string;
  onPick: (pictureId: string) => void;
  onPickBytes?: (png: Uint8Array) => void;
  onGoPaint: () => void;
  onBeforeLeave?: () => Promise<void>;
  onClose: () => void;
  say: (handle: SpokenHandle) => void;
}) {
  const [items, setItems] = useState<readonly PictureSummary[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    void (async () => {
      const result = await pictures.list('gallery');
      if (!live) return;
      if (!result.ok) {
        setFailed(true);
        setItems([]);
        say(strings.actionFailed);
        return;
      }
      setItems(result.value);
      if (result.value.length === 0) say(strings.noGalleryPictures);
    })();
    return () => {
      live = false;
    };
  }, [pictures, say]);

  const activeLine = failed
    ? strings.actionFailed
    : items !== null && items.length === 0
      ? strings.noGalleryPictures
      : strings.pickPicture;

  const paintingsContent = (
    <>
      {failed && <output className='wk-paint-problem'>{t(strings.actionFailed)}</output>}
      {items !== null && items.length === 0 && (
        <div className='wk-paint-empty'>
          <EmojiPicture id='picture' />
          <p className='wk-reading-text'>{t(strings.noGalleryPictures)}</p>
          <StudioButton
            className='wk-book-inline-btn'
            data-variant='primary'
            label={t(paintStrings.title)}
            picture={<EmojiPicture id='paintbrush' />}
            onClick={onGoPaint}
          />
        </div>
      )}
      {items !== null && items.length > 0 && (
        <ul className='wk-book-gallery-grid' aria-label={title}>
          {items.map((item, index) => (
            <li key={item.id}>
              <button
                type='button'
                className='wk-book-gallery-choice'
                aria-label={`${t(strings.pickPicture)} ${String(index + 1)}`}
                onClick={() => onPick(item.id)}
              >
                <PictureThumbnail pictures={pictures} summary={item} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );

  return (
    <PickerPanel title={title} onClose={onClose} onReplay={() => say(activeLine)} wide>
      <div className='wk-book-dialog-body'>
        {works !== undefined && onPickBytes !== undefined ? (
          <BookSourceTabs
            works={works}
            onPickBytes={onPickBytes}
            onBeforeLeave={onBeforeLeave}
            say={say}
            paintingsContent={paintingsContent}
          />
        ) : (
          paintingsContent
        )}
      </div>
    </PickerPanel>
  );
}
