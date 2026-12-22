import { useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t } from '../../../../core/strings/defineStrings.ts';
import { feedback, numberHandle } from '../../../../core/strings/shared/index.ts';
import { useChoiceRound } from '../../math/useChoiceRound.ts';
import './countTheFlowers.css';
import { BED, type FlowersLevel } from './level.ts';
import { strings } from './strings.ts';

/**
 * Flowers in a bed and a row of numbers. Touching a flower counts it out loud and puts its number
 * on it, which helps a child keep track. Picking the matching number ends the round. A wrong
 * number is set aside with a neutral "Try another one" and the round goes on; after two wrong
 * tries the right number stands out as a hint.
 */
export default function CountTheFlowersActivity({ level, kit }: ActivityProps<FlowersLevel>) {
  const [counted, setCounted] = useState<readonly string[]>([]);
  const round = useChoiceRound(kit, {
    answer: level.count,
    sayCorrect: [numberHandle(level.count), feedback.thatsIt],
    onWrong: (choice) => [numberHandle(choice)],
  });

  function count(id: string): void {
    if (counted.includes(id) || round.answered) return;
    const next = [...counted, id];
    setCounted(next);
    kit.play('tap');
    void kit.speak(numberHandle(next.length));
  }

  return (
    <div className='flowers-stage' data-count={level.count}>
      <div className='flowers-bed-area'>
        <div className='flowers-bed' data-arrangement={level.arrangement}>
          {level.flowers.map((flower) => {
            const order = counted.indexOf(flower.id);
            return (
              <button
                key={flower.id}
                type='button'
                className='flowers-flower'
                data-flower={flower.id}
                aria-pressed={order !== -1}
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
      <fieldset className='flowers-choices' aria-label={t(strings.numbers)}>
        {level.choices.map((choice) => {
          const handle = numberHandle(choice);
          const look = round.lookOf(choice);
          return (
            <button
              key={choice}
              type='button'
              className='flowers-choice'
              data-choice={choice}
              data-tried={look === 'tried'}
              data-answer={look === 'answer'}
              data-hint={look === 'hint'}
              disabled={look === 'tried' || look === 'done'}
              onPointerEnter={() => void kit.speakLabel(handle)}
              onFocus={() => void kit.speakLabel(handle)}
              onClick={(event) => round.choose(choice, event.currentTarget)}
            >
              {t(handle)}
            </button>
          );
        })}
      </fieldset>
    </div>
  );
}
