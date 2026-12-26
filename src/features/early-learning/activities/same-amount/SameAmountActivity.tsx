import { useEffect, type CSSProperties } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { numberHandle } from '../../../../core/strings/shared/index.ts';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import '../../math/math.css';
import { numberItems } from '../../math/numberItems.ts';
import { strings as math } from '../../math/strings.ts';
import { describePicture } from '../fractions/describe.ts';
import { FractionPicture } from '../fractions/FractionPicture.tsx';
import '../fractions/fractions.css';
import { fractionKey, type Fraction } from '../fractions/level.ts';
import { Written } from '../fractions/Written.tsx';
import type { SameLevel } from './level.ts';
import { partsName, spokenFraction } from './names.ts';
import './sameAmount.css';
import { strings } from './strings.ts';

const nameText = (fraction: Fraction) => spokenFraction(fraction).map(t).join(' ');

const written = (fraction: Fraction) => <Written fraction={fraction} name={nameText(fraction)} />;

/** What the instruction asks, for each way of playing. */
function question({ mode, target, equal }: SameLevel): readonly SpokenHandle[] {
  const name = spokenFraction(target);
  if (mode === 'picture') return [strings.findPicture, ...name];
  if (mode === 'count') return [strings.howMany, partsName(equal.denominator), strings.areSame, ...name];
  return [mode === 'choose' ? strings.whichSame : strings.whichFewer, ...name];
}

/**
 * A fraction with its picture, and another way to show the same amount to find. A count round
 * asks how many of the smaller parts it takes, next to a second shape cut into them. Once the
 * tries run out the two fractions show side by side and the rule between them is said.
 */
export default function SameAmountActivity({ level, kit }: ActivityProps<SameLevel>) {
  const { mode, target, equal, factor, shown } = level;
  const rule = mode === 'fewest' ? strings.divide : strings.multiply;
  const same = [...spokenFraction(target), strings.sameAs, ...spokenFraction(equal)];
  const round = useChoiceRound<string | number>(kit, {
    choices: level.pictures.length + level.fractions.length + level.choices.length,
    answer: level.answer,
    onRight: same,
    onWrong: (choice) => {
      if (mode === 'picture') {
        const picture = level.pictures.find((each) => each.id === choice);
        return picture?.fraction == null ? [] : spokenFraction(picture.fraction);
      }
      if (mode === 'count') return typeof choice === 'number' ? [numberHandle(choice)] : [];
      const fraction = level.fractions.find((each) => fractionKey(each) === choice);
      return fraction === undefined ? [] : spokenFraction(fraction);
    },
    explain: [[rule, numberHandle(factor)], same],
  });

  useEffect(() => {
    kit.setInstruction(question(level));
  }, [kit, level]);

  const help = round.hinted || round.answered;
  const pictures = level.showPictures || help;
  // The second shape, empty until the parts are found.
  const parts = Array.from({ length: equal.denominator }, () => 1 / equal.denominator);
  const filled = round.answered || round.explaining === 1 ? equal.numerator : 0;
  const cut = { ...shown, id: 'cut', parts, shaded: parts.map((_, index) => index).slice(0, filled), fraction: equal };

  return (
    <div className='math-stage same-stage' data-mode={mode}>
      <div className='math-board'>
        <div className='same-row'>
          <div className='same-card'>
            {pictures && (
              <div className='same-picture' data-lit={round.explaining === 0}>
                <FractionPicture picture={shown} />
                <span className='wk-visually-hidden'>{describePicture(shown)}</span>
              </div>
            )}
            {written(target)}
          </div>
          {(mode === 'count' || help) && (
            <>
              <span className='same-sign' aria-hidden='true'>
                {t(strings.equals)}
              </span>
              <div className='same-card' data-lit={round.explaining === 1}>
                {pictures && (
                  <div className='same-picture'>
                    <FractionPicture picture={cut} />
                  </div>
                )}
                {help ? (
                  written(equal)
                ) : (
                  <span className='fraction-written' aria-hidden='true'>
                    <span>{t(math.unknown)}</span>
                    <span className='fraction-line' />
                    <span>{t(numberHandle(equal.denominator))}</span>
                  </span>
                )}
              </div>
            </>
          )}
        </div>
      </div>
      {mode === 'picture' && (
        <fieldset
          className='math-groups same-pictures'
          aria-label={t(strings.pictures)}
          style={{ '--cols': 1, '--rows': 1 } as CSSProperties}
        >
          {level.pictures.map((picture) => (
            <button
              key={picture.id}
              type='button'
              className='math-group fraction-choice-picture'
              data-picture={picture.id}
              aria-label={describePicture(picture)}
              {...round.button(picture.id)}
            >
              <FractionPicture picture={picture} />
            </button>
          ))}
        </fieldset>
      )}
      {mode === 'count' && (
        <ChoiceRow kind='number' label={t(math.numbers)} items={numberItems(level.choices)} round={round} kit={kit} />
      )}
      {(mode === 'choose' || mode === 'fewest') && (
        <ChoiceRow
          kind='fraction'
          label={t(strings.fractions)}
          items={level.fractions.map((fraction) => ({
            key: fractionKey(fraction),
            content: written(fraction),
            say: spokenFraction(fraction),
          }))}
          round={round}
          kit={kit}
        />
      )}
    </div>
  );
}
