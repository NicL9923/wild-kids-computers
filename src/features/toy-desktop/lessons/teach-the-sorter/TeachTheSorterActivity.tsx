import { useEffect, useState } from 'react';
import { useCarry } from '../../../../activityShell/carry/useCarry.ts';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { emojiNames, feedback } from '../../../../core/strings/shared/index.ts';
import type { TeachTheSorterLevel } from './level.ts';
import {
  diagnose,
  evaluate,
  type Diagnosis,
  type Prediction,
  type SortLabel,
  type SorterItemId,
  type TrainingExample,
} from './model.ts';
import { strings } from './strings.ts';
import './teachTheSorter.css';

const FINISH_PAUSE_MS = 1800;
const CHECK_MARK = '✓';
const MISS_MARK = '!';

const DIAGNOSIS_TEXT: Readonly<Record<Diagnosis, SpokenHandle>> = {
  'all-right': strings.allRight,
  'check-labels': strings.checkLabels,
  'need-yellow-fruit': strings.needYellowFruit,
  'need-green-fruit': strings.needGreenFruit,
  'need-orange-fruit': strings.needOrangeFruit,
  'need-more-examples': strings.needMoreExamples,
};

/**
 * Real nearest-match teaching game. The child places example pictures into Fruit and Not fruit,
 * lets the machine classify four unseen pictures by visual distance, reads the honest diagnosis,
 * and adds missing examples to watch the guesses change.
 */
