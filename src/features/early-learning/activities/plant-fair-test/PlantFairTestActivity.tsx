import { useEffect, useState } from 'react';
import type { ActivityKit, ActivityProps } from '../../../../activityShell/kit.ts';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { feedback, numberHandle } from '../../../../core/strings/shared/index.ts';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { TRIES_BEFORE_HINT } from '../../choice/rules.ts';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import { afterSpeech } from '../../../toy-desktop/lessons/harness/afterSpeech.ts';
import { evaluateSetup, type PlantFairTestLevel } from './level.ts';
import { PlantPotArt } from './PlantPotArt.tsx';
import './plantFairTest.css';
import {
  evalScenarioById,
  RIGHT_CHOICE,
  runScenarioById,
  type ChoiceKey,
  type EvalScenarioId,
  type PlantSettings,
  type PredictionKey,
  type RunScenarioId,
  type VariableId,
} from './scenarios.ts';
import { strings } from './strings.ts';

const VAR_LABELS: Readonly<Record<VariableId, SpokenHandle>> = {
  light: strings['var-light'],
  water: strings['var-water'],
  warmth: strings['var-warmth'],
};

function settingLabel(variable: VariableId, value: boolean): SpokenHandle {
  switch (variable) {
    case 'light':
      return value ? strings['light-on'] : strings['light-off'];
    case 'water':
      return value ? strings['water-on'] : strings['water-off'];
    case 'warmth':
      return value ? strings['warmth-on'] : strings['warmth-off'];
  }
}

const PREDICTIONS: readonly { readonly key: PredictionKey; readonly handle: SpokenHandle }[] = [
  { key: 'a-taller', handle: strings['pred-a-taller'] },
  { key: 'b-taller', handle: strings['pred-b-taller'] },
  { key: 'same', handle: strings['pred-same'] },
];

type RunLevel = Extract<PlantFairTestLevel, { mode: 'run' }>;
type EvalLevel = Extract<PlantFairTestLevel, { mode: 'evaluate' }>;

/**
 * Plant fair test: ages 6 to 12 plan a fair test by changing one variable at a time, predict
 * what will happen (every prediction is accepted), observe two plants after two weeks, and pick
 * what the evidence shows. Higher tiers check whether a given setup is fair and read 3-pair trials.
 */
export default function PlantFairTestActivity({ level, kit }: ActivityProps<PlantFairTestLevel>) {
  if (level.mode === 'evaluate') {
    return <EvaluateView level={level} kit={kit} />;
  }
  return <RunView level={level} kit={kit} />;
}

function runOption(id: RunScenarioId, key: ChoiceKey): SpokenHandle {
  return strings[`${id}-${key}`];
}

function evalOption(id: EvalScenarioId, key: ChoiceKey): SpokenHandle {
  return strings[`${id}-${key}`];
}

export const PHASE_PAUSE_MS = 1200;

