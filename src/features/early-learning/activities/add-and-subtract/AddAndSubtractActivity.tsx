import { countingUp, numberSteps } from '../../choice/explain.ts';
import { useEffect, useState, type CSSProperties } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t } from '../../../../core/strings/defineStrings.ts';
import { numberHandle } from '../../../../core/strings/shared/index.ts';
import '../../math/math.css';
import { Blank } from '../../math/Blank.tsx';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { numberItems } from '../../math/numberItems.ts';
import { PER_ROW } from '../../math/ObjectGroup.tsx';
import { strings as math } from '../../math/strings.ts';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import './addAndSubtract.css';
import type { AddLevel } from './level.ts';
import { strings } from './strings.ts';

interface Thing {
  readonly id: string;
  readonly gone: boolean;
}

function things(prefix: string, count: number, gone: number): Thing[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `${prefix}-${String(index)}`,
    gone: index >= count - gone,
  }));
}

/** The things in each card: two cards when adding, one with the last few gone when taking away. */
function cardsOf(level: AddLevel): Thing[][] {
  if (level.operation === 'add') return [things('a', level.first, 0), things('b', level.second, 0)];
  return [things('a', level.first, level.second)];
}

/**
 * The columns of each card and the rows they share: rows of five, like a ten frame, and never
 * more than two rows, so a big sum still fits a short screen with a button for every thing.
 */
function cardLayout(sizes: readonly number[]): { rows: number; cols: number[] } {
  const rows = Math.min(2, Math.ceil(Math.max(...sizes) / PER_ROW));
  return { rows, cols: sizes.map((size) => Math.ceil(size / rows)) };
}

/**
 * Things to count, put together or with some taken away, and numbers to choose from. Touching a
 * thing counts it out loud and puts its number on it. From the middle of the range the number
 * sentence shows too, and at the top it shows alone.
 */
export default function AddAndSubtractActivity({ level, kit }: ActivityProps<AddLevel>) {
  const [counted, setCounted] = useState<readonly string[]>([]);
  const sign = level.operation === 'add' ? math.plus : math.minus;
  const first = numberHandle(level.first);
  const second = numberHandle(level.second);
  // Counting what is left, or all of both groups, gives the answer.
  const counts = level.answer === 0 ? [0] : countingUp(level.answer);
  const round = useChoiceRound(kit, {
    choices: level.choices.length,
    answer: level.answer,
    onRight: [first, sign, second, math.equals, numberHandle(level.answer)],
    explain: numberSteps(counts),
  });

  // The shell starts with the adding instruction; taking away and the number sentence replace it.
  useEffect(() => {
    if (level.show === 'things' && level.operation === 'add') return;
    const instruction = level.show === 'things' ? [strings.subtract] : [strings.whatIs, first, sign, second];
    kit.setInstruction(instruction);
  }, [kit, level.show, level.operation, first, sign, second]);

  function count(id: string): void {
    if (counted.includes(id) || round.answered) return;
    const next = [...counted, id];
    setCounted(next);
    kit.play('tap');
    void kit.speak(numberHandle(next.length));
  }

  const cards = cardsOf(level);
  const lit = new Set(
    cards
      .flat()
      .filter((thing) => !thing.gone)
      .slice(0, round.explaining === null ? 0 : (counts[round.explaining] ?? 0))
      .map((thing) => thing.id),
  );
  // A round that shows only the number sentence brings the things out to count.
  const showCards = level.show !== 'sentence' || round.hinted || round.answered;
  const sizes = cards.map((card) => card.length);
  const layout = cardLayout(sizes);
  const shape = {
    '--cards': cards.length,
    '--rows': layout.rows,
    '--col-total': layout.cols.reduce((sum, cols) => sum + cols, 0),
    '--tall-cols': Math.min(PER_ROW, Math.max(...sizes)),
    '--tall-rows': sizes.reduce((sum, size) => sum + Math.ceil(size / PER_ROW), 0),
    '--reserve': level.show === 'things' ? 0 : 1,
  } as CSSProperties;

  const sentence = (
    <p className='math-sentence add-sentence'>
      <span>{t(first)}</span>
      <span>{t(sign)}</span>
      <span>{t(second)}</span>
      <span>{t(math.equals)}</span>
      <Blank value={level.answer} filled={round.answered} />
    </p>
  );

  return (
    <div className='math-stage'>
      <div className='math-board add-board' style={shape} data-show={level.show}>
        {level.show !== 'things' && sentence}
        {showCards && (
          <div className='add-cards'>
            {cards.map((card, cardIndex) => (
              <div key={cardIndex} className='add-card-slot'>
                {cardIndex > 0 && (
                  <span className='add-sign' aria-hidden='true'>
                    {t(math.plus)}
                  </span>
                )}
                <div className='add-card' style={{ '--cols': layout.cols[cardIndex] } as CSSProperties}>
                  {card.map((thing) => {
                    if (thing.gone) {
                      return (
                        <span key={thing.id} className='add-thing' data-gone='true'>
                          <Emoji id={level.kind} decorative className='add-picture' />
                          <span className='wk-visually-hidden'>{t(strings.gone)}</span>
                        </span>
                      );
                    }
                    const order = counted.indexOf(thing.id);
                    return (
                      <button
                        key={thing.id}
                        type='button'
                        className='add-thing'
                        data-thing={thing.id}
                        aria-pressed={order !== -1}
                        data-lit={lit.has(thing.id)}
                        onClick={() => count(thing.id)}
                      >
                        <Emoji id={level.kind} className='add-picture' />
                        {order !== -1 && (
                          <span className='add-badge' data-counted={order + 1}>
                            {t(numberHandle(order + 1))}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <ChoiceRow kind='number' label={t(math.numbers)} items={numberItems(level.choices)} round={round} kit={kit} />
    </div>
  );
}
