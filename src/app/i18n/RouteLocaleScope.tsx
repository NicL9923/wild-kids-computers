import { useRouterState } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { ACTIVITY_ROUTE_PREFIX, AREA_ROUTE_PREFIX } from '../../activityShell/paths.ts';
import { GUIDE_PATH } from '../../features/field-guide/paths.ts';
import {
  PAINT_BOOK_PATH,
  PAINT_GALLERY_PATH,
  PAINT_MOVING_PICTURES_PATH,
  PAINT_STICKERS_PATH,
  PAINT_STUDIO_PATH,
} from '../../features/paint-studio/paths.ts';
import { PARENT_CORNER_PATH, START_PATH } from '../paths.ts';
import { useBand } from '../session/sessionHooks.ts';
import { ScopedLocale, useLocale, usePlaceLocale } from './LocaleProvider.tsx';

const PAINT_PATHS = new Set<string>([
  PAINT_STUDIO_PATH,
  PAINT_GALLERY_PATH,
  PAINT_MOVING_PICTURES_PATH,
  PAINT_BOOK_PATH,
  PAINT_STICKERS_PATH,
]);

/**
 * Forces standalone routes that are not yet fully translated (Paint studio and Field guide) to
 * run completely in English inside a Spanish app, without modifying those features' route files.
 * Also keys non-start routes by `appLocale` so switching language rebuilds the active screen.
 */
export function RouteLocaleScope({ children }: { children: ReactNode }) {
  // Read the committed match pathname so the scope never disagrees with the component `<Outlet />`
  // is currently rendering during a navigation transition.
  const pathname = useRouterState({
    select: (state) => state.matches.at(-1)?.pathname ?? state.location.pathname,
  });
  const band = useBand();
  const { appLocale } = useLocale();
  const paintLocale = usePlaceLocale('paint-studio', band);
  const guideLocale = usePlaceLocale('field-guide', band);

  if (PAINT_PATHS.has(pathname)) {
    return <ScopedLocale locale={paintLocale}>{children}</ScopedLocale>;
  }
  if (pathname === GUIDE_PATH) {
    return <ScopedLocale locale={guideLocale}>{children}</ScopedLocale>;
  }
  // Keep StartScreen (FirstLaunch) and ParentCornerRoute mounted across language switches so setup
  // does not jump back to step 0 and the parent gate does not re-open.
  if (pathname === START_PATH || pathname === PARENT_CORNER_PATH) {
    return <ScopedLocale locale={appLocale}>{children}</ScopedLocale>;
  }
  // AreaScreen and ActivityRoute wrap themselves in ScopedLocale with the area or activity locale.
  if (pathname.startsWith(AREA_ROUTE_PREFIX) || pathname.startsWith(ACTIVITY_ROUTE_PREFIX)) {
    return (
      <div key={appLocale} style={{ display: 'contents' }}>
        {children}
      </div>
    );
  }
  return (
    <ScopedLocale locale={appLocale}>
      <div key={appLocale} style={{ display: 'contents' }}>
        {children}
      </div>
    </ScopedLocale>
  );
}