function RunView({ level, kit }: { level: RunLevel; kit: ActivityKit }) {
  const scenario = runScenarioById(level.scenarioId);
  const question = strings[`${level.scenarioId}-q`];
  const [phase, setPhase] = useState<'setup' | 'predict' | 'conclude'>('setup');
  const [advancing, setAdvancing] = useState(false);
  const [plantB, setPlantB] = useState<PlantSettings>(level.initialB);
  const [misses, setMisses] = useState(0);
  const [tip, setTip] = useState<SpokenHandle | null>(null);
  const [prediction, setPrediction] = useState<PredictionKey | null>(null);

  useEffect(() => {
    if (phase === 'setup') {
      kit.setInstruction([question, strings.instruction], { shown: [strings.instruction] });
    } else if (phase === 'predict') {
      kit.setInstruction([strings.predictInstruction]);
    }
  }, [kit, phase, question]);

  const hintVar: VariableId | null =
    misses >= TRIES_BEFORE_HINT
      ? (level.variables.find((v) =>
          v === scenario.testVar ? plantB[v] === level.plantA[v] : plantB[v] !== level.plantA[v],
        ) ?? null)
      : null;

  function toggleVar(variable: VariableId): void {
    if (phase !== 'setup' || advancing) return;
    const next = { ...plantB, [variable]: !plantB[variable] };
    setPlantB(next);
    setTip(null);
    kit.play('tap');
    void kit.speak(settingLabel(variable, next[variable]));
  }

  function checkSetup(element: HTMLElement): void {
    if (phase !== 'setup' || advancing) return;
    const verdict = evaluateSetup(level.plantA, plantB, level.variables, scenario.testVar);
    if (verdict === 'fair') {
      setAdvancing(true);
      kit.feedback.correct({ at: element });
      kit.setInstruction([strings.fairSetupOk], { speak: false });
      afterSpeech(kit, strings.fairSetupOk, PHASE_PAUSE_MS, () => {
        setAdvancing(false);
        setPhase('predict');
      });
      return;
    }
    const nextMisses = misses + 1;
    setMisses(nextMisses);
    const nextTip =
      verdict === 'no-change' ? strings.noChangeTip : verdict === 'too-many' ? strings.tooManyTip : strings.wrongVarTip;
    setTip(nextTip);
    kit.feedback.wrong({ at: element });
    if (nextMisses === TRIES_BEFORE_HINT) {
      kit.hint(nextTip);
    } else {
      void kit.speak(nextTip);
    }
  }

  function choosePrediction(key: PredictionKey): void {
    if (phase !== 'predict' || advancing) return;
    setAdvancing(true);
    setPrediction(key);
    kit.play('tap');
    kit.setInstruction([strings.predictionHeard], { speak: false });
    afterSpeech(kit, strings.predictionHeard, PHASE_PAUSE_MS, () => {
      setAdvancing(false);
      setPhase('conclude');
    });
  }

  if (phase === 'conclude') {
    return <ConcludeStep level={level} plantB={plantB} prediction={prediction} kit={kit} />;
  }

  return (
    <div className='pft-stage' data-phase={phase} data-resting={advancing}>
      <div className='pft-layout'>
        <p className='pft-question'>{t(question)}</p>

        <div className='pft-plants'>
          <section className='pft-card' aria-label={t(strings.plantA)}>
            <div className='pft-card-head'>
              <h2 className='pft-card-title'>{t(strings.plantA)}</h2>
              <PlantPotArt settings={level.plantA} state='start' />
            </div>
            <ul className='pft-settings'>
              {level.variables.map((variable) => (
                <li key={variable} className='pft-setting-static'>
                  <span>{t(VAR_LABELS[variable])}</span>
                  <strong>{t(settingLabel(variable, level.plantA[variable]))}</strong>
                </li>
              ))}
            </ul>
          </section>

          <section className='pft-card' aria-label={t(strings.plantB)}>
            <div className='pft-card-head'>
              <h2 className='pft-card-title'>{t(strings.plantB)}</h2>
              <PlantPotArt settings={plantB} state='start' />
            </div>
            <div className='pft-settings'>
              {level.variables.map((variable) => (
                <button
                  key={variable}
                  type='button'
                  className='pft-toggle'
                  data-toggle={variable}
                  data-value={String(plantB[variable])}
                  data-hint={phase === 'setup' && !advancing && hintVar === variable}
                  disabled={phase !== 'setup' || advancing}
                  onClick={() => toggleVar(variable)}
                >
                  <span>{t(VAR_LABELS[variable])}</span>
                  <strong>{t(settingLabel(variable, plantB[variable]))}</strong>
                </button>
              ))}
            </div>
          </section>
        </div>

        {phase === 'setup' ? (
          <div className='pft-actions'>
            {tip !== null && <p className='pft-tip'>{t(tip)}</p>}
            <button
              type='button'
              className='pft-run-btn'
              data-action='run-test'
              disabled={advancing}
              onClick={(event) => checkSetup(event.currentTarget)}
            >
              {t(strings.runTest)}
            </button>
          </div>
        ) : (
          <fieldset className='pft-predictions' aria-label={t(strings.predictionsLabel)}>
            {PREDICTIONS.map((item) => (
              <button
                key={item.key}
                type='button'
                className='pft-pred-btn'
                data-predict={item.key}
                disabled={advancing}
                onPointerEnter={() => void kit.speakLabel(item.handle)}
                onFocus={() => void kit.speakLabel(item.handle)}
                onClick={() => choosePrediction(item.key)}
              >
                {t(item.handle)}
              </button>
            ))}
          </fieldset>
        )}
      </div>
    </div>
  );
}

