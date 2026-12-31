import { Navigate, useParams } from '@tanstack/react-router';
import { namespacesForActivity, ScopedLocale, useLocale } from '../app/i18n/LocaleProvider.tsx';
import { useActiveProfile, useBand, useSessionStatus, useSettings } from '../app/session/sessionHooks.ts';
import { isActivityVisible, visibleActivitiesFor } from '../core/activityKit/visibility.ts';
import { asLookBand } from '../core/bands.ts';
import { resolveActivityLocale } from '../core/strings/localeSupport.ts';
import { activityById, allActivityModules } from '../registry/activities.ts';
import { resolvedVisibilityFor } from '../registry/activityVisibility.ts';
import { ActivityRun } from './ActivityRun.tsx';
import './activityShell.css';
import { HOME_PATH, START_PATH } from '../app/paths.ts';
import { AREA_PATH } from './paths.ts';

const allDefinitions = allActivityModules.map((module) => module.definition);

/**
 * `/activity/$activityId`: one activity for the active profile. Without a ready profile it goes
 * to the start screen. An unknown activity goes to start. One hidden or restricted for the child
 * goes back to its area screen when that area still has open games, else to the home map.
 *
 * The React key deliberately omits the content band so growing past a ceiling continues the visit
 * in place without restarting.
 */
export default function ActivityRoute() {
  const params: Record<string, unknown> = useParams({ strict: false });
  const status = useSessionStatus();
  const band = useBand();
  const profile = useActiveProfile();
  const { settings } = useSettings();
  const { appLocale, translatedNamespaces } = useLocale();
  const activityId = typeof params.activityId === 'string' ? params.activityId : '';
  const definition = activityById(activityId);

  if (status === 'loading') return null;
  if (status !== 'ready' || profile === null || definition === undefined) return <Navigate to={START_PATH} replace />;
  const visibility = resolvedVisibilityFor(band, settings);
  if (!isActivityVisible(definition, visibility)) {
    const areaOpen = visibleActivitiesFor(allDefinitions, definition.area, visibility).length > 0;
    return <Navigate to={areaOpen ? AREA_PATH(definition.area) : HOME_PATH} replace />;
  }
  const lookBand = asLookBand(band);
  const activityLocale = resolveActivityLocale(appLocale, namespacesForActivity(definition), translatedNamespaces);
  // Keyed on child, activity, look band, and locale so another activity or child starts fresh,
  // while growing into a higher content band continues the visit in place.
  return (
    <ScopedLocale locale={activityLocale}>
      <ActivityRun
        key={`${profile.id}-${definition.id}-${lookBand}-${activityLocale}`}
        definition={definition}
        lookBand={lookBand}
      />
    </ScopedLocale>
  );
}
