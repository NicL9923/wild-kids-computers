import { useEffect } from 'react';
import { FindEveryWayControls, useFindEveryWay } from '../../../../activityShell/deeper/index.ts';
import type { ActivityKit, ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { strings as emojiNames, type EmojiId } from '../../../../core/strings/shared/emoji.ts';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import type { GroupId, OddOneOutLevel } from './level.ts';
import { strings } from './strings.ts';
import './oddOneOut.css';

/** The reason said after the answer, by the group the other pictures share. */
const REASONS: Partial<Record<GroupId, SpokenHandle>> = {
  fruit: strings.fruit,
  vegetables: strings.vegetables,
  sweets: strings.sweets,
  farm: strings.farm,
  sea: strings.sea,
  birds: strings.birds,
  bugs: strings.bugs,
  road: strings.road,
  clothes: strings.clothes,
  instruments: strings.instruments,
  balls: strings.balls,
  sky: strings.sky,
};

const EVERY_PROMPTS: Partial<Record<GroupId, SpokenHandle>> = {
  fruit: strings['every-fruit'],
  vegetables: strings['every-vegetables'],
  sweets: strings['every-sweets'],
  farm: strings['every-farm'],
  sea: strings['every-sea'],
  birds: strings['every-birds'],
  bugs: strings['every-bugs'],
  road: strings['every-road'],
  clothes: strings['every-clothes'],
  instruments: strings['every-instruments'],
  balls: strings['every-balls'],
  sky: strings['every-sky'],
};

/**
 * A row of big pictures that say their names under the pointer. The child clicks the one that
 * does not belong. On past levels, the child finds every picture that belongs to the named group.
 */
export default function OddOneOutActivity({ level, kit }: ActivityProps<OddOneOutLevel>) {
  if (level.mode === 'find-every') {
    return <FindEveryGroupView level={level} kit={kit} />;
  }
  return <OddOneView level={level} kit={kit} />;
}

function OddOneView({ level, kit }: { level: OddOneOutLevel; kit: ActivityKit }) {
  const reason = REASONS[level.group];
  const round = useChoiceRound<EmojiId>(kit, {
    choices: level.items.length,
    answer: level.odd,
    onRight: reason === undefined ? [emojiNames[level.odd]] : [emojiNames[level.odd], reason],
    onWrong: (choice) => [emojiNames[choice]],
    explain: reason === undefined ? [] : [[emojiNames[level.odd]], [reason]],
  });
  return (
    <div className='oo-stage'>
      <ChoiceRow
        kind='picture'
        items={level.items.map((item) => ({ key: item, content: <Emoji id={item} />, say: [emojiNames[item]] }))}
        round={round}
        kit={kit}
        label={t(strings.pictures)}
      />
    </div>
  );
}

function FindEveryGroupView({ level, kit }: { level: OddOneOutLevel; kit: ActivityKit }) {
  const prompt = EVERY_PROMPTS[level.group] ?? strings.instruction;
  useEffect(() => {
    kit.setInstruction(prompt);
  }, [kit, prompt]);

  const ctrl = useFindEveryWay<EmojiId>(kit, {
    expectedIds: level.matching,
    onFoundSay: (id) => emojiNames[id],
    onInvalidSay: (id) => emojiNames[id],
  });

  return (
    <div className='oo-stage oo-find-every'>
      <section className='oo-every-grid' aria-label={t(strings.pictures)}>
        {level.items.map((item) => {
          const found = ctrl.state.foundIds.includes(item);
          const lit = ctrl.state.revealedId === item;
          return (
            <button
              key={item}
              type='button'
              className='oo-every-card'
              data-choice={item}
              data-found={found}
              data-lit={lit}
              aria-pressed={found}
              aria-label={t(emojiNames[item])}
              onPointerEnter={() => void kit.speakLabel(emojiNames[item])}
              onFocus={() => void kit.speakLabel(emojiNames[item])}
              onClick={(event) => ctrl.submitWay(item, event.currentTarget)}
            >
              <Emoji id={item} className='oo-every-emoji' decorative />
            </button>
          );
        })}
      </section>
      <FindEveryWayControls controller={ctrl} />
    </div>
  );
}
