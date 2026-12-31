import { createRoute } from '@tanstack/react-router';
import { lazyScreen } from '../../app/lazyScreen.ts';
import { rootRoute, type FeatureRoutes } from '../../app/rootRoute.ts';
import { GUIDE_LESSON_ROUTE, GUIDE_PATH, GUIDE_TOPIC_ROUTE } from './paths.ts';

const DesktopGuide = lazyScreen(() => import('./DesktopGuide.tsx'));

export const routes: FeatureRoutes = [
  createRoute({
    getParentRoute: () => rootRoute,
    path: GUIDE_PATH,
    component: DesktopGuide,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: GUIDE_TOPIC_ROUTE,
    component: DesktopGuide,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: GUIDE_LESSON_ROUTE,
    component: DesktopGuide,
  }),
];
