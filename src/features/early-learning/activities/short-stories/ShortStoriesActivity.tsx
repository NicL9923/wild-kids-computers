import { useEffect, useState } from 'react';
import type { ActivityKit, ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t } from '../../../../core/strings/defineStrings.ts';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import { slotId, useSlotRound } from '../../reading/useSlotRound.ts';
import { ANSWER, type AnswerKey, type ShortStoriesLevel } from './level.ts';
import { storyById, type DecodableStory, type StoryOrderCard } from './stories.ts';
import { storyHandle, strings } from './strings.ts';
import '../../choice/choice.css';
import '../../reading/reading.css';
import './shortStories.css';

type Phase = 'read' | 'order' | 'question';

const SLOT_LABELS = [strings.firstSlot, strings.nextSlot, strings.lastSlot] as const;
const EXPECTED_ORDER: readonly StoryOrderCard['id'][] = ['first', 'next', 'last'];

function OrderPhase({
  story,
  cardOrder,
  kit,
  onDone,
}: {
  story: DecodableStory;
  cardOrder: readonly [StoryOrderCard['id'], StoryOrderCard['id'], StoryOrderCard['id']];
  kit: ActivityKit;
  onDone: () => void;
}) {
  const cards = story.orderCards;
  if (cards === undefined) throw new Error(`Story ${story.id} has no order cards.`);
  const cardById = new Map(cards.map((card) => [card.id, card]));

  useEffect(() => {
    kit.setInstruction([strings.orderInstruction], { shown: [strings.orderInstruction] });
  }, [kit]);

  // Wrap roundComplete so finishing the order step advances to the why-question phase cleanly.
  const orderKit = {
    ...kit,
    roundComplete: () => onDone(),
  };

  const { carry, filled, hint, attachTileRow } = useSlotRound(orderKit, {
    tiles: cardOrder.map((id) => ({ id, value: id })),
    answers: EXPECTED_ORDER,
    onPlaced: (id) => [storyHandle(`${story.id}-ord-${id}`)],
    onDone: [strings.orderDone],
    onMiss: () => [strings.orderWrong],
    targetName: (index) => SLOT_LABELS[index] ?? strings.firstSlot,
  });

  const placed = new Set(filled);

  return (
    <div className='ss-order'>
      <ol className='ss-order-slots' aria-label={t(strings.orderSlots)}>
        {EXPECTED_ORDER.map((expectedId, index) => {
          const placedId = filled[index] ?? null;
          const placedCard = placedId === null ? undefined : cardById.get(placedId);
          const slotLabel = SLOT_LABELS[index] ?? strings.firstSlot;
          return (
            <li
              key={expectedId}
              className='ss-order-slot'
              data-place={index}
              data-filled={placedCard !== undefined}
              data-hint={hint?.slot === index}
              {...carry.target(slotId(index))}
            >
              <span className='ss-slot-heading'>{t(slotLabel)}</span>
              {placedCard !== undefined && (
                <span className='ss-placed-card'>
                  <Emoji id={placedCard.picture} decorative />
                  <span className='ss-card-text'>{t(storyHandle(`${story.id}-ord-${placedCard.id}`))}</span>
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <fieldset ref={attachTileRow} className='ss-order-cards' aria-label={t(strings.orderCards)}>
        {cardOrder.map((id) => {
          const card = cardById.get(id);
          if (card === undefined) return null;
          const handle = storyHandle(`${story.id}-ord-${card.id}`);
          return placed.has(card.id) ? (
            <span key={card.id} className='ss-card-home' data-home={card.id} />
          ) : (
            <button
              key={card.id}
              type='button'
              className='ss-order-card'
              data-tile={card.id}
              data-hint={hint?.tile === card.id}
              onPointerEnter={() => void kit.speakLabel(handle)}
              onFocus={() => void kit.speakLabel(handle)}
              {...carry.item(card.id)}
            >
              <Emoji id={card.picture} decorative />
              <span className='ss-card-text'>{t(handle)}</span>
            </button>
          );
        })}
      </fieldset>
    </div>
  );
}

function QuestionPhase({
  story,
  answerOrder,
  kit,
}: {
  story: DecodableStory;
  answerOrder: readonly [AnswerKey, AnswerKey, AnswerKey];
  kit: ActivityKit;
}) {
  const question = storyHandle(`${story.id}-q`);
  const why = storyHandle(`${story.id}-why`);
  const answers: Readonly<Record<AnswerKey, ReturnType<typeof storyHandle>>> = {
    a: storyHandle(`${story.id}-a`),
    x: storyHandle(`${story.id}-x`),
    y: storyHandle(`${story.id}-y`),
  };

  useEffect(() => {
    kit.setInstruction([strings.questionInstruction, question], { shown: [strings.questionInstruction] });
  }, [kit, question]);

  const round = useChoiceRound<AnswerKey>(kit, {
    choices: answerOrder.length,
    answer: ANSWER,
    onRight: [why],
    explain: [[why]],
    childMovesOn: true,
  });

  return (
    <div className='ss-question-wrap'>
      <p className='ss-question' data-story-question>
        {t(question)}
      </p>
      <ChoiceRow
        kind='sentence'
        label={t(strings.answers)}
        items={answerOrder.map((key) => ({ key, content: t(answers[key]), say: [answers[key]] }))}
        round={round}
        kit={kit}
      />
      <div className='ss-after'>
        {(round.answered || round.hinted) && (
          <p className='ss-why' data-lit={round.explaining === 0}>
            {t(why)}
          </p>
        )}
        {round.answered && (
          <button
            type='button'
            className='ss-button'
            data-action='next'
            onClick={() => kit.roundComplete({ choices: answerOrder.length })}
          >
            {t(strings.next)}
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Decodable 4- to 6-page story book: one sentence and one picture per page, optional read-aloud
 * button, followed by story-event ordering (levels 5-6) and a comprehension question.
 */
export default function ShortStoriesActivity({ level, kit }: ActivityProps<ShortStoriesLevel>) {
  const story = storyById(level.storyId);
  const [phase, setPhase] = useState<Phase>('read');
  const [pageIndex, setPageIndex] = useState(0);

  const page = story.pages[pageIndex];
  const isLastPage = pageIndex >= story.pages.length - 1;
  const hasOrder = level.cardOrder !== undefined && story.orderCards !== undefined;

  return (
    <div className='rd-stage ss-stage' data-story={story.id} data-phase={phase} data-page={pageIndex + 1}>
      {phase === 'read' && page !== undefined && (
        <div className='ss-book'>
          <div className='ss-book-header'>
            <h2 className='ss-title'>{t(storyHandle(`${story.id}-title`))}</h2>
            <span className='ss-page-dots' aria-hidden='true'>
              {story.pages.map((_, idx) => (
                <span key={idx} className='ss-page-dot' data-current={idx === pageIndex} data-seen={idx <= pageIndex} />
              ))}
            </span>
          </div>
          <div className='ss-page-card'>
            <span className='ss-page-art'>
              <Emoji id={page.picture} decorative />
            </span>
            <p className='ss-page-text' data-page-sentence>
              {t(storyHandle(`${story.id}-p${String(pageIndex + 1)}`))}
            </p>
          </div>
          <div className='ss-nav'>
            <button
              type='button'
              className='ss-button'
              data-action='prev-page'
              disabled={pageIndex === 0}
              onClick={() => setPageIndex((i) => Math.max(0, i - 1))}
            >
              {t(strings.backPage)}
            </button>
            <button
              type='button'
              className='ss-button ss-hear-button'
              data-control='hear-page'
              onClick={() => void kit.speak(storyHandle(`${story.id}-p${String(pageIndex + 1)}`))}
            >
              <Emoji id='speaker' decorative />
              <span>{t(strings.readPage)}</span>
            </button>
            {isLastPage ? (
              <button
                type='button'
                className='ss-button ss-primary-button'
                data-action={hasOrder ? 'to-order' : 'to-question'}
                onClick={() => setPhase(hasOrder ? 'order' : 'question')}
              >
                {t(hasOrder ? strings.toOrder : strings.toQuestion)}
              </button>
            ) : (
              <button
                type='button'
                className='ss-button ss-primary-button'
                data-action='next-page'
                onClick={() => setPageIndex((i) => Math.min(story.pages.length - 1, i + 1))}
              >
                {t(strings.nextPage)}
              </button>
            )}
          </div>
        </div>
      )}

      {phase === 'order' && level.cardOrder !== undefined && (
        <OrderPhase story={story} cardOrder={level.cardOrder} kit={kit} onDone={() => setPhase('question')} />
      )}

      {phase === 'question' && <QuestionPhase story={story} answerOrder={level.answerOrder} kit={kit} />}
    </div>
  );
}
