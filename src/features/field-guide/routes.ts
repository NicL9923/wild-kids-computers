import { createRoute } from '@tanstack/react-router';
import { lazyScreen } from '../../app/lazyScreen.ts';
import { rootRoute, type FeatureRoutes } from '../../app/rootRoute.ts';
import { GUIDE_PATH } from './paths.ts';

export const routes: FeatureRoutes = [
  createRoute({
    getParentRoute: () => rootRoute,
    path: GUIDE_PATH,
    component: lazyScreen(() => import('./DesktopGuide.tsx')),
  }),
];
