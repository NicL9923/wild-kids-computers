import { useEffect, useId, useState } from 'react';
import type { Profile, ProgressDocument } from '../../core/storage/schemas.ts';
import { t } from '../../core/strings/defineStrings.ts';
import { activityById } from '../../registry/activities.ts';
import { loadActivityGoals, type ActivityGoal } from '../../registry/activityGoals.ts';
import { strings as home } from '../home/strings.ts';
import { howItGoes } from './overview.ts';
import { ProfileBadge } from './ProfilesSection.tsx';
import { formatPracticeDay, practicedSkills, type PracticedArea } from './skills.ts';
import { strings } from './strings.ts';

/** The name the child knows the place by. */
function areaName(area: PracticedArea['area']): string {
  return t(area === 'other' ? strings['area-other'] : home[`place-${area}`]);
}

/**
 * What a child has practiced and when, in the plain words of each activity's goal, grouped by
 * area. No scores, levels, percentages, or comparisons between children.
 */
export function SkillsPracticed({ profile, progress }: { profile: Profile; progress: ProgressDocument }) {
  const [goals, setGoals] = useState<readonly ActivityGoal[]>([]);
  const headingId = useId();

  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const loaded = await loadActivityGoals();
        if (live) setGoals(loaded);
      } catch {
        // Without goals, each practiced activity still shows under "Other activities".
      }
    })();
    return () => {
      live = false;
    };
  }, []);

  const areas = practicedSkills(progress, goals);

  return (
    <section className='wk-parent-section' aria-labelledby={headingId}>
      <h2 id={headingId}>{t(strings.skills)}</h2>
      <p className='wk-parent-about'>{t(strings.skillsAbout)}</p>
      <ProfileBadge profile={profile} />
      {areas.length === 0 ? (
        <p className='wk-parent-empty'>{t(strings.skillsEmpty)}</p>
      ) : (
        areas.map(({ area, skills }) => (
          <div key={area} className='wk-parent-group'>
            <h3>{areaName(area)}</h3>
            <ul className='wk-parent-skills'>
              {skills.map((skill) => {
                const title = activityById(skill.activityId)?.title;
                const activity = progress.activities[skill.activityId];
                const going = activity === undefined ? null : howItGoes(activity);
                return (
                  <li key={skill.activityId} className='wk-parent-skill'>
                    <span className='wk-parent-skill-goal'>{title === undefined ? skill.activityId : t(title)}</span>
                    {skill.goal !== null && (
                      <span>
                        {t(strings.practicing)} {skill.goal}
                      </span>
                    )}
                    {going !== null && <span className='wk-overview-going'>{t(strings[going])}</span>}
                    <dl className='wk-parent-skill-days'>
                      <div>
                        <dt>{t(strings.firstPracticed)}</dt>
                        <dd>{formatPracticeDay(skill.firstDay)}</dd>
                      </div>
                      <div>
                        <dt>{t(strings.lastPracticed)}</dt>
                        <dd>{formatPracticeDay(skill.lastDay)}</dd>
                      </div>
                    </dl>
                  </li>
                );
              })}
            </ul>
          </div>
        ))
      )}
    </section>
  );
}
