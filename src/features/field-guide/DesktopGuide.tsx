import { Navigate, useNavigate } from '@tanstack/react-router';
import { useSessionLimit } from '../../app/closing/useSessionLimit.ts';
import { HOME_PATH, START_PATH } from '../../app/paths.ts';
import { useActiveProfile, useSessionStatus } from '../../app/session/sessionHooks.ts';
import { FieldGuide } from './FieldGuide.tsx';

export default function DesktopGuide() {
  const profile = useActiveProfile();
  const status = useSessionStatus();
  const navigate = useNavigate();
  const { closeIfLimitReached } = useSessionLimit();
  if (status === 'loading') return null;
  if (profile === null || status !== 'ready') return <Navigate to={START_PATH} replace />;
  return (
    <FieldGuide
      key={profile.id}
      profile={profile}
      exit={() => void navigate({ to: HOME_PATH })}
      closeIfLimitReached={closeIfLimitReached}
    />
  );
}
