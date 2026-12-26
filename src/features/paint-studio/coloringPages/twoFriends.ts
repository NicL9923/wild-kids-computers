import mask from '../../../../assets/coloring/two-friends.png?no-inline';
import thumbnail from '../../../../assets/coloring/src/two-friends.svg?no-inline';
import { defineColoringPage } from '../coloringPage.ts';
import { strings } from './strings.ts';

export default defineColoringPage({
  id: 'two-friends',
  order: 106,
  title: strings.twoFriends,
  bands: ['band-3-5', 'band-6-8'],
  mask,
  thumbnail,
  background: { x: 1599, y: 0 },
  regions: [
    { x: 475, y: 164 },
    { x: 1029, y: 209 },
    { x: 495, y: 358 },
    { x: 1105, y: 358 },
    { x: 476, y: 774 },
    { x: 1086, y: 774 },
  ],
});
