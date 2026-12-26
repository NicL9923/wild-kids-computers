import mask from '../../../../assets/coloring/house.png?no-inline';
import thumbnail from '../../../../assets/coloring/src/house.svg?no-inline';
import { defineColoringPage } from '../coloringPage.ts';
import { strings } from './strings.ts';

export default defineColoringPage({
  id: 'house',
  order: 104,
  title: strings.house,
  bands: ['band-3-5', 'band-6-8'],
  mask,
  thumbnail,
  background: { x: 0, y: 0 },
  regions: [
    { x: 799, y: 294 },
    { x: 1044, y: 189 },
    { x: 552, y: 772 },
    { x: 574, y: 584 },
    { x: 1024, y: 584 },
    { x: 783, y: 688 },
  ],
});
