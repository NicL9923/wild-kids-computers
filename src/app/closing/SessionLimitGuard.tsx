import { Navigate, useRouterState } from '@tanstack/react-router';
import { useState, type ReactNode } from 'react';
import { CLOSING_PATH, isOpenAfterSessionLimit } from '../paths.ts';
import { useActiveProfile, useSessionLength, useSessionStatus } from '../session/sessionHooks.ts';

/**
 * Keeps a child on the closing screen once the session length is used up. It checks each time a
 * child arrives on a screen: a change of screen or of child, once their settings and play time are
 * loaded. So the back button or a link cannot leave the closing screen, and a child who reaches
 * the limit on one screen sees the closing screen at the next one, never in the middle.
 *
 * It decides before the screen draws, so a child who is out of time sees and hears none of it.
 */
export function SessionLimitGuard({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  // The address moves on first: the outlet draws the old screen while the next one's code loads.
  const drawn = useRouterState({ select: (state) => state.matches.at(-1)?.pathname });
  const ready = useSessionStatus() === 'ready';
  const profileId = useActiveProfile()?.id;
  const { isLimitReached } = useSessionLength();
  const arrival = ready && !isOpenAfterSessionLimit(pathname) ? `${String(profileId)} ${pathname}` : null;
  // Asked once per arrival and kept, so later renders never cut a screen off.
  const [checked, setChecked] = useState<{ arrival: string | null; spent: boolean }>({ arrival: null, spent: false });
  // Still held back on the way to the closing screen, so the screen held back never flashes up.
  const onTheWay = checked.spent && pathname === CLOSING_PATH && drawn !== CLOSING_PATH;
  if (!onTheWay && checked.arrival !== arrival) {
    setChecked({ arrival, spent: arrival !== null && isLimitReached() });
  }
  return checked.spent ? <Navigate to={CLOSING_PATH} replace /> : children;
}
