import mask from '../../../../assets/coloring/park-friends.png?no-inline';
import thumbnail from '../../../../assets/coloring/src/park-friends.svg?no-inline';
import { defineColoringPage } from '../coloringPage.ts';
import { strings } from './strings.ts';

export default defineColoringPage({
  id: 'park-friends',
  order: 226,
  title: strings.parkFriends,
  bands: ['band-6-8', 'band-9-12'],
  mask,
  thumbnail,
  background: { x: 846, y: 0 },
  regions: [
    { x: 1389, y: 154 },
    { x: 562, y: 198 },
    { x: 1116, y: 205 },
    { x: 214, y: 342 },
    { x: 548, y: 293 },
    { x: 1124, y: 268 },
    { x: 1369, y: 327 },
    { x: 1093, y: 311 },
    { x: 1155, y: 311 },
    { x: 571, y: 447 },
    { x: 1126, y: 560 },
    { x: 666, y: 465 },
    { x: 988, y: 541 },
    { x: 214, y: 494 },
    { x: 436, y: 749 },
    { x: 1070, y: 701 },
    { x: 1124, y: 701 },
    { x: 1178, y: 701 },
    { x: 514, y: 726 },
    { x: 763, y: 805 },
  ],
});
