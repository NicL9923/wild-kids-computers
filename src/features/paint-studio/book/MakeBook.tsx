import { Navigate, useSearch } from '@tanstack/react-router';
import { HOME_PATH, START_PATH } from '../../../app/paths.ts';
import { useActiveProfile, useSessionStatus, useSettings } from '../../../app/session/sessionHooks.ts';
import { parseBookSearch } from '../paths.ts';
import { MakeBookScreen } from './MakeBookScreen.tsx';
import '../paintStudio.css';
import './book.css';

/** Route entry for Make a book. Guards session readiness before opening the editor. */
export default function MakeBook() {
  const status = useSessionStatus();
  const active = useActiveProfile();
  const { settings } = useSettings();
  const search: unknown = useSearch({ strict: false });
  const { book } = parseBookSearch(typeof search === 'object' && search !== null ? { ...search } : {});
  if (status === 'loading') return null;
  if (status !== 'ready') return <Navigate to={START_PATH} replace />;
  if (settings.hiddenModules.places.includes('paint-studio')) return <Navigate to={HOME_PATH} replace />;
  return <MakeBookScreen key={`${active?.id ?? 'none'}:${book ?? 'new'}`} initialBookId={book ?? null} />;
}
