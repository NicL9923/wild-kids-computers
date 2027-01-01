import { useEffect, useState } from 'react';
import { FindTheSlipStage, useFindTheSlip } from '../../../../activityShell/deeper/index.ts';
import type { ActivityKit, ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { emojiNames, feedback } from '../../../../core/strings/shared/index.ts';
import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import { useStageSort } from '../animal-homes/useStageSort.ts';
import { PREDICT_ANSWER, type ChainId, type PredictKey } from './chains.ts';
import type { FoodChainLevel } from './level.ts';
import './meadowFoodChain.css';
import { strings } from './strings.ts';

const SLOT_LABELS: readonly SpokenHandle[] = [
  strings.slot1,
  strings.slot2,
  strings.slot3,
  strings.slot4,
  strings.slot5,
];

function predictOption(id: ChainId, key: PredictKey): SpokenHandle {
  return strings[`${id}-${key}`];
}

/**
 * Meadow food chain: step 1 builds the food chain with arrows pointing from food to eater using
 * useCarry; step 2 removes one link and asks the child to predict what changes in the meadow.
 */
export default function MeadowFoodChainActivity({ level, kit }: ActivityProps<FoodChainLevel>) {
  const [phase, setPhase] = useState<'build' | 'predict'>('build');

  if (level.slip !== null) {
    return <FoodChainSlipView slip={level.slip} kit={kit} />;
  }

  if (phase === 'predict') {
    return <PredictStep level={level} kit={kit} />;
  }

  return <BuildStep level={level} kit={kit} onBuilt={() => setPhase('predict')} />;
}

function FoodChainSlipView({ slip, kit }: { slip: NonNullable<FoodChainLevel['slip']>; kit: ActivityKit }) {
  useEffect(() => {
    kit.setInstruction(strings.slipInstruction);
  }, [kit]);

  const ctrl = useFindTheSlip(kit, {
    puzzle: slip,
    onFixedSay: strings.slipFixedWhy,
  });

  return (
    <FindTheSlipStage
      puzzle={slip}
      controller={ctrl}
      kit={kit}
      prompt={strings.slipPrompt}
      layout='row'
      stepSpokenLabel={(step) => emojiNames[step.meta?.shown ?? 'clover']}
      fixSpokenLabel={(fix) => emojiNames[fix.meta?.organism ?? 'clover']}
      renderStep={(step, fixed) => {
        const id = fixed ? (step.meta?.fixed ?? 'clover') : (step.meta?.shown ?? 'clover');
        return (
          <span className='fc-placed'>
            <Emoji id={id} className='fc-summary-emoji' decorative />
            <span className='fc-card-name'>{t(emojiNames[id])}</span>
          </span>
        );
      }}
      renderFix={(fix) => {
        const id = fix.meta?.organism ?? 'clover';
        return (
          <span className='fc-placed'>
            <Emoji id={id} className='fc-summary-emoji' decorative />
            <span className='fc-card-name'>{t(emojiNames[id])}</span>
          </span>
        );
      }}
    />
  );
}

const slotId = (index: number) => `slot-${String(index)}`;

function BuildStep({ level, kit, onBuilt }: { level: FoodChainLevel; kit: ActivityKit; onBuilt: () => void }) {
  const openLinks = level.anchorFirst ? level.links.slice(1) : level.links;
  const slotFor = (link: EmojiId) => level.links.indexOf(link);

  const { carry, placed, hint, attachTray } = useStageSort<EmojiId, string>(kit, {
    required: openLinks,
    targets: openLinks.map((link) => slotId(slotFor(link))),
    fits: (link, target) => target === slotId(slotFor(link)),
    onPlaced: (link) => [emojiNames[link]],
    onDone: (link) => [emojiNames[link], feedback.thatsIt],
    onMiss: (link) => [emojiNames[link]],
    targetName: (target) => {
      const idx = Number(target.slice('slot-'.length));
      return SLOT_LABELS[idx] ?? strings.slot1;
    },
    onFinished: onBuilt,
  });

  return (
    <div className='fc-stage' data-phase='build' data-count={level.links.length}>
      <p className='fc-arrow-note'>{t(strings.arrowHint)}</p>

      <ul ref={attachTray} className='fc-tray' aria-label={t(strings.trayLabel)}>
        {level.tray.map((link) => (
          <li key={link} className='fc-tray-spot'>
            {!placed.has(link) && (
              <button
                type='button'
                className='fc-card'
                data-link={link}
                data-hint={hint?.item === link}
                aria-label={t(emojiNames[link])}
                onPointerEnter={() => void kit.speakLabel(emojiNames[link])}
                onFocus={() => void kit.speakLabel(emojiNames[link])}
                {...carry.item(link)}
              >
                <Emoji id={link} className='fc-emoji' decorative />
                <span className='fc-card-name'>{t(emojiNames[link])}</span>
              </button>
            )}
          </li>
        ))}
      </ul>

      <ol className='fc-slots' aria-label={t(strings.slotsLabel)}>
        {level.links.map((link, index) => {
          const target = slotId(index);
          const anchored = level.anchorFirst && index === 0;
          const placedLink = anchored ? link : openLinks.find((candidate) => placed.get(candidate) === target);
          const slotLabel = SLOT_LABELS[index] ?? strings.slot1;
          return (
            <li key={target} className='fc-slot-step' aria-label={t(slotLabel)}>
              <div
                className='fc-slot'
                data-chain-slot={index}
                data-filled={placedLink !== undefined}
                data-hint={!anchored && hint?.target === target}
                onPointerEnter={() => void kit.speakLabel(slotLabel)}
                {...(anchored ? {} : carry.target(target))}
              >
                {placedLink !== undefined && (
                  <span className='fc-placed' data-placed-link={placedLink}>
                    <Emoji id={placedLink} className='fc-emoji' decorative />
                    <span className='fc-card-name'>{t(emojiNames[placedLink])}</span>
                  </span>
                )}
              </div>
              {index < level.links.length - 1 && (
                <svg className='fc-arrow' viewBox='0 0 36 24' aria-hidden='true' focusable='false'>
                  <path
                    d='M4 12h24m-8-7 8 7-8 7'
                    fill='none'
                    stroke='currentColor'
                    strokeWidth='3.5'
                    strokeLinecap='round'
                    strokeLinejoin='round'
                  />
                </svg>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function PredictStep({ level, kit }: { level: FoodChainLevel; kit: ActivityKit }) {
  const question = strings[`${level.chainId}-q`];
  const why = strings[`${level.chainId}-why`];

  const round = useChoiceRound<PredictKey>(kit, {
    choices: level.choices.length,
    answer: PREDICT_ANSWER,
    onRight: [why, feedback.thatsIt],
    explain: [[why]],
  });

  useEffect(() => {
    kit.setInstruction([strings.predictInstruction, question], { shown: [strings.predictInstruction] });
  }, [kit, question]);

  return (
    <div className='fc-predict-stage' data-phase='predict' data-resting={round.resting}>
      <ol className='fc-summary-strip' aria-label={t(strings.slotsLabel)}>
        {level.links.map((link, index) => {
          const removed = index === level.removedIndex;
          return (
            <li key={link} className='fc-slot-step'>
              <div className='fc-summary-card' data-removed={removed}>
                <Emoji id={link} className='fc-summary-emoji' decorative />
                <span className='fc-card-name'>{t(emojiNames[link])}</span>
                {removed && <span className='fc-removed-tag'>{t(strings.removedTag)}</span>}
              </div>
              {index < level.links.length - 1 && (
                <svg className='fc-arrow' viewBox='0 0 36 24' aria-hidden='true' focusable='false'>
                  <path
                    d='M4 12h24m-8-7 8 7-8 7'
                    fill='none'
                    stroke='currentColor'
                    strokeWidth='3.5'
                    strokeLinecap='round'
                    strokeLinejoin='round'
                  />
                </svg>
              )}
            </li>
          );
        })}
      </ol>

      <p className='fc-question'>{t(question)}</p>

      <ChoiceRow
        kind='sentence'
        label={t(strings.answersLabel)}
        items={level.choices.map((key) => {
          const handle = predictOption(level.chainId, key);
          return { key, content: t(handle), say: [handle] };
        })}
        round={round}
        kit={kit}
      />
    </div>
  );
}