function ConcludeStep({
  level,
  plantB,
  prediction,
  kit,
}: {
  level: RunLevel;
  plantB: PlantSettings;
  prediction: PredictionKey | null;
  kit: ActivityKit;
}) {
  const scenario = runScenarioById(level.scenarioId);
  const why = strings[`${level.scenarioId}-why`];
  const round = useChoiceRound<ChoiceKey>(kit, {
    choices: level.choices.length,
    answer: RIGHT_CHOICE,
    onRight: [why, feedback.thatsIt],
    explain: [[why]],
  });

  useEffect(() => {
    kit.setInstruction([strings.concludeInstruction]);
  }, [kit]);

  return (
    <div className='pft-stage' data-phase='conclude' data-prediction={prediction ?? ''} data-resting={round.resting}>
      <div className='pft-layout'>
        <p className='pft-question'>{t(strings.afterTwoWeeks)}</p>

        <div className='pft-plants pft-results'>
          <section className='pft-card' aria-label={t(strings.plantA)}>
            <h2 className='pft-card-title'>{t(strings.plantA)}</h2>
            <PlantPotArt settings={level.plantA} state='healthy' />
            <p className='pft-measure'>
              <span>{t(numberHandle(scenario.heightA))}</span>
              <span>{t(strings.cmUnit)}</span>
            </p>
          </section>

          <section className='pft-card' aria-label={t(strings.plantB)}>
            <h2 className='pft-card-title'>{t(strings.plantB)}</h2>
            <PlantPotArt settings={plantB} state={scenario.outcomeB} />
            <p className='pft-measure'>
              <span>{t(numberHandle(scenario.heightB))}</span>
              <span>{t(strings.cmUnit)}</span>
            </p>
          </section>
        </div>

        <ChoiceRow
          kind='sentence'
          label={t(strings.answersLabel)}
          items={level.choices.map((key) => {
            const handle = runOption(level.scenarioId, key);
            return { key, content: t(handle), say: [handle] };
          })}
          round={round}
          kit={kit}
        />
      </div>
    </div>
  );
}

const ALL_VARS: readonly VariableId[] = ['light', 'water', 'warmth'];

function EvaluateView({ level, kit }: { level: EvalLevel; kit: ActivityKit }) {
  const scenario = evalScenarioById(level.scenarioId);
  const question = strings[`${level.scenarioId}-q`];
  const why = strings[`${level.scenarioId}-why`];

  const round = useChoiceRound<ChoiceKey>(kit, {
    choices: level.choices.length,
    answer: RIGHT_CHOICE,
    onRight: [why, feedback.thatsIt],
    explain: [[why]],
  });

  useEffect(() => {
    kit.setInstruction([strings.evalInstruction, question], { shown: [strings.evalInstruction] });
  }, [kit, question]);

  return (
    <div className='pft-stage pft-eval-stage' data-phase='evaluate' data-resting={round.resting}>
      <div className='pft-layout'>
        <p className='pft-question'>{t(question)}</p>

        {scenario.kind === 'trials' && scenario.trials !== undefined ? (
          <div className='pft-trials-panel'>
            <table className='pft-trials-table'>
              <thead>
                <tr>
                  <th scope='col'>{t(strings.pairLabel)}</th>
                  <th scope='col'>{t(strings.plantA)}</th>
                  <th scope='col'>{t(strings.plantB)}</th>
                </tr>
              </thead>
              <tbody>
                {scenario.trials.map((trial, index) => (
                  <tr key={index}>
                    <td>{t(numberHandle(index + 1))}</td>
                    <td>
                      <span>{t(numberHandle(trial.a))}</span> <span>{t(strings.cmUnit)}</span>
                    </td>
                    <td>
                      <span>{t(numberHandle(trial.b))}</span> <span>{t(strings.cmUnit)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className='pft-eval-summary'>
            <div className='pft-plants'>
              <section className='pft-card pft-card-compact' aria-label={t(strings.plantA)}>
                <h2 className='pft-card-title'>{t(strings.plantA)}</h2>
                <PlantPotArt settings={scenario.plantA} state='start' />
                <ul className='pft-settings'>
                  {ALL_VARS.map((variable) => (
                    <li key={variable} className='pft-setting-static'>
                      <span>{t(VAR_LABELS[variable])}</span>
                      <strong>{t(settingLabel(variable, scenario.plantA[variable]))}</strong>
                    </li>
                  ))}
                </ul>
              </section>

              <section className='pft-card pft-card-compact' aria-label={t(strings.plantB)}>
                <h2 className='pft-card-title'>{t(strings.plantB)}</h2>
                <PlantPotArt settings={scenario.plantB} state='start' />
                <ul className='pft-settings'>
                  {ALL_VARS.map((variable) => (
                    <li key={variable} className='pft-setting-static'>
                      <span>{t(VAR_LABELS[variable])}</span>
                      <strong>{t(settingLabel(variable, scenario.plantB[variable]))}</strong>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
            <p className='pft-kind-note'>{t(scenario.samePlantKind ? strings.sameKindNote : strings.diffKindNote)}</p>
          </div>
        )}

        <ChoiceRow
          kind='sentence'
          label={t(strings.answersLabel)}
          items={level.choices.map((key) => {
            const handle = evalOption(level.scenarioId, key);
            return { key, content: t(handle), say: [handle] };
          })}
          round={round}
          kit={kit}
        />
      </div>
    </div>
  );
}
