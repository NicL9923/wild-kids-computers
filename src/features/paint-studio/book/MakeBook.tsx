import { Navigate, useSearch } from '@tanstack/react-router';
import { useActiveProfile, useSessionStatus } from '../../../app/session/sessionHooks.ts';
import { parseBookSearch } from '../paths.ts';
import { MakeBookScreen } from './MakeBookScreen.tsx';
import '../paintStudio.css';
import './book.css';

/** Route entry for Make a book. Guards session readiness before opening the editor. */
export default function MakeBook() {
  const status = useSessionStatus();
  const active = useActiveProfile();
  const search: unknown = useSearch({ strict: false });
  const { book } = parseBookSearch(typeof search === 'object' && search !== null ? { ...search } : {});
  if (status === 'loading') return null;
  if (status !== 'ready') return <Navigate to='/' replace />;
  return <MakeBookScreen key={`${active?.id ?? 'none'}:${book ?? 'new'}`} initialBookId={book ?? null} />;
}
