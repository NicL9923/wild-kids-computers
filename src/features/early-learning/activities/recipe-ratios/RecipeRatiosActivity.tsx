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

/** Original quiet SVG showing the finished food for each recipe. */
function RecipeArt({ recipeId }: { recipeId: RecipeId }) {
  if (recipeId === 'pancakes') {
    return (
      <svg viewBox='0 0 220 180' className='rr-food-svg' aria-hidden='true' focusable='false'>
        {/* Plate */}
        <ellipse cx='110' cy='144' rx='88' ry='22' fill='#e8eff5' stroke='#1d3124' strokeWidth='3' />
        <ellipse cx='110' cy='142' rx='66' ry='14' fill='#ffffff' stroke='#b9c7d4' strokeWidth='2' />
        {/* Stack of three golden pancakes */}
        <ellipse cx='110' cy='132' rx='60' ry='16' fill='#d99438' stroke='#1d3124' strokeWidth='3' />
        <ellipse cx='110' cy='114' rx='58' ry='16' fill='#e3a349' stroke='#1d3124' strokeWidth='3' />
        <ellipse cx='110' cy='96' rx='56' ry='16' fill='#edb35b' stroke='#1d3124' strokeWidth='3' />
        {/* Syrup drizzle */}
        <path
          d='M 80 94 Q 110 106 140 94 Q 146 112 138 118 Q 130 104 118 122 Q 108 106 96 118 Q 84 108 80 94 Z'
          fill='#8f4d1d'
          opacity='0.78'
        />
        {/* Pat of butter */}
        <rect x='94' y='74' width='32' height='16' rx='4' fill='#fae07a' stroke='#1d3124' strokeWidth='2.5' />
      </svg>
    );
  }

  if (recipeId === 'smoothie') {
    return (
      <svg viewBox='0 0 220 180' className='rr-food-svg' aria-hidden='true' focusable='false'>
        {/* Striped straw */}
        <path d='M 122 64 L 146 18 L 166 22' fill='none' stroke='#2c5fae' strokeWidth='8' strokeLinecap='round' />
        {/* Tall glass */}
        <polygon points='68,48 152,48 138,156 82,156' fill='#f6d9e2' stroke='#1d3124' strokeWidth='3.5' />
        {/* Berry smoothie fill */}
        <polygon points='72,62 148,62 136,152 84,152' fill='#d65d83' />
        <ellipse cx='110' cy='62' rx='38' ry='8' fill='#e685a2' stroke='#1d3124' strokeWidth='2' />
        {/* Glass reflection */}
        <line x1='84' y1='76' x2='92' y2='140' stroke='#ffffff' strokeWidth='5' strokeLinecap='round' opacity='0.55' />
        {/* Banana slice & strawberry on rim */}
        <circle cx='68' cy='50' r='16' fill='#f7e396' stroke='#1d3124' strokeWidth='2.5' />
        <circle cx='68' cy='50' r='4' fill='#d6b458' />
      </svg>
    );
  }

  if (recipeId === 'trail-mix') {
    return (
      <svg viewBox='0 0 220 180' className='rr-food-svg' aria-hidden='true' focusable='false'>
        {/* Peanuts and blueberries mounded in the bowl */}
        <ellipse
          cx='76'
          cy='82'
          rx='18'
          ry='11'
          transform='rotate(-18 76 82)'
          fill='#d6a360'
          stroke='#1d3124'
          strokeWidth='2.5'
        />
        <ellipse
          cx='138'
          cy='80'
          rx='18'
          ry='11'
          transform='rotate(14 138 80)'
          fill='#d6a360'
          stroke='#1d3124'
          strokeWidth='2.5'
        />
        <ellipse cx='108' cy='70' rx='19' ry='11' fill='#deb06e' stroke='#1d3124' strokeWidth='2.5' />
        <circle cx='92' cy='88' r='12' fill='#3e64b0' stroke='#1d3124' strokeWidth='2.5' />
        <circle cx='124' cy='88' r='12' fill='#3e64b0' stroke='#1d3124' strokeWidth='2.5' />
        <circle cx='60' cy='94' r='11' fill='#4e77c7' stroke='#1d3124' strokeWidth='2.5' />
        <circle cx='154' cy='92' r='11' fill='#4e77c7' stroke='#1d3124' strokeWidth='2.5' />
        <circle cx='110' cy='92' r='12' fill='#2f5299' stroke='#1d3124' strokeWidth='2.5' />
        {/* Wooden snack bowl */}
        <path
          d='M 36 96 H 184 C 180 144 150 158 110 158 C 70 158 40 144 36 96 Z'
          fill='#b87c4b'
          stroke='#1d3124'
          strokeWidth='3.5'
        />
        <ellipse cx='110' cy='96' rx='74' ry='10' fill='none' stroke='#1d3124' strokeWidth='2.5' />
        <path d='M 58 124 Q 110 136 162 124' fill='none' stroke='#8a562d' strokeWidth='3' strokeLinecap='round' />
      </svg>
    );
  }

  // Honey lemonade pitcher and lemon slices
  return (
    <svg viewBox='0 0 220 180' className='rr-food-svg' aria-hidden='true' focusable='false'>
      {/* Pitcher handle */}
      <path d='M 148 64 C 182 64 182 124 144 128' fill='none' stroke='#1d3124' strokeWidth='7' strokeLinecap='round' />
      <path d='M 148 64 C 182 64 182 124 144 128' fill='none' stroke='#dce8f5' strokeWidth='3' strokeLinecap='round' />
      {/* Glass pitcher */}
      <path
        d='M 64 46 L 148 46 L 154 142 C 154 154 142 160 108 160 C 74 160 62 154 62 142 L 68 62 L 54 52 Z'
        fill='#eef5fa'
        stroke='#1d3124'
        strokeWidth='3.5'
        strokeLinejoin='round'
      />
      {/* Golden honey lemonade */}
      <path d='M 69 78 L 147 78 L 150 140 C 150 150 138 156 108 156 C 78 156 66 150 66 140 Z' fill='#f6d95b' />
      {/* Floating lemon slices inside */}
      <circle cx='92' cy='116' r='16' fill='#fce97d' stroke='#c49b19' strokeWidth='2.5' />
      <circle cx='126' cy='102' r='14' fill='#fce97d' stroke='#c49b19' strokeWidth='2.5' />
      {/* Highlight */}
      <line x1='80' y1='86' x2='78' y2='142' stroke='#ffffff' strokeWidth='5' strokeLinecap='round' opacity='0.6' />
    </svg>
  );
}

/**
 * Recipe ratios: scales a two-ingredient recipe in a ratio table beside an original picture of the
 * food. Detects the classic additive error and explains why both ingredients scale by the same factor.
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
          <div className='rr-dish'>
            <RecipeArt recipeId={level.recipeId} />
            <p className='rr-title'>{t(labels.title)}</p>
          </div>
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
                    {row.b === null ? (
                      <Blank value={level.answer} filled={round.answered} className='rr-blank' />
                    ) : (
                      formatInteger(row.b)
                    )}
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
