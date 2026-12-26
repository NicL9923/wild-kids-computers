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
import { groupFlowersByFive } from './flowerGroups.ts';
import { BED, flowerSize, type FlowersLevel } from './level.ts';
import { strings } from './strings.ts';

/**
 * Flowers in a bed and a row of numbers. Touching a flower counts it out loud and puts its number
 * on it, which helps a child keep track. Picking the matching number ends the round. A wrong
 * number is set aside with a neutral "Try another one" and the round goes on; after two wrong
 * tries the right number stands out as a hint. When more than ten flowers are counted by fives,
 * each five is ringed as its number is spoken.
 */
/** The smallest flowers, for the fullest beds. */
const CROWDED_SIZE = flowerSize(Infinity);

export default function CountTheFlowersActivity({ level, kit }: ActivityProps<FlowersLevel>) {
  const [counted, setCounted] = useState<readonly string[]>([]);
  const counts = countingUp(level.count);
  const grouping = groupFlowersByFive(level.flowers, level.size, level.arrangement);
  const round = useChoiceRound(kit, {
    choices: level.choices.length,
    answer: level.count,
    onRight: [numberHandle(level.count), feedback.thatsIt],
    explain: numberSteps(counts),
  });

  // How many flowers the explanation has counted so far, following the ringed group order.
  const litCount = round.explaining === null ? 0 : (counts[round.explaining] ?? 0);
  const litIds = new Set(grouping.order.slice(0, litCount).map((flower) => flower.id));
  const shownGroups = round.explaining === null ? [] : grouping.groups.filter((group) => group.total <= litCount);
  const activeTotal = round.explaining === null ? null : (counts[round.explaining] ?? null);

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
          {shownGroups.length > 0 && (
            <svg
              className='flowers-rings'
              viewBox={`0 0 ${String(BED.width)} ${String(BED.height)}`}
              aria-hidden='true'
              focusable='false'
            >
              {shownGroups.map((group, index) => {
                const active = group.total === activeTotal;
                const outerWidth = level.size * 1.14;
                const innerWidth = level.size * 1.04;
                return (
                  <g
                    key={group.total}
                    className='flowers-group-ring'
                    data-group={index}
                    data-total={group.total}
                    data-active={active}
                  >
                    <path className='flowers-ring-edge' d={group.path} strokeWidth={outerWidth} />
                    <path className='flowers-ring-fill' d={group.path} strokeWidth={innerWidth} />
                  </g>
                );
              })}
            </svg>
          )}
          {level.flowers.map((flower) => {
            const order = counted.indexOf(flower.id);
            return (
              <button
                key={flower.id}
                type='button'
                className='flowers-flower'
                data-flower={flower.id}
                aria-pressed={order !== -1}
                data-lit={litIds.has(flower.id)}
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
          {shownGroups.length > 0 && (
            <svg
              className='flowers-badges'
              viewBox={`0 0 ${String(BED.width)} ${String(BED.height)}`}
              aria-hidden='true'
              focusable='false'
            >
              {shownGroups.map((group) => {
                const active = group.total === activeTotal;
                return (
                  <g
                    key={`badge-${String(group.total)}`}
                    className='flowers-group-badge'
                    data-active={active}
                    transform={`translate(${String(group.badge.x)}, ${String(group.badge.y)})`}
                  >
                    <circle r={20} />
                    <text y={7} textAnchor='middle'>
                      {t(numberHandle(group.total))}
                    </text>
                  </g>
                );
              })}
            </svg>
          )}
        </div>
      </div>
      <ChoiceRow kind='number' label={t(strings.numbers)} items={numberItems(level.choices)} round={round} kit={kit} />
    </div>
  );
}
