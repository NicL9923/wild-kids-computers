import { useEffect, useState } from 'react';
import type { ProfilePictures } from '../../../app/session/sessionStore.ts';
import type { PictureSummary } from '../../../core/platform/bridge.ts';
import { SCENE_BACKGROUNDS, type SceneBackground, type SceneBackgroundPreset } from '../../../core/storage/works.ts';
import { t, type SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { PictureThumbnail } from '../gallery/PictureThumbnail.tsx';
import { strings as paintStrings } from '../strings.ts';
import { EmojiPicture, StudioButton } from '../studio/controls.tsx';
import { PickerPanel } from '../studio/panels.tsx';
import { PRESET_BACKGROUND_URLS } from './sceneRender.ts';
import { strings } from './strings.ts';

/** Picks a preset background (meadow or pond) or one of the child's own paintings. */
export function BackgroundPickerDialog({
  pictures,
  current,
  onPickPreset,
  onPickPicture,
  onGoPaint,
  onClose,
  say,
}: {
  pictures: ProfilePictures;
  current: SceneBackground;
  onPickPreset: (preset: SceneBackgroundPreset) => void;
  onPickPicture: (pictureId: string) => void;
  onGoPaint: () => void;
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
      : strings.backgrounds;

  return (
    <PickerPanel title={t(strings.backgrounds)} onClose={onClose} onReplay={() => say(activeLine)} wide>
      <div className='wk-sticker-dialog-body'>
        <div className='wk-sticker-bg-grid'>
          {SCENE_BACKGROUNDS.map((preset) => {
            const selected = current.kind === 'preset' && current.id === preset;
            return (
              <button
                key={preset}
                type='button'
                className='wk-sticker-bg-choice'
                aria-pressed={selected}
                aria-label={t(strings[`bg-${preset}`])}
                onClick={() => onPickPreset(preset)}
              >
                <img src={PRESET_BACKGROUND_URLS[preset]} alt='' draggable={false} />
                <span className='wk-sticker-bg-label wk-reading-text'>{t(strings[`bg-${preset}`])}</span>
              </button>
            );
          })}
        </div>

        <h3 className='wk-sticker-subheading wk-reading-text'>{t(strings['bg-picture'])}</h3>
        {failed && <output className='wk-paint-problem'>{t(strings.actionFailed)}</output>}
        {items !== null && items.length === 0 && (
          <div className='wk-sticker-empty-row'>
            <EmojiPicture id='picture' />
            <p className='wk-reading-text'>{t(strings.noGalleryPictures)}</p>
            <StudioButton
              className='wk-sticker-paint-btn'
              data-variant='primary'
              label={t(paintStrings.title)}
              picture={<EmojiPicture id='paintbrush' />}
              onClick={onGoPaint}
            />
          </div>
        )}
        {items !== null && items.length > 0 && (
          <ul className='wk-sticker-gallery-grid' aria-label={t(strings['bg-picture'])}>
            {items.map((item, index) => (
              <li key={item.id}>
                <button
                  type='button'
                  className='wk-sticker-bg-choice'
                  aria-label={`${t(strings['bg-picture'])} ${String(index + 1)}`}
                  onClick={() => onPickPicture(item.id)}
                >
                  <PictureThumbnail pictures={pictures} summary={item} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </PickerPanel>
  );
}
