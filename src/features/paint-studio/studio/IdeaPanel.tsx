import { useState } from 'react';
import { InterfaceIcon } from '../../../components/ui/InterfaceIcon.tsx';
import type { Band } from '../../../core/bands.ts';
import { t, type SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { ideaCardsFor, type IdeaCard } from '../ideas/ideaCards.ts';
import { SHAPE_GUIDES, type ShapeGuide } from '../ideas/shapeGuides.ts';
import { strings } from '../ideas/strings.ts';
import { EmojiPicture, Glyph, StudioButton } from './controls.tsx';
import { PickerPanel } from './panels.tsx';
import { ShapeGuideThumb } from './ShapeGuideLayer.tsx';

type Mode = 'ideas' | 'shapes';

export function IdeaPanel({
  band,
  ideaIndex,
  onIdeaIndexChange,
  onTryIdea,
  activeGuideId,
  onPickGuide,
  onClose,
  say,
}: {
  band: Band;
  ideaIndex: number;
  onIdeaIndexChange: (next: number) => void;
  onTryIdea: (card: IdeaCard) => void;
  activeGuideId: ShapeGuide['id'] | null;
  onPickGuide: (guide: ShapeGuide) => void;
  onClose: () => void;
  say: (handle: SpokenHandle) => void;
}) {
  const [mode, setMode] = useState<Mode>('ideas');
  const cards = ideaCardsFor(band);
  const current = cards[ideaIndex % cards.length] ?? cards[0];

  const switchMode = (next: Mode): void => {
    setMode(next);
    if (next === 'shapes') say(strings.chooseGuide);
    else if (current !== undefined) say(current.text);
  };

  const nextIdea = (): void => {
    const next = (ideaIndex + 1) % cards.length;
    onIdeaIndexChange(next);
    const card = cards[next];
    if (card !== undefined) say(card.text);
  };

  const activeLine = mode === 'shapes' ? strings.chooseGuide : (current?.text ?? strings.panelTitle);

  return (
    <PickerPanel title={t(strings.panelTitle)} onClose={onClose} onReplay={() => say(activeLine)} wide>
      <div className='wk-paint-idea-shell'>
        <fieldset className='wk-paint-idea-tabs' aria-label={t(strings.panelTitle)}>
          <StudioButton
            className='wk-paint-idea-toggle'
            label={t(strings.ideasTab)}
            picture={<EmojiPicture id='light-bulb' />}
            pressed={mode === 'ideas'}
            onClick={() => switchMode('ideas')}
          />
          <StudioButton
            className='wk-paint-idea-toggle'
            label={t(strings.shapesTab)}
            picture={<Glyph name='shapes' />}
            pressed={mode === 'shapes'}
            onClick={() => switchMode('shapes')}
          />
        </fieldset>

        {mode === 'ideas' && current !== undefined ? (
          <div className='wk-paint-idea-card' data-idea={current.id}>
            <button
              type='button'
              className='wk-paint-idea-picture'
              aria-label={t(current.text)}
              onClick={() => say(current.text)}
            >
              <EmojiPicture id={current.icon} />
            </button>
            <p className='wk-paint-idea-text wk-reading-text'>{t(current.text)}</p>
            <div className='wk-paint-idea-actions'>
              <StudioButton
                className='wk-paint-idea-action'
                data-variant='primary'
                label={t(strings.tryIt)}
                picture={<EmojiPicture id='paintbrush' />}
                onClick={() => onTryIdea(current)}
              />
              <StudioButton
                className='wk-paint-idea-action'
                label={t(strings.anotherIdea)}
                picture={<InterfaceIcon name='page-next' />}
                onClick={nextIdea}
              />
            </div>
          </div>
        ) : (
          <div className='wk-paint-grid' data-kind='shape-guides'>
            {SHAPE_GUIDES.map((guide) => (
              <StudioButton
                key={guide.id}
                className='wk-paint-choice'
                data-guide={guide.id}
                label={t(guide.title)}
                picture={
                  guide.icon === undefined ? <ShapeGuideThumb guide={guide} /> : <EmojiPicture id={guide.icon} />
                }
                pressed={guide.id === activeGuideId}
                onClick={() => onPickGuide(guide)}
              />
            ))}
          </div>
        )}
      </div>
    </PickerPanel>
  );
}
