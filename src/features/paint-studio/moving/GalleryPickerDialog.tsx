import { useEffect, useState } from 'react';
import type { ProfilePictures } from '../../../app/session/sessionStore.ts';
import type { PictureSummary } from '../../../core/platform/bridge.ts';
import { t, type SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { PictureThumbnail } from '../gallery/PictureThumbnail.tsx';
import { strings as paintStrings } from '../strings.ts';
import { EmojiPicture, Glyph, StudioButton } from '../studio/controls.tsx';
import { PickerPanel } from '../studio/panels.tsx';
import { strings } from './strings.ts';

/** Picker that lets a child select gallery pictures in order to start a new moving picture. */
export function GalleryPickerDialog({
  pictures,
  maxFrames,
  busy,
  onConfirm,
  onGoPaint,
  onClose,
  say,
}: {
  pictures: ProfilePictures;
  maxFrames: number;
  busy: boolean;
  onConfirm: (pictureIds: readonly string[]) => void;
  onGoPaint: () => void;
  onClose: () => void;
  say: (handle: SpokenHandle) => void;
}) {
  const [items, setItems] = useState<readonly PictureSummary[] | null>(null);
  const [picked, setPicked] = useState<readonly string[]>([]);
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
      else say(strings.pickGalleryHint);
    })();
    return () => {
      live = false;
    };
  }, [pictures, say]);

  const toggle = (id: string): void => {
    setPicked((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (current.length >= maxFrames) {
        say(strings.frameLimitReached);
        return current;
      }
      return [...current, id];
    });
  };

  const activeLine = failed
    ? strings.actionFailed
    : items !== null && items.length === 0
      ? strings.noGalleryPictures
      : strings.pickGalleryHint;

  return (
    <PickerPanel title={t(strings.pickGalleryTitle)} onClose={onClose} onReplay={() => say(activeLine)} wide>
      <div className='wk-moving-dialog-body'>
        {items !== null && items.length > 0 && (
          <div className='wk-moving-picker-bar'>
            <p className='wk-reading-text wk-moving-picker-hint'>{t(strings.pickGalleryHint)}</p>
            <StudioButton
              className='wk-moving-confirm-btn'
              data-variant='primary'
              label={t(strings.makeFromPicked)}
              picture={<Glyph name='check' />}
              disabled={busy || picked.length === 0}
              onClick={() => onConfirm(picked)}
            />
          </div>
        )}
        {failed && <output className='wk-paint-problem'>{t(strings.actionFailed)}</output>}
        {items !== null && items.length === 0 && (
          <div className='wk-paint-empty'>
            <EmojiPicture id='picture' />
            <p className='wk-reading-text'>{t(strings.noGalleryPictures)}</p>
            <StudioButton
              className='wk-moving-confirm-btn'
              data-variant='primary'
              label={t(paintStrings.title)}
              picture={<EmojiPicture id='paintbrush' />}
              onClick={onGoPaint}
            />
          </div>
        )}
        {items !== null && items.length > 0 && (
          <ul className='wk-moving-gallery-grid' aria-label={t(strings.pickGalleryTitle)}>
            {items.map((item, index) => {
              const order = picked.indexOf(item.id);
              const selected = order >= 0;
              return (
                <li key={item.id}>
                  <button
                    type='button'
                    className='wk-moving-gallery-choice'
                    aria-pressed={selected}
                    aria-label={`${t(strings.frameNumber)} ${String(index + 1)}`}
                    disabled={busy}
                    onClick={() => toggle(item.id)}
                  >
                    <PictureThumbnail pictures={pictures} summary={item} />
                    {selected && (
                      <span className='wk-moving-order-badge' aria-hidden='true'>
                        {order + 1}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </PickerPanel>
  );
}
