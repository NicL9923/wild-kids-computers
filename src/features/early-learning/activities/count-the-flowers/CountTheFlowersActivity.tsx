import { countingUp, numberSteps } from '../../choice/explain.ts';
import { useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t } from '../../../../core/strings/defineStrings.ts';
import { feedback, numberHandle } from '../../../../core/strings/shared/index.ts';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import { numberItems } from '../../math/numberItems.ts';
import './countTheFlowers.css';
import { BED, flowerSize, type FlowersLevel } from './level.ts';
import { strings } from './strings.ts';

/**
 * Flowers in a bed and a row of numbers. Touching a flower counts it out loud and puts its number
 * on it, which helps a child keep track. Picking the matching number ends the round. A wrong
 * number is set aside with a neutral "Try another one" and the round goes on; after two wrong
 * tries the right number stands out as a hint.
 */
/** The smallest flowers, for the fullest beds. */
const CROWDED_SIZE = flowerSize(Infinity);

export default function CountTheFlowersActivity({ level, kit }: ActivityProps<FlowersLevel>) {
  const [counted, setCounted] = useState<readonly string[]>([]);
  const counts = countingUp(level.count);
  const round = useChoiceRound(kit, {
    choices: level.choices.length,
    answer: level.count,
    onRight: [numberHandle(level.count), feedback.thatsIt],
    explain: numberSteps(counts),
  });

  // How many flowers the explanation has counted so far.
  const lit = round.explaining === null ? 0 : (counts[round.explaining] ?? 0);

  function count(id: string): void {
    if (counted.includes(id) || round.answered) return;
    const next = [...counted, id];
    setCounted(next);
    kit.play('tap');
    void kit.speak(numberHandle(next.length));
  }

  return (
    <div className='flowers-stage' data-count={level.count} data-crowded={level.size === CROWDED_SIZE}>
      <div className='flowers-bed-area'>
        <div className='flowers-bed' data-arrangement={level.arrangement}>
          {level.flowers.map((flower, index) => {
            const order = counted.indexOf(flower.id);
            return (
              <button
                key={flower.id}
                type='button'
                className='flowers-flower'
                data-flower={flower.id}
                aria-pressed={order !== -1}
                data-lit={index < lit}
                style={{
                  left: `${String((flower.x / BED.width) * 100)}%`,
                  top: `${String((flower.y / BED.height) * 100)}%`,
                  width: `${String((level.size / BED.width) * 100)}cqw`,
                }}
                onClick={() => count(flower.id)}
              >
                <Emoji id={level.kind} className='flowers-picture' />
                {order !== -1 && (
                  <span className='flowers-badge' data-counted={order + 1}>
                    {t(numberHandle(order + 1))}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      <ChoiceRow kind='number' label={t(strings.numbers)} items={numberItems(level.choices)} round={round} kit={kit} />
    </div>
  );
}
