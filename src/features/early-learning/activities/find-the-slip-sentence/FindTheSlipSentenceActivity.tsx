import { FindTheSlipStage, useFindTheSlip } from '../../../../activityShell/deeper/index.ts';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import type { FindTheSlipSentenceLevel } from './level.ts';
import { strings } from './strings.ts';
import './findTheSlipSentence.css';

/**
 * Find the slip in a sentence: a friendly character wrote a short sentence with one slip. The
 * child spots which part slipped, picks the right fix, hears why, and gets the character's thanks.
 */
export default function FindTheSlipSentenceActivity({ level, kit }: ActivityProps<FindTheSlipSentenceLevel>) {
  const ctrl = useFindTheSlip(kit, {
    puzzle: level.puzzle,
    onFixedSay: strings[level.why],
  });

  return (
    <div className='fssen-wrap' data-sentence-id={level.itemId}>
      <FindTheSlipStage
        puzzle={level.puzzle}
        controller={ctrl}
        kit={kit}
        prompt={strings.prompt}
        layout='row'
        renderStep={(step, fixed) => {
          const key = fixed ? step.meta?.fixedKey : step.meta?.shownKey;
          return key === undefined ? step.id : t(strings[key]);
        }}
        renderFix={(fix) => (fix.meta === undefined ? fix.id : t(strings[fix.meta.key]))}
      />
    </div>
  );
}
