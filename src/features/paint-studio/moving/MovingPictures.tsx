import { Navigate, useSearch } from '@tanstack/react-router';
import { HOME_PATH, START_PATH } from '../../../app/paths.ts';
import { useActiveProfile, useSessionStatus, useSettings } from '../../../app/session/sessionHooks.ts';
import { parseMovingSearch } from '../paths.ts';
import { MovingPicturesScreen } from './MovingPicturesScreen.tsx';
import '../paintStudio.css';
import './movingPictures.css';

/** Route entry for Moving pictures. Guards session readiness before opening the editor. */
export default function MovingPictures() {
  const status = useSessionStatus();
  const active = useActiveProfile();
  const { settings } = useSettings();
  const search: unknown = useSearch({ strict: false });
  const { movie } = parseMovingSearch(typeof search === 'object' && search !== null ? { ...search } : {});
  if (status === 'loading') return null;
  if (status !== 'ready') return <Navigate to={START_PATH} replace />;
  if (settings.hiddenModules.places.includes('paint-studio')) return <Navigate to={HOME_PATH} replace />;
  return <MovingPicturesScreen key={`${active?.id ?? 'none'}:${movie ?? 'new'}`} initialMovieId={movie ?? null} />;
}
