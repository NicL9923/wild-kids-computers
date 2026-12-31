import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t, type StringHandle } from '../../../../core/strings/defineStrings.ts';
import { feedback } from '../../../../core/strings/shared/index.ts';
import '../../choice/choice.css';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import { Blank } from '../../math/Blank.tsx';
import '../../math/math.css';
import { formatInteger, integerItems, sayInteger } from '../../math/sayNumber.ts';
import type { RatioLevel, RecipeId } from './level.ts';
import './recipeRatios.css';
import { strings } from './strings.ts';

const RECIPE_LABELS: Readonly<
  Record<RecipeId, { readonly title: StringHandle; readonly colA: StringHandle; readonly colB: StringHandle }>
> = {
  pancakes: { title: strings.pancakesTitle, colA: strings.pancakesA, colB: strings.pancakesB },
  smoothie: { title: strings.smoothieTitle, colA: strings.smoothieA, colB: strings.smoothieB },
  'trail-mix': { title: strings.trailMixTitle, colA: strings.trailMixA, colB: strings.trailMixB },
  lemonade: { title: strings.lemonadeTitle, colA: strings.lemonadeA, colB: strings.lemonadeB },
};

/**
 * Recipe ratios: scales a two-ingredient recipe in a ratio table. Detects the classic additive
 * error and explains why both ingredients scale by the same factor.
 */
export default function RecipeRatiosActivity({ level, kit }: ActivityProps<RatioLevel>) {
  const labels = RECIPE_LABELS[level.recipeId];

  const whyFor = (choice: number) =>
    choice === level.additiveTrap && level.additiveTrap !== level.answer ? strings.whyAdditive : strings.whyScaleBoth;

  const round = useChoiceRound<number>(kit, {
    choices: level.choices.length,
    answer: level.answer,
    onRight: [...sayInteger(level.answer), feedback.thatsIt],
    whyOnWrong: whyFor,
    explain: [[strings.whyScaleBoth], sayInteger(level.answer)],
  });

  return (
    <div className='math-stage rr-stage'>
      <div className='math-board rr-board'>
        <div className='rr-card'>
          <p className='rr-title'>{t(labels.title)}</p>
          <table className='rr-table' aria-label={t(strings.tableLabel)}>
            <thead>
              <tr>
                <th>
                  <span className='rr-head-cell'>
                    <Emoji id={level.emojiA} decorative className='rr-head-emoji' />
                    <span>{t(labels.colA)}</span>
                  </span>
                </th>
                <th>
                  <span className='rr-head-cell'>
                    <Emoji id={level.emojiB} decorative className='rr-head-emoji' />
                    <span>{t(labels.colB)}</span>
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {level.rows.map((row, index) => (
                <tr key={index} className={row.b === null ? 'rr-target-row' : undefined}>
                  <td className='rr-cell-num'>{formatInteger(row.a)}</td>
                  <td className='rr-cell-num'>
                    {row.b === null ? <Blank value={level.answer} filled={round.answered} /> : formatInteger(row.b)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <ChoiceRow
        kind='number'
        label={t(strings.choicesLabel)}
        items={integerItems(level.choices, whyFor)}
        round={round}
        kit={kit}
      />
    </div>
  );
}
