import { FindTheSlipStage, useFindTheSlip } from '../../../../activityShell/deeper/index.ts';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { formatEquation, type FindTheSlipSumLevel } from './level.ts';
import { strings } from './strings.ts';
import './findTheSlipSum.css';

/**
 * Find the slip in a sum: a friendly character shows a 3-step calculation with one slip. The
 * child finds the slipped step, picks the true fix, and hears the character thank them.
 */
export default function FindTheSlipSumActivity({ level, kit }: ActivityProps<FindTheSlipSumLevel>) {
  const ctrl = useFindTheSlip(kit, {
    puzzle: level.puzzle,
    onFixedSay: strings.fixedWhy,
  });

  return (
    <div className='fssum-wrap' data-sum-heading={level.heading}>
      <FindTheSlipStage
        puzzle={level.puzzle}
        controller={ctrl}
        kit={kit}
        prompt={strings.prompt}
        layout='column'
        visual={<p className='fssum-heading'>{level.heading}</p>}
        renderStep={(step, fixed) => {
          const eq = fixed || ctrl.state.phase === 'fixed' ? step.meta?.fixed : step.meta?.shown;
          return eq === undefined ? step.id : formatEquation(eq);
        }}
        renderFix={(fix) => (fix.meta === undefined ? fix.id : formatEquation(fix.meta.equation))}
      />
    </div>
  );
}
