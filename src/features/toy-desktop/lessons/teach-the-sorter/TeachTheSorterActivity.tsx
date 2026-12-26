import { useEffect, useState } from 'react';
import { useCarry } from '../../../../activityShell/carry/useCarry.ts';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { emojiNames } from '../../../../core/strings/shared/index.ts';
import type { TeachTheSorterLevel } from './level.ts';
import {
  diagnose,
  evaluate,
  ITEMS,
  placementSignature,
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

function diagnosisSpeech(diagnosis: Diagnosis): readonly SpokenHandle[] {
  switch (diagnosis.kind) {
    case 'all-right':
      return [strings.allRight];
    case 'check-labels': {
      const lead = diagnosis.luckyMatch ? strings.checkLabelsLucky : strings.checkLabels;
      const single = diagnosis.mislabeledIds.length === 1 ? diagnosis.mislabeledIds[0] : undefined;
      return single !== undefined ? [lead, emojiNames[single]] : [lead];
    }
    case 'try-adding':
      return [strings.tryAddingLead, emojiNames[diagnosis.itemId]];
    case 'need-more-examples':
      return [strings.needMoreExamples];
  }
}

export interface ImproveAdviceInput {
  readonly allStarterPlaced: boolean;
  readonly hasBothBoxes: boolean;
  readonly canTest: boolean;
  readonly hasChangedSinceTest: boolean;
  readonly mislabeledIds: readonly SorterItemId[];
  readonly diagnosis: Diagnosis | null;
  readonly currentExamples: readonly TrainingExample[];
  readonly unplaced: readonly SorterItemId[];
  readonly tests: readonly SorterItemId[];
  readonly includeItemName: boolean;
}

/**
 * Advice worked out from the boxes as they are now, never from a stale test. Never asks the
 * child to press Let it try while that button is disabled.
 */
export function sorterImproveAdvice(input: ImproveAdviceInput): readonly SpokenHandle[] {
  if (input.mislabeledIds.length > 0) {
    if (!input.includeItemName) return [strings.fixLabels];
    const lead =
      !input.hasChangedSinceTest && input.diagnosis?.kind === 'check-labels' && input.diagnosis.luckyMatch
        ? strings.checkLabelsLucky
        : strings.checkLabels;
    const single = input.mislabeledIds.length === 1 ? input.mislabeledIds[0] : undefined;
    return single !== undefined ? [lead, emojiNames[single]] : [lead];
  }
  if (input.canTest) return [strings.testInstruction];
  if (!input.allStarterPlaced || !input.hasBothBoxes) return [strings.needBothBoxes];
  if (input.currentExamples.length > 0) {
    const fresh = diagnose(
      input.currentExamples,
      evaluate(input.currentExamples, input.tests),
      input.unplaced,
      input.tests,
    );
    if (fresh.kind === 'try-adding') return diagnosisSpeech(fresh);
  }
  return [strings.improveInstruction];
}

/**
 * Real nearest-match teaching game. The child places example pictures into Fruit and Not fruit,
 * lets the machine classify four unseen pictures by visual distance, reads an honest diagnosis
 * that separates label quality from lucky matches, and fixes labels or adds helpful examples.
 */
export default function TeachTheSorterActivity({ level, kit }: ActivityProps<TeachTheSorterLevel>) {
  const [placed, setPlaced] = useState<Partial<Record<SorterItemId, SortLabel>>>({});
  const [phase, setPhase] = useState<'teach' | 'results' | 'improve'>('teach');
  const [predictions, setPredictions] = useState<readonly Prediction[]>([]);
  const [diagnosis, setDiagnosis] = useState<Diagnosis | null>(null);
  const [lastTestedSignature, setLastTestedSignature] = useState<string | null>(null);
  const [extrasUnlocked, setExtrasUnlocked] = useState(false);

  const visibleIds: readonly SorterItemId[] = extrasUnlocked ? [...level.starter, ...level.extras] : level.starter;
  const unplaced = visibleIds.filter((id) => placed[id] === undefined);
  const fruitExamples = visibleIds.filter((id) => placed[id] === 'fruit');
  const notFruitExamples = visibleIds.filter((id) => placed[id] === 'not-fruit');
  const allStarterPlaced = level.starter.every((id) => placed[id] !== undefined);
  const hasBothBoxes = fruitExamples.length > 0 && notFruitExamples.length > 0;
  const currentSignature = placementSignature(placed);
  const hasChangedSinceTest = lastTestedSignature === null || currentSignature !== lastTestedSignature;
  const canTest = phase !== 'results' && allStarterPlaced && hasBothBoxes && hasChangedSinceTest;
  const currentExamples: TrainingExample[] = visibleIds.flatMap((id) => {
    const label = placed[id];
    return label === undefined ? [] : [{ id, label }];
  });
  const mislabeledIds: readonly SorterItemId[] =
    diagnosis !== null ? currentExamples.filter((ex) => ITEMS[ex.id].label !== ex.label).map((ex) => ex.id) : [];

  useEffect(() => {
    if (phase === 'teach' && allStarterPlaced && lastTestedSignature === null) {
      kit.setInstruction(hasBothBoxes ? strings.testInstruction : strings.needBothBoxes);
    } else if (phase === 'results' && diagnosis !== null && diagnosis.kind !== 'all-right') {
      kit.setInstruction(diagnosisSpeech(diagnosis));
    } else if (phase === 'improve') {
      const visible: readonly SorterItemId[] = extrasUnlocked ? [...level.starter, ...level.extras] : level.starter;
      const examples: TrainingExample[] = visible.flatMap((id) => {
        const label = placed[id];
        return label === undefined ? [] : [{ id, label }];
      });
      const left = visible.filter((id) => placed[id] === undefined);
      const bad = diagnosis !== null ? examples.filter((ex) => ITEMS[ex.id].label !== ex.label).map((ex) => ex.id) : [];
      const changed = lastTestedSignature === null || placementSignature(placed) !== lastTestedSignature;
      const ready =
        level.starter.every((id) => placed[id] !== undefined) &&
        examples.some((ex) => ex.label === 'fruit') &&
        examples.some((ex) => ex.label === 'not-fruit') &&
        changed;
      kit.setInstruction(
        sorterImproveAdvice({
          allStarterPlaced: level.starter.every((id) => placed[id] !== undefined),
          hasBothBoxes: examples.some((ex) => ex.label === 'fruit') && examples.some((ex) => ex.label === 'not-fruit'),
          canTest: ready,
          hasChangedSinceTest: changed,
          mislabeledIds: bad,
          diagnosis,
          currentExamples: examples,
          unplaced: left,
          tests: level.tests,
          includeItemName: false,
        }),
      );
    }
  }, [phase, allStarterPlaced, hasBothBoxes, lastTestedSignature, diagnosis, extrasUnlocked, placed, level, kit]);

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
    if (phase === 'improve' && !hasChangedSinceTest) {
      void kit.speak(strings.changeFirst);
      return;
    }
    const examples: TrainingExample[] = visibleIds.flatMap((id) => {
      const label = placed[id];
      return label === undefined ? [] : [{ id, label }];
    });
    const availableAfter = level.extras.filter((id) => placed[id] === undefined);
    const nextPredictions = evaluate(examples, level.tests);
    const nextDiagnosis = diagnose(examples, nextPredictions, availableAfter, level.tests);
    setPredictions(nextPredictions);
    setDiagnosis(nextDiagnosis);
    setLastTestedSignature(currentSignature);
    setPhase('results');
    setExtrasUnlocked(true);

    if (nextDiagnosis.kind === 'all-right') {
      kit.feedback.correct({ at: button, say: strings.allRight });
      kit.scope.setTimeout(() => kit.roundComplete(), FINISH_PAUSE_MS);
    }
  }

  function finishRound(): void {
    const nextLine: readonly SpokenHandle[] =
      phase === 'results' && diagnosis !== null && diagnosis.kind !== 'all-right'
        ? diagnosisSpeech(diagnosis)
        : sorterImproveAdvice({
            allStarterPlaced,
            hasBothBoxes,
            canTest,
            hasChangedSinceTest,
            mislabeledIds,
            diagnosis,
            currentExamples,
            unplaced,
            tests: level.tests,
            includeItemName: true,
          });
    kit.hint();
    kit.setInstruction(nextLine);
    kit.roundComplete();
  }

  const boxItems = (box: SortLabel) => (box === 'fruit' ? fruitExamples : notFruitExamples);
  const boxGuesses = (box: SortLabel) => predictions.filter((p) => p.guess === box);

  return (
    <div className='tts-stage'>
      <div className='tts-board'>
        {phase === 'results' && diagnosis !== null ? (
          <output
            className='tts-banner'
            data-kind={diagnosis.kind}
            data-suggested-item={diagnosis.kind === 'try-adding' ? diagnosis.itemId : undefined}
            data-testid='tts-diagnosis'
          >
            {diagnosis.kind === 'all-right' && <span>{t(strings.allRight)}</span>}
            {diagnosis.kind === 'need-more-examples' && <span>{t(strings.needMoreExamples)}</span>}
            {diagnosis.kind === 'try-adding' && (
              <div className='tts-banner-line'>
                <span>{t(strings.tryAddingLead)}</span>
                <span className='tts-suggested-chip'>
                  <Emoji id={diagnosis.itemId} decorative className='tts-match-art' />
                  <span>{t(emojiNames[diagnosis.itemId])}</span>
                </span>
              </div>
            )}
            {diagnosis.kind === 'check-labels' && (
              <div className='tts-banner-stack'>
                <span>{t(diagnosis.luckyMatch ? strings.checkLabelsLucky : strings.checkLabels)}</span>
                <div className='tts-mislabeled-list'>
                  {diagnosis.mislabeledIds.map((id) => (
                    <span key={id} className='tts-mislabeled-chip' data-mislabeled-chip={id}>
                      <span aria-hidden='true'>{MISS_MARK}</span>
                      <Emoji id={id} decorative className='tts-match-art' />
                      <span>{t(emojiNames[id])}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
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
                  : boxItems(box).map((id) => {
                      const isOff = mislabeledIds.includes(id);
                      return (
                        <button
                          key={id}
                          type='button'
                          className='tts-card'
                          data-placed={box}
                          data-item={id}
                          data-mislabeled={isOff ? 'true' : undefined}
                          aria-label={t(emojiNames[id])}
                          {...carry.item(id)}
                        >
                          <Emoji id={id} decorative className='tts-card-art' />
                          <span>{t(emojiNames[id])}</span>
                          {isOff && (
                            <span className='tts-card-flag'>
                              <span aria-hidden='true'>{MISS_MARK}</span>
                              {t(strings.checkMark)}
                            </span>
                          )}
                        </button>
                      );
                    })}
              </div>
            </div>
          ))}
        </div>

        <div className='tts-actions'>
          {phase === 'results' && diagnosis !== null && diagnosis.kind !== 'all-right' ? (
            <>
              <button
                type='button'
                className='tts-button'
                data-action={diagnosis.kind === 'check-labels' ? 'fix-labels' : 'add-more'}
                data-highlight='true'
                onClick={() => setPhase('improve')}
              >
                {t(diagnosis.kind === 'check-labels' ? strings.fixLabels : strings.addMore)}
              </button>
              <button
                type='button'
                className='tts-button'
                data-secondary='true'
                data-action='finish'
                onClick={finishRound}
              >
                {t(strings.doneButton)}
              </button>
            </>
          ) : (
            <>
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
              {phase === 'improve' && (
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
          )}
        </div>
      </div>
    </div>
  );
}
