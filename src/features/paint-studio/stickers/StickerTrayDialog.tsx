import { useState } from 'react';
import type { Band } from '../../../core/bands.ts';
import { t, type SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { strings as emojiNames, type EmojiId } from '../../../core/strings/shared/emoji.ts';
import { stampCategories } from '../../../registry/stampCategories.ts';
import { EmojiPicture, StudioButton } from '../studio/controls.tsx';
import { PickerPanel } from '../studio/panels.tsx';
import { isYoungest } from '../studio/studioOptions.ts';
import { strings } from './strings.ts';

/** Reuses the paint studio's stamp categories so children can add any sticker to their scene. */
export function StickerTrayDialog({
  band,
  onPick,
  onClose,
  say,
}: {
  band: Band;
  onPick: (emoji: EmojiId) => void;
  onClose: () => void;
  say: (handle: SpokenHandle) => void;
}) {
  const youngest = isYoungest(band);
  const initial = stampCategories[0];
  const [categoryId, setCategoryId] = useState(initial?.id);
  const category = stampCategories.find((item) => item.id === categoryId) ?? initial;
  const visibleStamps = category?.stamps ?? [];

  return (
    <PickerPanel title={t(strings.stickers)} onClose={onClose} wide>
      <div className='wk-sticker-tray-layout' data-youngest={youngest ? 'true' : undefined}>
        <fieldset className='wk-sticker-categories' aria-label={t(strings.stickers)}>
          {stampCategories.map((item) => (
            <StudioButton
              key={item.id}
              label={t(item.title)}
              picture={<EmojiPicture id={item.icon} />}
              pressed={item.id === category?.id}
              onClick={() => {
                setCategoryId(item.id);
                say(item.title);
              }}
            />
          ))}
        </fieldset>
        <div className='wk-sticker-emoji-grid'>
          {visibleStamps.map((id) => (
            <StudioButton
              key={id}
              className='wk-sticker-choice'
              label={t(emojiNames[id])}
              picture={<EmojiPicture id={id} />}
              onClick={() => onPick(id)}
            />
          ))}
        </div>
      </div>
    </PickerPanel>
  );
}
