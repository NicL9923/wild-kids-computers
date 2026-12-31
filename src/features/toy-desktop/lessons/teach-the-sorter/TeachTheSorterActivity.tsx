import { useEffect, useRef, useState } from 'react';
import { useCarry } from '../../../../activityShell/carry/useCarry.ts';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { emojiNames, feedback } from '../../../../core/strings/shared/index.ts';
import type { MissingChoiceId, TeachTheSorterLevel } from './level.ts';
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

const TRIES_BEFORE_HINT = 2;

const MISSING_CHOICE_LABELS: Readonly<Record<MissingChoiceId, SpokenHandle>> = {
  'yellow-fruits': strings.missingYellowFruits,
  'green-fruits': strings.missingGreenFruits,
  'orange-fruits': strings.missingOrangeFruits,
  'red-fruits': strings.missingRedFruits,
  'red-non-fruits': strings.missingRedNonFruits,
  'green-non-fruits': strings.missingGreenNonFruits,
  'orange-non-fruits': strings.missingOrangeNonFruits,
  'blue-non-fruits': strings.missingBlueNonFruits,
  'non-fruits': strings.missingNonFruits,
};

type CompareLevel = Extract<TeachTheSorterLevel, { readonly mode: 'compare' }>;
type TeachLevel = Extract<TeachTheSorterLevel, { readonly mode: 'teach' }>;

function CompareSortersActivity({ level, kit }: ActivityProps<CompareLevel>) {
  const [guessed, setGuessed] = useState<'A' | 'B' | null>(null);
  const [lit, setLit] = useState<MissingChoiceId | null>(null);
  const [done, setDone] = useState(false);
  const tries = useRef(0);

  const examplesA: TrainingExample[] = level.sorterA.map((id) => ({ id, label: ITEMS[id].label }));
  const examplesB: TrainingExample[] = level.sorterB.map((id) => ({ id, label: ITEMS[id].label }));
  const predsA = evaluate(examplesA, level.tests);
  const predsB = evaluate(examplesB, level.tests);

  useEffect(() => {
    if (guessed === null) {
      kit.setInstruction(strings.compareGuessInstruction);
      return;
    }
    kit.setInstruction(level.incompleteSorter === 'A' ? strings.compareMissingA : strings.compareMissingB);
  }, [guessed, level.incompleteSorter, kit]);

  function pickGuess(which: 'A' | 'B'): void {
    if (guessed !== null) return;
    kit.play('pop');
    setGuessed(which);
  }

  function pickMissing(choice: MissingChoiceId, button: HTMLElement): void {
    if (done || guessed === null) return;
    if (choice !== level.answer) {
      tries.current += 1;
      kit.feedback.wrong({ at: button, say: strings.compareTryAgain });
      if (tries.current >= TRIES_BEFORE_HINT) {
        setLit(level.answer);
        kit.hint(feedback.hereItIs);
      }
      return;
    }
    setDone(true);
    setLit(null);
    kit.feedback.correct({ at: button, say: strings.compareExplained });
    kit.scope.setTimeout(() => kit.roundComplete(), FINISH_PAUSE_MS);
  }

  return (
    <div
      className='tts-stage'
      data-mode='compare'
      data-compare-phase={guessed === null ? 'guess' : 'ask'}
      data-resting={done}
    >
      <div className='tts-board'>
        <div className='tts-compare-grid'>
          {(
            [
              ['A', strings.sorterA, level.sorterA, predsA],
              ['B', strings.sorterB, level.sorterB, predsB],
            ] as const
          ).map(([id, title, items, preds]) => (
            <section key={id} className='tts-compare-col' data-sorter={id} aria-label={t(title)}>
              <div className='tts-box-header'>
                <span>{t(title)}</span>
              </div>
              <div className='tts-compare-examples'>
                {(['fruit', 'not-fruit'] as const).map((box) => (
                  <div key={box} className='tts-compare-group' data-group={box}>
                    <span className='tts-compare-group-label'>
                      {t(box === 'fruit' ? strings.fruitBox : strings.notFruitBox)}
                    </span>
                    <div className='tts-compare-chips'>
                      {items
                        .filter((item) => ITEMS[item].label === box)
                        .map((item) => (
                          <span key={item} className='tts-example-chip'>
                            <Emoji id={item} decorative className='tts-match-art' />
                            <span>{t(emojiNames[item])}</span>
                          </span>
                        ))}
                    </div>
                  </div>
                ))}
              </div>
              {guessed !== null && (
                <div className='tts-compare-results' data-sorter-results={id}>
                  {preds.map((prediction) => (
                    <div
                      key={prediction.id}
                      className='tts-result-card tts-compare-result-card'
                      data-compare-result={`${id}:${prediction.id}`}
                      data-correct={prediction.correct}
                    >
                      <Emoji id={prediction.id} decorative className='tts-match-art' />
                      <span>{t(emojiNames[prediction.id])}</span>
                      <span className='tts-status-mark'>
                        <span aria-hidden='true'>{prediction.correct ? CHECK_MARK : MISS_MARK}</span>
                        {t(prediction.correct ? strings.rightMark : strings.missMark)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>

        {guessed === null ? (
          <>
            <div className='tts-tray tts-compare-tests' aria-label={t(strings.testPicturesLabel)}>
              <span className='tts-compare-tests-label'>{t(strings.testPicturesLabel)}</span>
              {level.tests.map((id) => (
                <span key={id} className='tts-example-chip' data-test-preview={id}>
                  <Emoji id={id} decorative className='tts-match-art' />
                  <span>{t(emojiNames[id])}</span>
                </span>
              ))}
            </div>
            <div className='tts-actions'>
              <span className='tts-guess-lead'>{t(strings.guessLead)}</span>
              <button type='button' className='tts-button' data-guess-sorter='A' onClick={() => pickGuess('A')}>
                {t(strings.sorterA)}
              </button>
              <button type='button' className='tts-button' data-guess-sorter='B' onClick={() => pickGuess('B')}>
                {t(strings.sorterB)}
              </button>
            </div>
          </>
        ) : (
          <div className='tts-actions tts-compare-choices'>
            {level.choices.map((choice) => (
              <button
                key={choice}
                type='button'
                className='tts-button'
                data-secondary='true'
                data-missing-choice={choice}
                data-highlight={lit === choice}
                onClick={(event) => pickMissing(choice, event.currentTarget)}
              >
                {t(MISSING_CHOICE_LABELS[choice])}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Real nearest-match teaching game. The child places example pictures into Fruit and Not fruit,
 * lets the machine classify four unseen pictures by visual distance, reads an honest diagnosis
 * that separates label quality from lucky matches, and fixes labels or adds helpful examples.
 * At ages 9 to 12 higher levels, compares two training sets side by side to spot what was left out.
 */
export default function TeachTheSorterActivity(props: ActivityProps<TeachTheSorterLevel>) {
  if (props.level.mode === 'compare') {
    return <CompareSortersActivity level={props.level} band={props.band} kit={props.kit} />;
  }
  return <TeachSorterSession level={props.level} band={props.band} kit={props.kit} />;
}

function TeachSorterSession({ level, kit }: ActivityProps<TeachLevel>) {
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
