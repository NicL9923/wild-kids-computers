/**
 * The starting files for free play. Names are short, plain, and neutral. Pictures name bundled
 * art by id; the screen maps each id in `SAMPLE_PICTURE_IDS` to an image.
 */
import { getActiveLocale } from '../../../core/strings/defineStrings.ts';
import { buildDesktop, note, picture, tune, type TreeSpec } from './build.ts';
import type { DesktopState } from './state.ts';

export const SAMPLE_PICTURE_IDS = ['sunflower', 'fox', 'sailboat', 'rainbow', 'butterfly', 'tractor'] as const;

const SAMPLE_FILES: TreeSpec = {
  Notes: {
    'Shopping list': note('apples\nbread\nmilk'),
    'Animal names': note('fox\nowl\nfrog'),
  },
  Pictures: {
    Sunflower: picture('sunflower'),
    Fox: picture('fox'),
    Boat: picture('sailboat'),
    Rainbow: picture('rainbow'),
  },
  Music: {
    'Up the hill': tune([
      [0, 0],
      [1, 1],
      [2, 2],
      [3, 3],
      [4, 4],
      [6, 2],
    ]),
    Raindrops: tune([
      [0, 4],
      [2, 3],
      [4, 4],
      [5, 1],
      [6, 3],
    ]),
  },
  Butterfly: picture('butterfly'),
  Tractor: picture('tractor'),
};

const SAMPLE_FILES_ES: TreeSpec = {
  Notes: {
    'Lista de compras': note('manzanas\npan\nleche'),
    'Nombres de animales': note('zorro\nbúho\nrana'),
  },
  Pictures: {
    Girasol: picture('sunflower'),
    Zorro: picture('fox'),
    Barco: picture('sailboat'),
    Arcoíris: picture('rainbow'),
  },
  Music: {
    'Cuesta arriba': tune([
      [0, 0],
      [1, 1],
      [2, 2],
      [3, 3],
      [4, 4],
      [6, 2],
    ]),
    Gotitas: tune([
      [0, 4],
      [2, 3],
      [4, 4],
      [5, 1],
      [6, 3],
    ]),
  },
  Mariposa: picture('butterfly'),
  Tractor: picture('tractor'),
};

/** The free-play desktop: the sample files in the active language and no windows open. */
export function sampleDesktop(): DesktopState {
  return buildDesktop({ files: getActiveLocale() === 'es' ? SAMPLE_FILES_ES : SAMPLE_FILES });
}
