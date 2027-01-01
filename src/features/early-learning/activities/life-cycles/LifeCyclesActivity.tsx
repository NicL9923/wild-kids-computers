import { useEffect } from 'react';
import type { ActivityKit, ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { emojiNames, feedback, numberHandle } from '../../../../core/strings/shared/index.ts';
import { activityArtUrl } from '../../../../registry/activityArt.ts';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import { useSortRound } from '../../sorting/useSortRound.ts';
import { COMPARE_ANSWER, cycleById, type CompareId, type CompareKey, type CycleId, type StageDef } from './cycles.ts';
import type { LifeCyclesLevel } from './level.ts';
import './lifeCycles.css';
import { strings } from './strings.ts';

const SLOT_LABELS: readonly SpokenHandle[] = [
  strings.slot1,
  strings.slot2,
  strings.slot3,
  strings.slot4,
  strings.slot5,
];

const CYCLE_NAMES: Readonly<Record<CycleId, SpokenHandle>> = {
  butterfly: strings['cycle-butterfly'],
  frog: strings['cycle-frog'],
  sunflower: strings['cycle-sunflower'],
  chicken: strings['cycle-chicken'],
  ladybug: strings['cycle-ladybug'],
  'apple-tree': strings['cycle-apple-tree'],
};

const STAGE_NAMES: Readonly<Record<string, SpokenHandle>> = {
  'butterfly-eggs': strings['stage-butterfly-eggs'],
  caterpillar: strings['stage-caterpillar'],
  chrysalis: strings['stage-chrysalis'],
  butterfly: strings['stage-butterfly'],
  'frog-eggs': strings['stage-frog-eggs'],
  tadpole: strings['stage-tadpole'],
  froglet: strings['stage-froglet'],
  frog: strings['stage-frog'],
  seeds: strings['stage-seeds'],
  sprout: strings['stage-sprout'],
  'leafy-stem': strings['stage-leafy-stem'],
  sunflower: strings['stage-sunflower'],
  'seed-pod': strings['stage-seed-pod'],
  egg: strings['stage-egg'],
  'hatching-chick': emojiNames['hatching-chick'],
  chick: emojiNames.chick,
  chicken: strings['stage-chicken'],
  'ladybug-eggs': strings['stage-ladybug-eggs'],
  'ladybug-larva': strings['stage-ladybug-larva'],
  'ladybug-pupa': strings['stage-ladybug-pupa'],
  ladybug: strings['stage-ladybug'],
  tree: strings['stage-tree'],
  blossoms: strings['stage-blossoms'],
  apple: strings['stage-apple'],
};

function stageName(id: string): SpokenHandle {
  return STAGE_NAMES[id] ?? strings['stage-seeds'];
}

function StageVisualView({ stage }: { stage: StageDef }) {
  if (stage.visual.kind === 'emoji') {
    return <Emoji id={stage.visual.id} className='lc-art' decorative />;
  }
  const url = activityArtUrl(stage.visual.ref);
  return <img src={url} alt='' className='lc-art' aria-hidden='true' />;
}

/**
 * Life cycles: puts stages in order for ages 3 to 5 (3 stages) and 6 to 8 (4 or 5 stages in a
 * loop starting anywhere), and compares two full life cycles side by side for ages 9 to 12.
 */
export default function LifeCyclesActivity({ level, band, kit }: ActivityProps<LifeCyclesLevel>) {
  if (level.mode === 'compare') {
    return <CompareView level={level} kit={kit} />;
  }
  return <OrderView level={level} showLabels={band !== 'band-3-5'} kit={kit} />;
}

type OrderLevel = Extract<LifeCyclesLevel, { mode: 'order' }>;
type CompareLevel = Extract<LifeCyclesLevel, { mode: 'compare' }>;

const slotId = (index: number) => `slot-${String(index)}`;

function OrderView({ level, showLabels, kit }: { level: OrderLevel; showLabels: boolean; kit: ActivityKit }) {
  useEffect(() => {
    kit.setInstruction([level.loop ? strings.instructionLoop : strings.instruction]);
  }, [kit, level.loop]);

  const openStages = level.anchorFirst ? level.stages.slice(1) : level.stages;
  const stageById = new Map(level.stages.map((stage) => [stage.id, stage]));
  const slotIndexFor = (stageId: string) => level.stages.findIndex((stage) => stage.id === stageId);

  const { carry, placed, hint, attachTray } = useSortRound<string, string>(kit, {
    required: openStages.map((stage) => stage.id),
    targets: openStages.map((stage) => slotId(slotIndexFor(stage.id))),
    fits: (stageId, target) => target === slotId(slotIndexFor(stageId)),
    holds: 'one',
    onPlaced: (stageId) => [stageName(stageId)],
    onDone: (stageId) => [stageName(stageId), feedback.youDidIt],
    onMiss: (stageId) => [stageName(stageId)],
    targetName: (target) => {
      const idx = Number(target.slice('slot-'.length));
      return SLOT_LABELS[idx] ?? strings.slot1;
    },
  });

  return (
    <div className='lc-stage' data-mode='order' data-loop={level.loop} data-count={level.stages.length}>
      <div className='lc-order-layout' data-labels={showLabels}>
        {showLabels && <p className='lc-cycle-title'>{t(CYCLE_NAMES[level.cycleId])}</p>}

        <ul ref={attachTray} className='lc-tray' aria-label={t(strings.trayLabel)}>
          {level.tray.map((id) => {
            const stage = stageById.get(id);
            if (stage === undefined) return null;
            return (
              <li key={id} className='lc-tray-spot'>
                {!placed.has(id) && (
                  <button
                    type='button'
                    className='lc-card'
                    data-stage={id}
                    data-hint={hint?.item === id}
                    aria-label={t(stageName(id))}
                    onPointerEnter={() => void kit.speakLabel(stageName(id))}
                    onFocus={() => void kit.speakLabel(stageName(id))}
                    {...carry.item(id)}
                  >
                    <StageVisualView stage={stage} />
                    {showLabels && <span className='lc-card-label'>{t(stageName(id))}</span>}
                  </button>
                )}
              </li>
            );
          })}
        </ul>

        <ol className='lc-slots' aria-label={t(strings.slotsLabel)}>
          {level.stages.map((stage, index) => {
            const target = slotId(index);
            const anchored = level.anchorFirst && index === 0;
            const placedStage = anchored ? stage : openStages.find((candidate) => placed.get(candidate.id) === target);
            const label = SLOT_LABELS[index] ?? strings.slot1;
            return (
              <li key={target} className='lc-slot-step' aria-label={t(label)}>
                <div
                  className='lc-slot'
                  data-cycle-slot={index}
                  data-filled={placedStage !== undefined}
                  data-hint={!anchored && hint?.target === target}
                  onPointerEnter={() => void kit.speakLabel(label)}
                  {...(anchored ? {} : carry.target(target))}
                >
                  <span className='lc-slot-num' aria-hidden='true'>
                    {t(numberHandle(index + 1))}
                  </span>
                  {placedStage !== undefined && (
                    <span className='lc-placed' data-placed-stage={placedStage.id}>
                      <StageVisualView stage={placedStage} />
                      {showLabels && <span className='lc-card-label'>{t(stageName(placedStage.id))}</span>}
                    </span>
                  )}
                </div>
                {(index < level.stages.length - 1 || level.loop) && (
                  <svg className='lc-arrow' viewBox='0 0 32 24' aria-hidden='true' focusable='false'>
                    {index < level.stages.length - 1 ? (
                      <path
                        d='M4 12h20m-7-7 7 7-7 7'
                        fill='none'
                        stroke='currentColor'
                        strokeWidth='3.5'
                        strokeLinecap='round'
                        strokeLinejoin='round'
                      />
                    ) : (
                      <path
                        d='M6 16c12 4 20-2 18-10-2-6-10-6-14-1m0-5v6h6'
                        fill='none'
                        stroke='currentColor'
                        strokeWidth='3'
                        strokeLinecap='round'
                        strokeLinejoin='round'
                      />
                    )}
                  </svg>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

function compareOption(id: CompareId, key: CompareKey): SpokenHandle {
  return strings[`${id}-${key}`];
}

function CompareView({ level, kit }: { level: CompareLevel; kit: ActivityKit }) {
  const question = strings[`${level.compareId}-q`];
  const why = strings[`${level.compareId}-why`];
  const left = cycleById(level.left);
  const right = cycleById(level.right);

  const round = useChoiceRound<CompareKey>(kit, {
    choices: level.choices.length,
    answer: COMPARE_ANSWER,
    onRight: [why, feedback.thatsIt],
    explain: [[why]],
  });

  useEffect(() => {
    kit.setInstruction([strings.instructionCompare, question], { shown: [strings.instructionCompare] });
  }, [kit, question]);

  return (
    <div className='lc-compare-stage' data-mode='compare' data-resting={round.resting}>
      <div className='lc-compare-layout'>
        <div className='lc-compare-boards'>
          {[left, right].map((cycle) => (
            <section key={cycle.id} className='lc-cycle-panel' aria-label={t(CYCLE_NAMES[cycle.id])}>
              <h2 className='lc-panel-title'>{t(CYCLE_NAMES[cycle.id])}</h2>
              <ol className='lc-panel-strip'>
                {cycle.fullStages.map((stage, idx) => (
                  <li key={stage.id} className='lc-panel-stage'>
                    <span className='lc-panel-pic'>
                      <StageVisualView stage={stage} />
                    </span>
                    <span className='lc-panel-name'>{t(stageName(stage.id))}</span>
                    {idx < cycle.fullStages.length - 1 && (
                      <svg className='lc-mini-arrow' viewBox='0 0 20 16' aria-hidden='true' focusable='false'>
                        <path
                          d='M2 8h13m-5-5 5 5-5 5'
                          fill='none'
                          stroke='currentColor'
                          strokeWidth='2.5'
                          strokeLinecap='round'
                          strokeLinejoin='round'
                        />
                      </svg>
                    )}
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>

        <p className='lc-compare-q'>{t(question)}</p>

        <ChoiceRow
          kind='sentence'
          label={t(strings.answersLabel)}
          items={level.choices.map((key) => {
            const handle = compareOption(level.compareId, key);
            return { key, content: t(handle), say: [handle] };
          })}
          round={round}
          kit={kit}
        />
      </div>
    </div>
  );
}
