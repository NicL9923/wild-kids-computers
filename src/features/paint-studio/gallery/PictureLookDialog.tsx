import { useEffect, useState } from 'react';
import type { ProfilePictures } from '../../../app/session/sessionStore.ts';
import { InterfaceIcon } from '../../../components/ui/InterfaceIcon.tsx';
import type { Band } from '../../../core/bands.ts';
import type { PictureSummary } from '../../../core/platform/bridge.ts';
import { t, type SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { lookPromptsFor, type LookOption } from '../ideas/lookPrompts.ts';
import { strings as lookStrings } from '../look/strings.ts';
import { EmojiPicture, StudioButton } from '../studio/controls.tsx';
import { PickerPanel } from '../studio/panels.tsx';
import { PictureThumbnail } from './PictureThumbnail.tsx';

/**
 * Shows one of the child's own gallery paintings alongside calm spoken art-response prompts
 * ("What do you see first?", "What would you add or change?") with zero grading or scores.
 */
export function PictureLookDialog({
  band,
  pictures,
  summary,
  onOpenPaint,
  onClose,
  say,
}: {
  readonly band: Band;
  readonly pictures: ProfilePictures;
  readonly summary: PictureSummary;
  readonly onOpenPaint: (id: string) => void;
  readonly onClose: () => void;
  readonly say: (handle: SpokenHandle) => void;
}) {
  const prompts = lookPromptsFor(band);
  const [promptIndex, setPromptIndex] = useState(0);
  const [picked, setPicked] = useState<LookOption | null>(null);
  const current = prompts[promptIndex % prompts.length] ?? prompts[0];

  useEffect(() => {
    if (current !== undefined) say(current.prompt);
  }, [current, say]);

  if (current === undefined) return null;

  const choose = (option: LookOption) => {
    setPicked(option);
    say(option.reply);
  };

  const nextQuestion = () => {
    setPicked(null);
    setPromptIndex((prev) => (prev + 1) % prompts.length);
  };

  return (
    <PickerPanel
      title={t(lookStrings.panelTitle)}
      onClose={onClose}
      onReplay={() => say(picked !== null ? picked.reply : current.prompt)}
      wide
    >
      <div className='wk-paint-look-shell' data-look-prompt={current.id}>
        <div className='wk-paint-look-preview'>
          <PictureThumbnail pictures={pictures} summary={summary} />
        </div>
        <div className='wk-paint-look-body'>
          <p className='wk-paint-look-question wk-reading-text'>{t(current.prompt)}</p>
          <div className='wk-paint-look-choices'>
            {current.options.map((option) => (
              <StudioButton
                key={option.id}
                className='wk-paint-look-choice'
                data-look-option={option.id}
                label={t(option.label)}
                picture={<EmojiPicture id={option.icon} />}
                pressed={picked?.id === option.id}
                onClick={() => choose(option)}
              />
            ))}
          </div>
          {picked !== null && (
            <output className='wk-paint-look-reply wk-reading-text' data-look-reply={picked.id}>
              {t(picked.reply)}
            </output>
          )}
          <div className='wk-paint-idea-actions'>
            <StudioButton
              className='wk-paint-idea-action'
              data-variant='primary'
              label={t(lookStrings.revisePicture)}
              picture={<EmojiPicture id='paintbrush' />}
              onClick={() => onOpenPaint(summary.id)}
            />
            <StudioButton
              className='wk-paint-idea-action'
              label={t(lookStrings.nextQuestion)}
              picture={<InterfaceIcon name='page-next' />}
              onClick={nextQuestion}
            />
          </div>
        </div>
      </div>
    </PickerPanel>
  );
}
