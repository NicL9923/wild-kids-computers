import { useEffect, useState } from 'react';
import type { ActivityKit, ActivityProps } from '../../../../activityShell/kit.ts';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import { ANSWER, type AnswerKey, type ReadLevel } from './level.ts';
import type { PassageId } from './passages.ts';
import './readAndFindOut.css';
import { strings } from './strings.ts';

type LongPassageId =
  | 'file'
  | 'password'
  | 'mouse'
  | 'pixels'
  | 'touchscreen'
  | 'keyboard'
  | 'packets'
  | 'binary'
  | 'compression'
  | 'gps'
  | 'tides'
  | 'honeycomb';

function isLongPassage(id: PassageId): id is LongPassageId {
  return (
    id === 'file' ||
    id === 'password' ||
    id === 'mouse' ||
    id === 'pixels' ||
    id === 'touchscreen' ||
    id === 'keyboard' ||
    id === 'packets' ||
    id === 'binary' ||
    id === 'compression' ||
    id === 'gps' ||
    id === 'tides' ||
    id === 'honeycomb'
  );
}

interface QuestionContent {
  readonly question: SpokenHandle;
  readonly why: SpokenHandle;
  readonly answers: Readonly<Record<AnswerKey, SpokenHandle>>;
  readonly order: readonly AnswerKey[];
}

function storyOf(id: PassageId): readonly SpokenHandle[] {
  const first: readonly SpokenHandle[] = [strings[`${id}-1`], strings[`${id}-2`], strings[`${id}-3`]];
  return isLongPassage(id) ? [...first, strings[`${id}-4`], strings[`${id}-5`], strings[`${id}-6`]] : first;
}

function questionsOf(level: ReadLevel): readonly QuestionContent[] {
  const id = level.passage;
  const first: QuestionContent = {
    question: strings[`${id}-q`],
    why: strings[`${id}-why`],
    answers: { a: strings[`${id}-a`], x: strings[`${id}-x`], y: strings[`${id}-y`] },
    order: level.order,
  };
  if (!isLongPassage(id) || level.order2 === undefined) return [first];
  return [
    first,
    {
      question: strings[`${id}-q2`],
      why: strings[`${id}-why2`],
      answers: { a: strings[`${id}-a2`], x: strings[`${id}-x2`], y: strings[`${id}-y2`] },
      order: level.order2,
    },
  ];
}

function QuestionSection({
  content,
  part,
  total,
  kit,
  onRead,
  onNext,
}: {
  content: QuestionContent;
  part: number;
  total: number;
  kit: Pick<
    ActivityKit<unknown>,
    'lookBand' | 'setInstruction' | 'feedback' | 'hint' | 'speakSequence' | 'speakLabel' | 'scope' | 'roundComplete'
  >;
  onRead: () => void;
  onNext: () => void;
}) {
  const round = useChoiceRound<AnswerKey>(kit, {
    choices: content.order.length,
    answer: ANSWER,
    onRight: [content.why],
    explain: [[content.why]],
    childMovesOn: true,
  });

  useEffect(() => {
    kit.setInstruction([strings.instruction, content.question], { shown: [strings.instruction] });
  }, [kit, content.question]);

  return (
    <>
      <div className='rf-mid'>
        <button type='button' className='rf-button' data-action='read' onClick={onRead}>
          {t(strings.readAloud)}
        </button>
        <p className='rf-question' data-question={`${part + 1}/${total}`}>
          {t(content.question)}
        </p>
      </div>
      <ChoiceRow
        kind='sentence'
        label={t(strings.answers)}
        items={content.order.map((key) => ({ key, content: t(content.answers[key]), say: [content.answers[key]] }))}
        round={round}
        kit={kit}
      />
      <div className='rf-after'>
        {(round.answered || round.hinted) && (
          <p className='rf-why' data-lit={round.explaining === 0}>
            {t(content.why)}
          </p>
        )}
        {round.answered && (
          <button type='button' className='rf-button' data-action='next' onClick={onNext}>
            {t(strings.next)}
          </button>
        )}
      </div>
    </>
  );
}

/**
 * A short true story and one or two questions about it, each with three answers. The child reads
 * by themselves, and a button reads the story aloud. The question sits between the story and the
 * answers. Once the answer is found, or the tries run out, the reason shows and is said. The
 * child moves on when ready, so there is time to read it.
 */
export default function ReadAndFindOutActivity({ level, kit }: ActivityProps<ReadLevel>) {
  const story = storyOf(level.passage);
  const questions = questionsOf(level);
  const [part, setPart] = useState(0);
  const [reading, setReading] = useState<number | null>(null);
  const current = questions[part];
  if (current === undefined) throw new Error(`Read and find out has no question ${String(part)}.`);

  function handleNext(): void {
    if (part + 1 < questions.length) {
      setPart(part + 1);
      return;
    }
    kit.roundComplete({ choices: current?.order.length ?? level.order.length });
  }

  return (
    <div className='rf-stage' data-long={questions.length > 1}>
      <div className='rf-story'>
        <section aria-label={t(strings.story)}>
          {story.map((sentence, index) => (
            <p key={sentence.id} data-lit={reading === index}>
              {t(sentence)}
            </p>
          ))}
        </section>
      </div>
      <QuestionSection
        key={part}
        content={current}
        part={part}
        total={questions.length}
        kit={kit}
        onRead={() => void kit.speakSequence(story, setReading)}
        onNext={handleNext}
      />
    </div>
  );
}
