import { createRoute } from '@tanstack/react-router';
import { lazyScreen } from '../../app/lazyScreen.ts';
import { rootRoute, type FeatureRoutes } from '../../app/rootRoute.ts';
import {
  PAINT_BOOK_PATH,
  PAINT_GALLERY_PATH,
  PAINT_MOVING_PICTURES_PATH,
  PAINT_STICKERS_PATH,
  PAINT_STUDIO_PATH,
  parseBookSearch,
  parseMovingSearch,
  parseStickerSceneSearch,
  parseStudioSearch,
} from './paths.ts';

export const routes: FeatureRoutes = [
  createRoute({
    getParentRoute: () => rootRoute,
    path: PAINT_STUDIO_PATH,
    validateSearch: parseStudioSearch,
    component: lazyScreen(() => import('./PaintStudio.tsx')),
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: PAINT_GALLERY_PATH,
    component: lazyScreen(() => import('./gallery/PaintGallery.tsx')),
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: PAINT_MOVING_PICTURES_PATH,
    validateSearch: parseMovingSearch,
    component: lazyScreen(() => import('./moving/MovingPictures.tsx')),
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: PAINT_BOOK_PATH,
    validateSearch: parseBookSearch,
    component: lazyScreen(() => import('./book/MakeBook.tsx')),
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: PAINT_STICKERS_PATH,
    validateSearch: parseStickerSceneSearch,
    component: lazyScreen(() => import('./stickers/StickerScenes.tsx')),
  }),
];
