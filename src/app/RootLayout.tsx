import { Outlet } from '@tanstack/react-router';
import { CaptionLine } from './captions/CaptionLine.tsx';
import { PlayTracker } from './closing/PlayTracker.tsx';
import { SessionLimitGuard } from './closing/SessionLimitGuard.tsx';
import { QuitGuard } from './kiosk/QuitGuard.tsx';
import { ParentGateProvider } from './parent-gate/ParentGate.tsx';
import { useThemeSettings } from './session/sessionHooks.ts';
import { ThemeRoot } from './theme/ThemeRoot.tsx';

export default function RootLayout() {
  // The active profile's band and settings, or the youngest band's defaults with no profile.
  const theme = useThemeSettings();
  return (
    <ThemeRoot settings={theme}>
      <ParentGateProvider>
        <QuitGuard>
          <PlayTracker />
          <SessionLimitGuard>
            <Outlet />
          </SessionLimitGuard>
          <CaptionLine />
        </QuitGuard>
      </ParentGateProvider>
    </ThemeRoot>
  );
}
