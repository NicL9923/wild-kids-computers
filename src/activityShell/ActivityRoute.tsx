import { Navigate, useParams } from '@tanstack/react-router';
import { namespacesForActivity, ScopedLocale, useLocale } from '../app/i18n/LocaleProvider.tsx';
import { useActiveProfile, useBand, useSessionStatus, useSettings } from '../app/session/sessionHooks.ts';
import { isActivityVisible, nearestServedBand } from '../core/activityKit/visibility.ts';
import { asContentBand, asLookBand } from '../core/bands.ts';
import { resolveActivityLocale } from '../core/strings/localeSupport.ts';
import { activityById } from '../registry/activities.ts';
import { resolvedVisibilityFor } from '../registry/activityVisibility.ts';
import { ActivityRun } from './ActivityRun.tsx';
import './activityShell.css';
import { START_PATH } from '../app/paths.ts';
import { AREA_PATH } from './paths.ts';

/**
 * `/activity/$activityId`: one activity for the active profile. Without a ready profile it goes
 * to the start screen. An unknown activity, or one hidden from the child, goes to its area screen
 * or the start. An activity opened from another band runs level content at its nearest served
 * band while keeping the child's own band for look and target size.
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
  if (!isActivityVisible(definition, resolvedVisibilityFor(band, settings))) {
    return <Navigate to={AREA_PATH(definition.area)} replace />;
  }
  const lookBand = asLookBand(band);
  const contentBand = asContentBand(nearestServedBand(definition.bands, band));
  const activityLocale = resolveActivityLocale(appLocale, namespacesForActivity(definition), translatedNamespaces);
  // Keyed so that another activity or another child starts a fresh visit with a fresh seed, and
  // nothing one child has on screen carries over to the next.
  return (
    <ScopedLocale locale={activityLocale}>
      <ActivityRun
        key={`${profile.id}-${definition.id}-${lookBand}-${contentBand}-${activityLocale}`}
        definition={definition}
        lookBand={lookBand}
        contentBand={contentBand}
      />
    </ScopedLocale>
  );
}
