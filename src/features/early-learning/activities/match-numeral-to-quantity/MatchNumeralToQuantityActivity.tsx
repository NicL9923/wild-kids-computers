import '../../choice/choice.css';
import { countingUp, numberSteps } from '../../choice/explain.ts';
import { useEffect, type CSSProperties } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { feedback, numberHandle } from '../../../../core/strings/shared/index.ts';
import '../../math/math.css';
import { ObjectGroup, PER_ROW } from '../../math/ObjectGroup.tsx';
import { strings as math } from '../../math/strings.ts';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import './matchNumeralToQuantity.css';
import type { MatchLevel } from './level.ts';
import { strings } from './strings.ts';

/**
 * A numeral on a card, and groups of things below it. The card says its number when touched.
 * Picking the group with that many ends the round. A wrong group is set aside, and after two
 * the right one is shown more plainly.
 */
export default function MatchNumeralToQuantityActivity({ level, kit }: ActivityProps<MatchLevel>) {
  const number = numberHandle(level.target);
  const counts = countingUp(level.target);
  const round = useChoiceRound(kit, {
    choices: level.groups.length,
    answer: level.answer,
    onRight: [number, feedback.thatsIt],
    onWrong: (groupId) => {
      const group = level.groups.find((each) => each.id === groupId);
      return group === undefined ? [] : [numberHandle(group.count)];
    },
    explain: level.target === 0 ? [[strings.zeroMeansNone]] : numberSteps(counts),
  });
  // Every card has room for the largest group, so the things are one size in every card.
  const rows = Math.max(2, Math.ceil(Math.max(...level.groups.map((group) => group.count)) / PER_ROW));
  const shape = { '--cols': PER_ROW, '--rows': rows } as CSSProperties;

  const lit = round.explaining === null ? 0 : (counts[round.explaining] ?? 0);

  // Names the number for this round.
  useEffect(() => {
    kit.setInstruction([strings.find, number]);
  }, [kit, number]);

  return (
    <div className='math-stage match-stage'>
      <button type='button' className='match-numeral' onClick={() => void kit.speak(number)}>
        {t(number)}
      </button>
      <fieldset className='math-groups' aria-label={t(math.groups)} style={shape}>
        {level.groups.map((group) => {
          return (
            <button
              key={group.id}
              type='button'
              className='math-group'
              data-group={group.id}
              data-empty={group.count === 0 ? 'true' : undefined}
              aria-label={group.count === 0 ? t(strings.emptyGroup) : undefined}
              {...round.button(group.id)}
            >
              <ObjectGroup kind={level.kind} count={group.count} lit={group.id === level.answer ? lit : 0} />
            </button>
          );
        })}
      </fieldset>
    </div>
  );
}
