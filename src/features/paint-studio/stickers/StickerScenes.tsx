import { Navigate, useSearch } from '@tanstack/react-router';
import { HOME_PATH, START_PATH } from '../../../app/paths.ts';
import { useActiveProfile, useSessionStatus, useSettings } from '../../../app/session/sessionHooks.ts';
import { parseStickerSceneSearch } from '../paths.ts';
import { StickerScenesScreen } from './StickerScenesScreen.tsx';
import '../paintStudio.css';
import './stickers.css';

/** Route entry for Sticker scenes. Guards session readiness before opening the scene. */
export default function StickerScenes() {
  const status = useSessionStatus();
  const active = useActiveProfile();
  const { settings } = useSettings();
  const search: unknown = useSearch({ strict: false });
  const { scene } = parseStickerSceneSearch(typeof search === 'object' && search !== null ? { ...search } : {});
  if (status === 'loading') return null;
  if (status !== 'ready') return <Navigate to={START_PATH} replace />;
  if (settings.hiddenModules.places.includes('paint-studio')) return <Navigate to={HOME_PATH} replace />;
  return <StickerScenesScreen key={`${active?.id ?? 'none'}:${scene ?? 'new'}`} initialSceneId={scene ?? null} />;
}
