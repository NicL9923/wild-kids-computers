import { Navigate, useBlocker, useNavigate } from '@tanstack/react-router';
import { useRef } from 'react';
import { ACTIVITY_PATH } from '../../activityShell/paths.ts';
import { useSessionLimit } from '../../app/closing/useSessionLimit.ts';
import { HOME_PATH, START_PATH } from '../../app/paths.ts';
import { useActiveProfile, useSessionStatus } from '../../app/session/sessionHooks.ts';
import { buildPaintGuide } from '../../core/curriculum/paintGuides.ts';
import { openPaintStudioWith } from '../paint-studio/startingPicture.ts';
import { FieldGuide } from './FieldGuide.tsx';
import type { KeepColoring } from './useColoringKeeper.ts';

export default function DesktopGuide() {
  const profile = useActiveProfile();
  const status = useSessionStatus();
  const navigate = useNavigate();
  const { closeIfLimitReached } = useSessionLimit();
  const keep = useRef<KeepColoring | null>(null);
  // Every way out, the session limit and browser history too, waits for the gallery save.
  useBlocker({
    shouldBlockFn: async () => keep.current !== null && !(await keep.current()),
    enableBeforeUnload: false,
  });
  if (status === 'loading') return null;
  if (profile === null || status !== 'ready') return <Navigate to={START_PATH} replace />;
  return (
    <FieldGuide
      key={profile.id}
      profile={profile}
      keepRef={keep}
      exit={() => void navigate({ to: HOME_PATH })}
      openPaint={(guide) => void navigate({ to: openPaintStudioWith(buildPaintGuide(guide)) })}
      openActivity={(activityId) => void navigate({ to: ACTIVITY_PATH(activityId) })}
      closeIfLimitReached={closeIfLimitReached}
    />
  );
}
