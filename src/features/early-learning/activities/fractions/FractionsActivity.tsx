import { useEffect, type CSSProperties } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { feedback, numberHandle } from '../../../../core/strings/shared/index.ts';
import '../../math/math.css';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { FractionPicture } from './FractionPicture.tsx';
import './fractions.css';
import { fractionKey, type FractionLevel } from './level.ts';
import { fractionName } from './names.ts';
import { describePicture } from './describe.ts';
import { Written } from './Written.tsx';
import { strings } from './strings.ts';

/** The answer's shaded parts counted out of all its parts, then the fraction's name. */
function whyOf({ target }: FractionLevel) {
  const shaded = target.numerator === 1 ? strings.partShaded : strings.partsShaded;
  return [[numberHandle(target.numerator), shaded, numberHandle(target.denominator)], [fractionName(target)]];
}

/**
 * Either a fraction and pictures to choose from, or a picture and fractions to choose from. Each
 * written fraction says its name when the pointer rests on it or it gets focus. A wrong choice is
 * set aside, and after two the right one is shown more plainly.
 */
export default function FractionsActivity({ level, kit }: ActivityProps<FractionLevel>) {
  const name = fractionName(level.target);
  const pickPicture = level.mode === 'pick-picture';
  const round = useChoiceRound(kit, {
    choices: pickPicture ? level.pictures.length : level.fractions.length,
    answer: level.answer,
    onRight: [name, feedback.thatsIt],
    onWrong: (choice) => {
      if (pickPicture) {
        const chosen = level.pictures.find((each) => each.id === choice);
        if (chosen === undefined) return [];
        return chosen.fraction === null ? [strings.notEqual] : [fractionName(chosen.fraction)];
      }
      const chosen = level.fractions.find((each) => fractionKey(each) === choice);
      return chosen === undefined ? [] : [fractionName(chosen)];
    },
    explain: whyOf(level),
  });

  // Names the fraction to find, or asks the other way.
  useEffect(() => {
    const instruction = pickPicture ? [strings.findPicture, name] : [strings.whichFraction];
    kit.setInstruction(instruction);
  }, [kit, pickPicture, name]);

  if (pickPicture) {
    return (
      <div className='math-stage fraction-stage'>
        <button type='button' className='fraction-card' onClick={() => void kit.speak(name)}>
          <Written fraction={level.target} name={name} />
        </button>
        <fieldset
          className='math-groups'
          aria-label={t(strings.pictures)}
          style={{ '--cols': 1, '--rows': 1 } as CSSProperties}
        >
          {level.pictures.map((picture) => {
            return (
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
            );
          })}
        </fieldset>
      </div>
    );
  }

  const [picture] = level.pictures;
  return (
    <div className='math-stage'>
      <div className='math-board'>
        {picture !== undefined && (
          <div className='fraction-shown'>
            <FractionPicture picture={picture} />
            <span className='wk-visually-hidden' data-picture-description>
              {describePicture(picture)}
            </span>
          </div>
        )}
      </div>
      <ChoiceRow
        kind='fraction'
        label={t(strings.fractions)}
        items={level.fractions.map((fraction) => ({
          key: fractionKey(fraction),
          content: <Written fraction={fraction} name={fractionName(fraction)} />,
          say: [fractionName(fraction)],
        }))}
        round={round}
        kit={kit}
      />
    </div>
  );
}
