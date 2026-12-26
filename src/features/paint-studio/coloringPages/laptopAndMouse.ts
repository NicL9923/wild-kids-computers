import mask from '../../../../assets/coloring/laptop-and-mouse.png?no-inline';
import thumbnail from '../../../../assets/coloring/src/laptop-and-mouse.svg?no-inline';
import { defineColoringPage } from '../coloringPage.ts';
import { strings } from './strings.ts';

export default defineColoringPage({
  id: 'laptop-and-mouse',
  order: 222,
  title: strings.laptopAndMouse,
  bands: ['band-6-8', 'band-9-12'],
  mask,
  thumbnail,
  background: { x: 1599, y: 0 },
  regions: [
    { x: 1005, y: 610 },
    { x: 696, y: 252 },
    { x: 429, y: 339 },
    { x: 619, y: 370 },
    { x: 832, y: 342 },
    { x: 1139, y: 648 },
    { x: 367, y: 502 },
    { x: 1275, y: 631 },
    { x: 1389, y: 631 },
    { x: 171, y: 809 },
    { x: 1329, y: 769 },
    { x: 261, y: 711 },
    { x: 238, y: 775 },
    { x: 524, y: 829 },
  ],
});
