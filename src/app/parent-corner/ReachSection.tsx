import { SegmentedChoice } from '../../components/ui/SegmentedChoice.tsx';
import { REACH_MODES, REACH_SUBJECTS, type Reach, type ReachSubject } from '../../core/activityKit/moduleIds.ts';
import type { Settings } from '../../core/storage/schemas.ts';
import { t } from '../../core/strings/defineStrings.ts';
import { strings } from './strings.ts';

/**
 * Per-subject reach controls: how far games may grow past the child's age band.
 * Plain adult labels only; no child ever sees a label such as gifted or behind.
 */
export function ReachSection({
  settings,
  onChange,
}: {
  settings: Settings;
  onChange: (update: Partial<Settings>) => void;
}) {
  const modeOptions = REACH_MODES.map((mode) => ({
    value: mode,
    label: t(strings[`reach-mode-${mode}`]),
  }));

  const setSubjectReach = (subject: ReachSubject, mode: Reach) => {
    onChange({
      reach: {
        ...settings.reach,
        [subject]: mode,
      },
    });
  };

  return (
    <div className='wk-parent-group' data-section='reach'>
      <h3>{t(strings.reachTitle)}</h3>
      <p className='wk-parent-about'>{t(strings.reachAbout)}</p>
      <dl className='wk-reach-guide'>
        {REACH_MODES.map((mode) => (
          <div key={mode} className='wk-reach-guide-row'>
            <dt>{t(strings[`reach-mode-${mode}`])}</dt>
            <dd>{t(strings[`reach-about-${mode}`])}</dd>
          </div>
        ))}
      </dl>
      <div className='wk-reach-subjects'>
        {REACH_SUBJECTS.map((subject) => (
          <SegmentedChoice<Reach>
            key={subject}
            label={t(strings[`reach-subject-${subject}`])}
            options={modeOptions}
            value={settings.reach[subject]}
            onValueChange={(mode) => setSubjectReach(subject, mode)}
          />
        ))}
      </div>
    </div>
  );
}
