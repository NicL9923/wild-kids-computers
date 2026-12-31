import { useEffect, useId, useMemo, useState } from 'react';
import { isActivityVisible } from '../../core/activityKit/visibility.ts';
import type { Profile, ProgressDocument, Settings } from '../../core/storage/schemas.ts';
import { t, tIn } from '../../core/strings/defineStrings.ts';
import { activityById, allActivityModules } from '../../registry/activities.ts';
import { loadActivityGoals, type ActivityGoal } from '../../registry/activityGoals.ts';
import { resolvedVisibilityFor } from '../../registry/activityVisibility.ts';
import { useLocale, useT } from '../i18n/LocaleProvider.tsx';
import { strings as home } from '../home/strings.ts';
import { howItGoes } from './overview.ts';
import { ProfileBadge } from './ProfilesSection.tsx';
import { formatPracticeDay, notTriedSkills, practicedSkills, type PracticedArea } from './skills.ts';
import { strings } from './strings.ts';
import { togetherLineFor } from './togetherLines.ts';

/**
 * What a child has practiced and when, in the plain words of each activity's goal, grouped by
 * area, with each activity's "Try together" line. A closed section at the end lists games this
 * child has not tried yet. No scores, levels, percentages, counts, or comparisons between children.
 */
export function SkillsPracticed({
  profile,
  progress,
  settings,
}: {
  profile: Profile;
  progress: ProgressDocument;
  settings: Settings;
}) {
  const { locale } = useLocale();
  const tr = useT();
  const areaName = (area: PracticedArea['area']): string =>
    tr(area === 'other' ? strings['area-other'] : home[`place-${area}`]);
  const [goals, setGoals] = useState<readonly ActivityGoal[]>([]);
  const headingId = useId();

  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const loaded = await loadActivityGoals(locale);
        if (live) setGoals(loaded);
      } catch {
        // Without goals, each practiced activity still shows under "Other activities".
      }
    })();
    return () => {
      live = false;
    };
  }, [locale]);

  const areas = practicedSkills(progress, goals);
  const notTried = useMemo(() => {
    const visibility = resolvedVisibilityFor(profile.band, settings);
    const visibleGoals = allActivityModules
      .map((module) => module.definition)
      .filter((definition) => isActivityVisible(definition, visibility))
      .map((definition) => ({
        id: definition.id,
        area: definition.area,
        order: definition.order,
        goal: tIn(definition.goal, locale),
      }));
    return notTriedSkills(progress, visibleGoals);
  }, [locale, profile.band, progress, settings]);

  return (
    <section className='wk-parent-section' aria-labelledby={headingId}>
      <h2 id={headingId}>{tr(strings.skills)}</h2>
      <p className='wk-parent-about'>{tr(strings.skillsAbout)}</p>
      <ProfileBadge profile={profile} />
      {areas.length === 0 ? (
        <p className='wk-parent-empty'>{tr(strings.skillsEmpty)}</p>
      ) : (
        areas.map(({ area, skills }) => (
          <div key={area} className='wk-parent-group'>
            <h3>{areaName(area)}</h3>
            <ul className='wk-parent-skills'>
              {skills.map((skill) => {
                const definition = activityById(skill.activityId);
                const title = definition?.title;
                const activity = progress.activities[skill.activityId];
                const going = activity === undefined ? null : howItGoes(activity);
                const together = togetherLineFor(definition ?? skill.activityId);
                const togetherLine = together === undefined ? null : `${t(strings.tryTogether)}: ${t(together)}`;
                return (
                  <li key={skill.activityId} className='wk-parent-skill'>
                    <span className='wk-parent-skill-goal'>{title === undefined ? skill.activityId : t(title)}</span>
                    {skill.goal !== null && (
                      <span>
                        {t(strings.practicing)} {skill.goal}
                      </span>
                    )}
                    {going !== null && <span className='wk-overview-going'>{t(strings[going])}</span>}
                    {togetherLine !== null && <span className='wk-parent-skill-together'>{togetherLine}</span>}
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
      {notTried.length > 0 && (
        <details className='wk-parent-group wk-parent-details'>
          <summary className='wk-parent-summary'>{t(strings.notTriedYet)}</summary>
          {notTried.map(({ area, skills }) => (
            <div key={area} className='wk-parent-not-tried-area'>
              <h3>{areaName(area)}</h3>
              <ul className='wk-parent-skills'>
                {skills.map((skill) => {
                  const title = activityById(skill.activityId)?.title;
                  return (
                    <li key={skill.activityId} className='wk-parent-skill'>
                      <span className='wk-parent-skill-goal'>{title === undefined ? skill.activityId : t(title)}</span>
                      <span>{skill.goal}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </details>
      )}
    </section>
  );
}
