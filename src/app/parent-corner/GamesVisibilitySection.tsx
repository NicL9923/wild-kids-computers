import { useMemo } from 'react';
import { Switch } from '../../components/ui/Switch.tsx';
import { AREAS, isAreaForBand } from '../../core/activityKit/defineActivity.ts';
import {
  isActivityVisible,
  isAgeRestricted,
  nearestServedBand,
  toggleActivityVisibility,
  visibleActivitiesFor,
} from '../../core/activityKit/visibility.ts';
import { servesBand } from '../../core/bands.ts';
import type { Profile, Settings } from '../../core/storage/schemas.ts';
import { t } from '../../core/strings/defineStrings.ts';
import { allActivityModules } from '../../registry/activities.ts';
import { resolvedVisibilityFor } from '../../registry/activityVisibility.ts';
import { strings as home } from '../home/strings.ts';
import { bandName } from '../profiles/profileChoices.tsx';
import { strings } from './strings.ts';

/**
 * Lets a parent hide games in this child's age band or open games from another band.
 * Keeps at least one game visible in every area open to this child so no screen is ever emptied out.
 */
export function GamesVisibilitySection({
  profile,
  settings,
  onChange,
}: {
  profile: Profile;
  settings: Settings;
  onChange: (update: Partial<Settings>) => void;
}) {
  const allDefinitions = useMemo(() => allActivityModules.map((module) => module.definition), []);
  const visibility = useMemo(() => resolvedVisibilityFor(profile.band, settings), [profile.band, settings]);

  return (
    <div className='wk-parent-group'>
      <h3>{t(strings.gamesVisibility)}</h3>
      <p className='wk-parent-about'>{t(strings.gamesVisibilityAbout)}</p>
      {AREAS.filter((area) => isAreaForBand(area, profile.band)).map((area) => {
        const inArea = allDefinitions
          .filter((definition) => definition.area === area && !isAgeRestricted(definition, profile.band))
          .toSorted((a, b) => a.order - b.order || a.id.localeCompare(b.id));
        if (inArea.length === 0) return null;
        const visibleCount = visibleActivitiesFor(allDefinitions, area, visibility).length;
        return (
          <details key={area} className='wk-parent-details' data-games-area={area}>
            <summary className='wk-parent-summary'>{t(home[`place-${area}`])}</summary>
            <div className='wk-parent-games-list'>
              {inArea.map((activity) => {
                const visible = isActivityVisible(activity, visibility);
                const isLast = visible && visibleCount <= 1;
                const ownBand = servesBand(activity.bands, profile.band);
                const nearest = nearestServedBand(activity.bands, profile.band);
                const bandLabel = t(bandName(nearest));
                const fromPrefix = t(strings.gameFromBand);
                const bandNote = bandLabel.toLocaleLowerCase().startsWith(`${fromPrefix.toLocaleLowerCase()} `)
                  ? `${bandLabel}.`
                  : `${fromPrefix} ${bandLabel}.`;
                const descriptionParts = [
                  ownBand ? null : bandNote,
                  t(activity.goal),
                  isLast ? t(strings.gameLastInArea) : null,
                ].filter((part): part is string => part !== null);
                return (
                  <Switch
                    key={activity.id}
                    label={t(activity.title)}
                    description={descriptionParts.join(' ')}
                    checked={visible}
                    disabled={isLast}
                    onCheckedChange={(show) => {
                      const next = toggleActivityVisibility(allDefinitions, activity, visibility, show);
                      if (next !== null) onChange(next);
                    }}
                  />
                );
              })}
            </div>
          </details>
        );
      })}
    </div>
  );
}
