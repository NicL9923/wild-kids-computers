import { Outlet } from '@tanstack/react-router';
import { useEffect } from 'react';
import { CaptionLine } from './captions/CaptionLine.tsx';
import { PlayTracker } from './closing/PlayTracker.tsx';
import { SessionLimitGuard } from './closing/SessionLimitGuard.tsx';
import { LocaleProvider } from './i18n/LocaleProvider.tsx';
import { RouteLocaleScope } from './i18n/RouteLocaleScope.tsx';
import { QuitGuard } from './kiosk/QuitGuard.tsx';
import { OneButtonScanner } from './one-button/OneButtonScanner.tsx';
import { ParentGateProvider } from './parent-gate/ParentGate.tsx';
import { useSettings, useThemeSettings } from './session/sessionHooks.ts';
import { installExtraClickGuard } from './theme/extraClicks.ts';
import { ThemeRoot } from './theme/ThemeRoot.tsx';

export default function RootLayout() {
  // The active profile's band and settings, or the youngest band's defaults with no profile.
  const theme = useThemeSettings();
  const { settings } = useSettings();
  const ignoreExtraClicks = settings.ignoreExtraClicks;

  useEffect(() => {
    if (!ignoreExtraClicks) return undefined;
    return installExtraClickGuard(document);
  }, [ignoreExtraClicks]);

  return (
    <ThemeRoot settings={theme}>
      <LocaleProvider>
        <ParentGateProvider>
          <QuitGuard>
            <PlayTracker />
            <OneButtonScanner />
            <SessionLimitGuard>
              <RouteLocaleScope>
                <Outlet />
              </RouteLocaleScope>
            </SessionLimitGuard>
            <CaptionLine />
          </QuitGuard>
        </ParentGateProvider>
      </LocaleProvider>
    </ThemeRoot>
  );
}
