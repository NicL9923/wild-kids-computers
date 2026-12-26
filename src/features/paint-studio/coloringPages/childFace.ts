import mask from '../../../../assets/coloring/child-face.png?no-inline';
import thumbnail from '../../../../assets/coloring/src/child-face.svg?no-inline';
import { defineColoringPage } from '../coloringPage.ts';
import { strings } from './strings.ts';

export default defineColoringPage({
  id: 'child-face',
  order: 102,
  title: strings.childFace,
  bands: ['band-3-5', 'band-6-8'],
  mask,
  thumbnail,
  background: { x: 0, y: 0 },
  regions: [
    { x: 1022, y: 202 },
    { x: 797, y: 355 },
    { x: 513, y: 519 },
    { x: 1086, y: 519 },
    { x: 759, y: 839 },
  ],
});
