import { Navigate, useSearch } from '@tanstack/react-router';
import { HOME_PATH, START_PATH } from '../../app/paths.ts';
import { useActiveProfile, useSessionStatus, useSettings } from '../../app/session/sessionHooks.ts';
import { parseStudioSearch } from './paths.ts';
import { PaintStudioScreen } from './studio/PaintStudioScreen.tsx';
import './paintStudio.css';

/**
 * The paint studio route. Pictures belong to a profile, so without a ready profile it goes back
 * to the start screen. Opening another gallery picture starts the screen afresh.
 */
export default function PaintStudio() {
  const status = useSessionStatus();
  const profile = useActiveProfile();
  const { settings } = useSettings();
  const search = parseStudioSearch(useSearch({ strict: false }));
  if (status === 'loading') return null;
  if (status !== 'ready' || profile === null) return <Navigate to={START_PATH} replace />;
  if (settings.hiddenModules.places.includes('paint-studio')) return <Navigate to={HOME_PATH} replace />;
  return <PaintStudioScreen key={`${profile.id}/${search.picture ?? ''}`} pictureId={search.picture ?? null} />;
}
