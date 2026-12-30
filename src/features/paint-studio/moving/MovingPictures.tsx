import { Navigate, useSearch } from '@tanstack/react-router';
import { useActiveProfile, useSessionStatus } from '../../../app/session/sessionHooks.ts';
import { parseMovingSearch } from '../paths.ts';
import { MovingPicturesScreen } from './MovingPicturesScreen.tsx';
import '../paintStudio.css';
import './movingPictures.css';

/** Route entry for Moving pictures. Guards session readiness before opening the editor. */
export default function MovingPictures() {
  const status = useSessionStatus();
  const active = useActiveProfile();
  const search: unknown = useSearch({ strict: false });
  const { movie } = parseMovingSearch(typeof search === 'object' && search !== null ? { ...search } : {});
  if (status === 'loading') return null;
  if (status !== 'ready') return <Navigate to='/' replace />;
  return <MovingPicturesScreen key={`${active?.id ?? 'none'}:${movie ?? 'new'}`} initialMovieId={movie ?? null} />;
}
