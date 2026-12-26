import { useState } from 'react';
import { Button } from '../../../components/ui/Button.tsx';
import type { Band } from '../../../core/bands.ts';
import { t, type SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { ideaCardsFor, type IdeaCard } from '../ideas/ideaCards.ts';
import { SHAPE_GUIDES, type ShapeGuide } from '../ideas/shapeGuides.ts';
import { strings } from '../ideas/strings.ts';
import { EmojiPicture, StudioButton } from './controls.tsx';
import { PickerPanel } from './panels.tsx';

type Tab = 'ideas' | 'shapes';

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
  const [tab, setTab] = useState<Tab>('ideas');
  const cards = ideaCardsFor(band);
  const current = cards[ideaIndex % cards.length] ?? cards[0];

  const switchTab = (next: Tab): void => {
    setTab(next);
    if (next === 'shapes') say(strings.chooseGuide);
    else if (current !== undefined) say(current.text);
  };

  const nextIdea = (): void => {
    const next = (ideaIndex + 1) % cards.length;
    onIdeaIndexChange(next);
    const card = cards[next];
    if (card !== undefined) say(card.text);
  };

  return (
    <PickerPanel title={t(strings.panelTitle)} onClose={onClose} wide>
      <div className='wk-paint-idea-shell'>
        <div className='wk-paint-idea-tabs' role='tablist' aria-label={t(strings.panelTitle)}>
          <Button
            role='tab'
            aria-selected={tab === 'ideas'}
            variant={tab === 'ideas' ? 'primary' : 'secondary'}
            onClick={() => switchTab('ideas')}
          >
            {t(strings.ideasTab)}
          </Button>
          <Button
            role='tab'
            aria-selected={tab === 'shapes'}
            variant={tab === 'shapes' ? 'primary' : 'secondary'}
            onClick={() => switchTab('shapes')}
          >
            {t(strings.shapesTab)}
          </Button>
        </div>

        {tab === 'ideas' && current !== undefined ? (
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
              <Button variant='primary' onClick={() => onTryIdea(current)}>
                {t(strings.tryIt)}
              </Button>
              <Button variant='secondary' onClick={nextIdea}>
                {t(strings.anotherIdea)}
              </Button>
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
                picture={<EmojiPicture id={guide.icon} />}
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
