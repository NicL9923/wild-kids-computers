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
  background: { x: 0, y: 0 },
  regions: [
    { x: 1369, y: 169 },
    { x: 1107, y: 216 },
    { x: 274, y: 333 },
    { x: 616, y: 266 },
    { x: 1114, y: 275 },
    { x: 1384, y: 348 },
    { x: 1081, y: 321 },
    { x: 1147, y: 321 },
    { x: 471, y: 354 },
    { x: 609, y: 482 },
    { x: 1114, y: 556 },
    { x: 738, y: 481 },
    { x: 274, y: 499 },
    { x: 587, y: 612 },
    { x: 614, y: 704 },
    { x: 789, y: 720 },
    { x: 1066, y: 708 },
    { x: 1114, y: 699 },
    { x: 1162, y: 708 },
    { x: 834, y: 794 },
  ],
});
