import mask from '../../../../assets/coloring/family-at-table.png?no-inline';
import thumbnail from '../../../../assets/coloring/src/family-at-table.svg?no-inline';
import { defineColoringPage } from '../coloringPage.ts';
import { strings } from './strings.ts';

export default defineColoringPage({
  id: 'family-at-table',
  order: 224,
  title: strings.familyAtTable,
  bands: ['band-6-8', 'band-9-12'],
  mask,
  thumbnail,
  background: { x: 1599, y: 0 },
  regions: [
    { x: 280, y: 228 },
    { x: 887, y: 239 },
    { x: 1051, y: 239 },
    { x: 627, y: 248 },
    { x: 1283, y: 271 },
    { x: 314, y: 302 },
    { x: 629, y: 311 },
    { x: 968, y: 319 },
    { x: 1284, y: 336 },
    { x: 276, y: 354 },
    { x: 352, y: 354 },
    { x: 613, y: 530 },
    { x: 953, y: 530 },
    { x: 294, y: 533 },
    { x: 1268, y: 534 },
    { x: 157, y: 637 },
    { x: 237, y: 712 },
    { x: 387, y: 787 },
    { x: 1362, y: 712 },
  ],
});