export default function TeachTheSorterActivity({ level, kit }: ActivityProps<TeachTheSorterLevel>) {
  const [placed, setPlaced] = useState<Partial<Record<SorterItemId, SortLabel>>>({});
  const [phase, setPhase] = useState<'teach' | 'results' | 'improve'>('teach');
  const [predictions, setPredictions] = useState<readonly Prediction[]>([]);
  const [diagnosis, setDiagnosis] = useState<Diagnosis | null>(null);
  const [testedCount, setTestedCount] = useState(0);
  const [extrasUnlocked, setExtrasUnlocked] = useState(false);

  const visibleIds: readonly SorterItemId[] = extrasUnlocked ? [...level.starter, ...level.extras] : level.starter;
  const unplaced = visibleIds.filter((id) => placed[id] === undefined);
  const fruitExamples = visibleIds.filter((id) => placed[id] === 'fruit');
  const notFruitExamples = visibleIds.filter((id) => placed[id] === 'not-fruit');
  const allStarterPlaced = level.starter.every((id) => placed[id] !== undefined);
  const hasBothBoxes = fruitExamples.length > 0 && notFruitExamples.length > 0;
  const canTest = phase !== 'results' && allStarterPlaced && hasBothBoxes;

  useEffect(() => {
    if (phase === 'teach' && allStarterPlaced && hasBothBoxes && testedCount === 0) {
      kit.setInstruction(strings.testInstruction);
    } else if (phase === 'results' && diagnosis !== null && diagnosis !== 'all-right') {
      kit.setInstruction(DIAGNOSIS_TEXT[diagnosis]);
    } else if (phase === 'improve') {
      kit.setInstruction(strings.improveInstruction);
    }
  }, [phase, allStarterPlaced, hasBothBoxes, testedCount, diagnosis, kit]);

  function placeItem(id: SorterItemId, box: SortLabel): void {
    setPlaced((prev) => ({ ...prev, [id]: box }));
    kit.play('pop');
  }

  const carry = useCarry<SorterItemId, SortLabel>(kit, {
    kind: 'targets',
    accepts: () => phase !== 'results',
    onDrop: (item, target) => placeItem(item, target),
  });

  function runTest(button: HTMLElement): void {
    if (!allStarterPlaced || !hasBothBoxes) {
      kit.feedback.wrong({ at: button, say: strings.needBothBoxes });
      return;
    }
    const examples: TrainingExample[] = visibleIds.flatMap((id) => {
      const label = placed[id];
      return label === undefined ? [] : [{ id, label }];
    });
    const nextPredictions = evaluate(examples, level.tests);
    const nextDiagnosis = diagnose(examples, nextPredictions);
    setPredictions(nextPredictions);
    setDiagnosis(nextDiagnosis);
    setPhase('results');
    setTestedCount((count) => count + 1);
    setExtrasUnlocked(true);

    if (nextDiagnosis === 'all-right') {
      kit.feedback.correct({ at: button, say: strings.allRight });
      kit.scope.setTimeout(() => kit.roundComplete(), FINISH_PAUSE_MS);
    }
  }

  function finishRound(): void {
    kit.feedback.correct({ say: feedback.allDone });
    kit.roundComplete();
  }

  const boxItems = (box: SortLabel) => (box === 'fruit' ? fruitExamples : notFruitExamples);
  const boxGuesses = (box: SortLabel) => predictions.filter((p) => p.guess === box);

  return (
    <div className='tts-stage'>
      <div className='tts-board'>
        {phase === 'results' && diagnosis !== null ? (
          <output className='tts-banner' data-kind={diagnosis} data-testid='tts-diagnosis'>
            <span>{t(DIAGNOSIS_TEXT[diagnosis])}</span>
          </output>
        ) : (
          <div
            className='tts-tray'
            aria-label={t(phase === 'improve' ? strings.extraLabel : strings.starterLabel)}
            data-testid='tts-tray'
          >
            {unplaced.map((id) => (
              <button
                key={id}
                type='button'
                className='tts-card'
                data-item={id}
                aria-label={t(emojiNames[id])}
                {...carry.item(id)}
              >
                <Emoji id={id} decorative className='tts-card-art' />
                <span>{t(emojiNames[id])}</span>
              </button>
            ))}
          </div>
        )}

        <div className='tts-boxes'>
          {(['fruit', 'not-fruit'] as const).map((box) => (
            <div
              key={box}
              className='tts-box'
              data-box={box}
              aria-label={t(box === 'fruit' ? strings.fruitBox : strings.notFruitBox)}
              {...(phase === 'results' ? {} : carry.target(box))}
            >
              <div className='tts-box-header'>
                <span>{t(box === 'fruit' ? strings.fruitBox : strings.notFruitBox)}</span>
              </div>
              <div className='tts-box-items'>
                {phase === 'results'
                  ? boxGuesses(box).map((prediction) => (
                      <div
                        key={prediction.id}
                        className='tts-result-card'
                        data-result-item={prediction.id}
                        data-guess={prediction.guess}
                        data-correct={prediction.correct}
                      >
                        <Emoji id={prediction.id} decorative className='tts-card-art' />
                        <span>{t(emojiNames[prediction.id])}</span>
                        <span className='tts-status-mark'>
                          <span aria-hidden='true'>{prediction.correct ? CHECK_MARK : MISS_MARK}</span>
                          {t(prediction.correct ? strings.rightMark : strings.missMark)}
                        </span>
                        <span className='tts-match'>
                          {t(strings.closestTo)}
                          <Emoji id={prediction.nearestId} decorative className='tts-match-art' />
                          {t(emojiNames[prediction.nearestId])}
                        </span>
                      </div>
                    ))
                  : boxItems(box).map((id) => (
                      <button
                        key={id}
                        type='button'
                        className='tts-card'
                        data-placed={box}
                        data-item={id}
                        aria-label={t(emojiNames[id])}
                        {...carry.item(id)}
                      >
                        <Emoji id={id} decorative className='tts-card-art' />
                        <span>{t(emojiNames[id])}</span>
                      </button>
                    ))}
              </div>
            </div>
          ))}
        </div>

        <div className='tts-actions'>
          {phase === 'results' && diagnosis !== 'all-right' ? (
            <>
              <button
                type='button'
                className='tts-button'
                data-action='add-more'
                data-highlight='true'
                onClick={() => setPhase('improve')}
              >
                {t(strings.addMore)}
              </button>
              {testedCount >= 2 && (
                <button
                  type='button'
                  className='tts-button'
                  data-secondary='true'
                  data-action='finish'
                  onClick={finishRound}
                >
                  {t(strings.doneButton)}
                </button>
              )}
            </>
          ) : (
            <button
              type='button'
              className='tts-button'
              data-action='let-it-try'
              data-highlight={canTest}
              disabled={!canTest}
              onClick={(event) => runTest(event.currentTarget)}
            >
              {t(strings.letItTry)}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
