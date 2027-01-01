import { useEffect, useState } from 'react';
import type { ActivityKit, ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t, type SpokenHandle, type StringHandle } from '../../../../core/strings/defineStrings.ts';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import { useSpeakHighlight } from '../../useSpeakHighlight.ts';
import { ANSWER, type AnswerKey, type ReadLevel } from './level.ts';
import { PASSAGE_PICTURES, type PassageId } from './passages.ts';
import './readAndFindOut.css';
import { strings } from './strings.ts';

const BY_KEY: Readonly<Record<string, StringHandle>> = strings;

function spoken(key: string): SpokenHandle {
  const handle = BY_KEY[key];
  if (handle === undefined || handle.kind !== 'spoken') {
    throw new RangeError(`Missing spoken read-and-find-out string "${key}".`);
  }
  return handle;
}

interface QuestionContent {
  readonly question: SpokenHandle;
  readonly why: SpokenHandle;
  readonly answers: Readonly<Record<AnswerKey, SpokenHandle>>;
  readonly order: readonly AnswerKey[];
}

function storyPartsOf(level: ReadLevel): {
  readonly single: readonly SpokenHandle[];
  readonly viewA?: readonly SpokenHandle[];
  readonly viewB?: readonly SpokenHandle[];
} {
  const id = level.passage;
  if (level.kind === 'debate') {
    const viewA = [spoken(`${id}-va1`), spoken(`${id}-va2`)];
    const viewB = [spoken(`${id}-vb1`), spoken(`${id}-vb2`)];
    return {
      single: [strings.viewA, ...viewA, strings.viewB, ...viewB],
      viewA,
      viewB,
    };
  }
  if (level.kind === 'extended') {
    return { single: [spoken(`${id}-1`), spoken(`${id}-2`), spoken(`${id}-3`)] };
  }
  const first = [spoken(`${id}-1`), spoken(`${id}-2`), spoken(`${id}-3`)];
  if (level.kind === 'long') {
    return { single: [...first, spoken(`${id}-4`), spoken(`${id}-5`), spoken(`${id}-6`)] };
  }
  return { single: first };
}

function questionFor(id: PassageId, suffix: '' | '2' | '3', order: readonly AnswerKey[]): QuestionContent {
  return {
    question: spoken(`${id}-q${suffix}`),
    why: spoken(`${id}-why${suffix}`),
    answers: {
      a: spoken(`${id}-a${suffix}`),
      x: spoken(`${id}-x${suffix}`),
      y: spoken(`${id}-y${suffix}`),
    },
    order,
  };
}

function questionsOf(level: ReadLevel): readonly QuestionContent[] {
  const list: QuestionContent[] = [questionFor(level.passage, '', level.order)];
  if (level.order2 !== undefined) list.push(questionFor(level.passage, '2', level.order2));
  if (level.order3 !== undefined) list.push(questionFor(level.passage, '3', level.order3));
  return list;
}

function QuestionSection({
  content,
  part,
  total,
  readLabel,
  kit,
  onRead,
  onNext,
}: {
  content: QuestionContent;
  part: number;
  total: number;
  readLabel: SpokenHandle;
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
          {t(readLabel)}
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
 * Read and find out:
 * - Levels 1-3: illustrated short science & fact stories (ages 6 to 8 and 9 to 12).
 * - Levels 4-6: inference and 6-sentence passages with 1 or 2 questions.
 * - Level 7 (past): 150-210 word multi-genre texts with 3 varied questions.
 * - Level 8 (past): two disagreeing views (View A vs View B) with 2 comparison questions.
 */
export default function ReadAndFindOutActivity({ level, kit }: ActivityProps<ReadLevel>) {
  const parts = storyPartsOf(level);
  const questions = questionsOf(level);
  const picture = PASSAGE_PICTURES[level.passage];
  const [part, setPart] = useState(0);
  const reader = useSpeakHighlight(kit);
  const reading = reader.active;
  const current = questions[part];
  if (current === undefined) throw new Error(`Read and find out has no question ${String(part)}.`);

  function handleNext(): void {
    reader.clear();
    if (part + 1 < questions.length) {
      setPart(part + 1);
      return;
    }
    kit.roundComplete({ choices: current?.order.length ?? level.order.length });
  }

  return (
    <div
      className='rf-stage'
      data-kind={level.kind}
      data-long={level.kind === 'long' || level.kind === 'extended'}
      data-passage={level.passage}
    >
      {level.kind === 'debate' && parts.viewA !== undefined && parts.viewB !== undefined ? (
        <div className='rf-debate'>
          <section className='rf-story rf-debate-card' aria-label={t(strings.viewA)}>
            <h2 className='rf-debate-heading'>{t(strings.viewA)}</h2>
            {parts.viewA.map((sentence, index) => (
              <p key={sentence.id} data-lit={reading === index + 1}>
                {t(sentence)}
              </p>
            ))}
          </section>
          <section className='rf-story rf-debate-card' aria-label={t(strings.viewB)}>
            <h2 className='rf-debate-heading'>{t(strings.viewB)}</h2>
            {parts.viewB.map((sentence, index) => (
              <p key={sentence.id} data-lit={reading === index + 4}>
                {t(sentence)}
              </p>
            ))}
          </section>
        </div>
      ) : (
        <div className='rf-story' data-has-picture={picture !== undefined}>
          {picture !== undefined && (
            <span className='rf-picture' aria-hidden='true'>
              <Emoji id={picture} decorative />
            </span>
          )}
          <section aria-label={t(strings.story)}>
            {parts.single.map((sentence, index) => (
              <p key={sentence.id} data-lit={reading === index}>
                {t(sentence)}
              </p>
            ))}
          </section>
        </div>
      )}
      <QuestionSection
        key={part}
        content={current}
        part={part}
        total={questions.length}
        readLabel={level.kind === 'debate' ? strings.readBothAloud : strings.readAloud}
        kit={kit}
        onRead={() => void reader.speak(parts.single, (index) => index)}
        onNext={handleNext}
      />
    </div>
  );
}
