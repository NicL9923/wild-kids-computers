import { useEffect, useState, type CSSProperties } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t } from '../../../../core/strings/defineStrings.ts';
import { numberHandle } from '../../../../core/strings/shared/index.ts';
import { ChoiceRow, type ChoiceItem } from '../../choice/ChoiceRow.tsx';
import { numberSteps } from '../../choice/explain.ts';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import { Blank } from '../../math/Blank.tsx';
import '../../math/math.css';
import { numberItems } from '../../math/numberItems.ts';
import { strings as math } from '../../math/strings.ts';
import { shareKey, type ShareLevel } from './level.ts';
import './shareItOut.css';
import { strings } from './strings.ts';

/**
 * The most things across the pile and across a plate. A short screen has a wider, lower pile, and
 * plates with a third column when they hold many, so they stay low.
 */
const PILE_COLUMNS = { roomy: 20, short: 30 } as const;
const PLATE_COLUMNS = 2;
const shortPlateColumns = (each: number) => (each > 6 ? 3 : PLATE_COLUMNS);

const things = (count: number, level: ShareLevel, litBefore = 0) =>
  Array.from({ length: count }, (_, index) => (
    <Emoji key={index} id={level.kind} decorative className='math-object' lit={index < litBefore} />
  ));

/**
 * Things to share and the plates they go on. "Put one on each plate" deals a round, and counts
 * by the number of plates as it goes. The child picks how many each plate gets, with how many are
 * left over at the top levels. When only the division shows, two wrong tries bring the things
 * back.
 */
export default function ShareItOutActivity({ level, kit }: ActivityProps<ShareLevel>) {
  const { total, groups, answer, left } = level;
  const [dealt, setDealt] = useState(0);
  const rounds = Array.from({ length: answer }, (_, index) => groups * (index + 1));
  const rest = left > 0 ? [[numberHandle(left), strings.leftOver]] : [];
  const round = useChoiceRound<string | number>(kit, {
    choices: left > 0 ? level.pairs.length : level.choices.length,
    answer: left > 0 ? shareKey({ each: answer, left }) : answer,
    onRight: [
      numberHandle(total),
      math.dividedBy,
      numberHandle(groups),
      math.equals,
      numberHandle(answer),
      ...rest.flat(),
    ],
    explain: [...numberSteps(rounds), [numberHandle(answer), strings.each], ...rest],
    onWrong: (choice) => {
      if (left === 0 || typeof choice === 'number') return [numberHandle(Number(choice))];
      const pair = level.pairs.find((each) => shareKey(each) === choice);
      if (pair === undefined) return [];
      const words = [numberHandle(pair.each), strings.each, numberHandle(pair.left), strings.leftOver];
      const stoppedEarly = pair.each * groups + pair.left === total && pair.left >= groups;
      return stoppedEarly ? [...words, strings.shareAgain] : words;
    },
  });

  useEffect(() => {
    const ask = left > 0 ? strings.andLeft : strings.howMany;
    kit.setInstruction([strings.share, numberHandle(total), strings.onto, numberHandle(groups), strings.plates, ask]);
  }, [kit, total, groups, left]);

  // Explaining deals the plates out round by round, then shows them full.
  const counted = round.explaining === null ? dealt : Math.min(answer, round.explaining + 1);
  const shown = round.answered ? answer : counted;
  const showThings = level.show !== 'fact' || round.hinted || round.answered;
  const canDeal = dealt < answer && round.explaining === null && !round.answered;

  function deal(): void {
    setDealt(dealt + 1);
    void kit.speak(numberHandle(groups * (dealt + 1)));
  }

  const pairItems: ChoiceItem<string>[] = level.pairs.map((pair) => {
    const words = [numberHandle(pair.each), strings.each, numberHandle(pair.left), strings.leftOver];
    return {
      key: shareKey(pair),
      content: (
        <span className='share-pair'>
          <span>
            {t(numberHandle(pair.each))} {t(strings.each)}
          </span>
          <span>
            {t(numberHandle(pair.left))} {t(strings.leftOver)}
          </span>
        </span>
      ),
      say: words,
    };
  });
  // The pile holds only the rows it still needs, so an empty one leaves its height to the plates.
  const piled = total - shown * groups;
  const styles = {
    '--pile-cols-roomy': Math.min(PILE_COLUMNS.roomy, total),
    '--pile-rows-roomy': Math.ceil(piled / PILE_COLUMNS.roomy),
    '--pile-cols-short': Math.min(PILE_COLUMNS.short, total),
    '--pile-rows-short': Math.ceil(piled / PILE_COLUMNS.short),
    '--groups': groups,
    '--plate-cols-roomy': PLATE_COLUMNS,
    '--plate-rows-roomy': Math.ceil(answer / PLATE_COLUMNS),
    '--plate-cols-short': shortPlateColumns(answer),
    '--plate-rows-short': Math.ceil(answer / shortPlateColumns(answer)),
  } as CSSProperties;

  return (
    <div className='math-stage share-stage'>
      <div className='share-board' data-show={level.show} style={styles}>
        {level.show !== 'things' && (
          <p className='math-sentence'>
            <span>{t(numberHandle(total))}</span>
            <span>{t(math.dividedBy)}</span>
            <span>{t(numberHandle(groups))}</span>
            <span>{t(math.equals)}</span>
            <Blank value={answer} filled={round.answered} />
            {left > 0 && (
              <span className='share-rest'>
                <Blank value={left} filled={round.answered} />
                <span className='share-rest-words'>{t(strings.leftOver)}</span>
              </span>
            )}
          </p>
        )}
        {showThings && (
          <>
            <fieldset className='share-pile' aria-label={t(strings.things)}>
              <div className='math-objects'>{things(piled, level)}</div>
            </fieldset>
            <ul className='share-plates'>
              {Array.from({ length: groups }, (_, index) => (
                <li key={index} className='share-plate' data-plate={index} aria-label={t(strings.plate)}>
                  {things(shown, level, round.explaining === answer ? shown : 0)}
                </li>
              ))}
            </ul>
            <button type='button' className='share-deal' data-action='deal' disabled={!canDeal} onClick={deal}>
              {t(strings.dealOne)}
            </button>
          </>
        )}
      </div>
      {left > 0 ? (
        <ChoiceRow kind='word' label={t(strings.answers)} items={pairItems} round={round} kit={kit} />
      ) : (
        <ChoiceRow kind='number' label={t(math.numbers)} items={numberItems(level.choices)} round={round} kit={kit} />
      )}
    </div>
  );
}
