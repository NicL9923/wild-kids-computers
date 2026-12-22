import type { ActivityProps } from '../../../../activityShell/kit.ts';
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

/**
 * A row of big pictures that say their names under the pointer. The child clicks the one that
 * does not belong. The answer says its name and why, "The others are all fruit." A wrong pick
 * says its name and steps back; after two, the odd picture stands out.
 */
export default function OddOneOutActivity({ level, kit }: ActivityProps<OddOneOutLevel>) {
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
