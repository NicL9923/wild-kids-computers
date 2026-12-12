import computerSkills from '../../../assets/art/home/computer-skills.svg';
import earlyLearning from '../../../assets/art/home/early-learning.svg';
import myBody from '../../../assets/art/home/my-body.svg';
import paintStudio from '../../../assets/art/home/paint-studio.svg';
import robotPainter from '../../../assets/art/home/robot-painter.svg';
import toyDesktop from '../../../assets/art/home/toy-desktop.svg';

/**
 * The six places on the home map, one per area. `left` and `top` place each picture in the
 * 1600 by 1000 layout area of assets/art/home/meadow.svg, as fractions, so the footpath in the
 * meadow meets each place. Every place is 300 units wide (`HOME_PLACE_WIDTH`), which is at least
 * twice the youngest band's smallest target at a 1024 by 640 window.
 *
 * HOME_PLACE_IDS is the tab order: the top row left to right, then the bottom row, so focus reads
 * across the picture.
 */
export const HOME_PLACE_WIDTH = 0.1875;

export const HOME_PLACE_IDS = [
  'paint-studio',
  'early-learning',
  'toy-desktop',
  'computer-skills',
  'my-body',
  'robot-painter',
] as const;

export type HomePlaceId = (typeof HOME_PLACE_IDS)[number];

interface HomePlace {
  picture: string;
  left: number;
  top: number;
}

export const HOME_PLACES: Record<HomePlaceId, HomePlace> = {
  'paint-studio': { picture: paintStudio, left: 0.109_375, top: 0.16 },
  'early-learning': { picture: earlyLearning, left: 0.406_25, top: 0.16 },
  'toy-desktop': { picture: toyDesktop, left: 0.703_125, top: 0.16 },
  'computer-skills': { picture: computerSkills, left: 0.109_375, top: 0.54 },
  'my-body': { picture: myBody, left: 0.406_25, top: 0.54 },
  'robot-painter': { picture: robotPainter, left: 0.703_125, top: 0.54 },
};

/** The picture of an area, for an area screen or a tile. */
export function areaPicture(id: HomePlaceId): string {
  return HOME_PLACES[id].picture;
}
