import type { SpokenHandle } from '../../../core/strings/defineStrings.ts';
import type { EmojiId } from '../../../core/strings/shared/emoji.ts';
import { strings } from './strings.ts';

/**
 * Simple faint shape guides in the 1600 by 1000 canvas coordinate space. They sit on an overlay
 * layer above the painting, are never written into pixels, and are never saved or graded.
 */
export type GuideShape =
  | { readonly kind: 'circle'; readonly cx: number; readonly cy: number; readonly r: number }
  | { readonly kind: 'ellipse'; readonly cx: number; readonly cy: number; readonly rx: number; readonly ry: number }
  | {
      readonly kind: 'rect';
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
      readonly rx?: number;
    }
  | { readonly kind: 'polygon'; readonly points: string }
  | { readonly kind: 'path'; readonly d: string };

interface GuideStep {
  readonly prompt: SpokenHandle;
  readonly shapes: readonly GuideShape[];
}

export interface ShapeGuide {
  readonly id: 'cat' | 'house' | 'fish' | 'truck' | 'robot';
  readonly title: SpokenHandle;
  /** Optional bundled emoji. When omitted, the picker draws the finished guide itself. */
  readonly icon?: EmojiId;
  readonly steps: readonly GuideStep[];
}

export const SHAPE_GUIDES: readonly ShapeGuide[] = [
  {
    id: 'cat',
    title: strings.guideCat,
    icon: 'cat',
    steps: [
      { prompt: strings.catStep1, shapes: [{ kind: 'circle', cx: 800, cy: 360, r: 150 }] },
      {
        prompt: strings.catStep2,
        shapes: [
          { kind: 'polygon', points: '660,290 650,120 770,220' },
          { kind: 'polygon', points: '940,290 950,120 830,220' },
        ],
      },
      { prompt: strings.catStep3, shapes: [{ kind: 'ellipse', cx: 800, cy: 690, rx: 170, ry: 210 }] },
      {
        prompt: strings.catStep4,
        shapes: [
          { kind: 'path', d: 'M955 780 C1120 780 1160 650 1120 550' },
          { kind: 'circle', cx: 745, cy: 340, r: 16 },
          { kind: 'circle', cx: 855, cy: 340, r: 16 },
          { kind: 'polygon', points: '785,380 815,380 800,402' },
          { kind: 'path', d: 'M715 390 L610 375 M715 410 L610 420 M885 390 L990 375 M885 410 L990 420' },
        ],
      },
    ],
  },
  {
    id: 'house',
    title: strings.guideHouse,
    icon: 'house',
    steps: [
      { prompt: strings.houseStep1, shapes: [{ kind: 'rect', x: 580, y: 420, width: 440, height: 440, rx: 12 }] },
      { prompt: strings.houseStep2, shapes: [{ kind: 'polygon', points: '500,420 800,140 1100,420' }] },
      { prompt: strings.houseStep3, shapes: [{ kind: 'rect', x: 730, y: 630, width: 140, height: 230, rx: 12 }] },
      {
        prompt: strings.houseStep4,
        shapes: [
          { kind: 'rect', x: 610, y: 500, width: 100, height: 100, rx: 8 },
          { kind: 'rect', x: 890, y: 500, width: 100, height: 100, rx: 8 },
          { kind: 'rect', x: 925, y: 185, width: 80, height: 160, rx: 6 },
        ],
      },
    ],
  },
  {
    id: 'fish',
    title: strings.guideFish,
    icon: 'fish',
    steps: [
      { prompt: strings.fishStep1, shapes: [{ kind: 'ellipse', cx: 740, cy: 520, rx: 280, ry: 170 }] },
      { prompt: strings.fishStep2, shapes: [{ kind: 'polygon', points: '1010,520 1240,360 1240,680' }] },
      {
        prompt: strings.fishStep3,
        shapes: [
          { kind: 'polygon', points: '690,355 770,220 850,360' },
          { kind: 'polygon', points: '710,685 775,785 835,680' },
        ],
      },
      {
        prompt: strings.fishStep4,
        shapes: [
          { kind: 'circle', cx: 585, cy: 485, r: 28 },
          { kind: 'circle', cx: 390, cy: 410, r: 34 },
          { kind: 'circle', cx: 330, cy: 310, r: 22 },
          { kind: 'circle', cx: 400, cy: 230, r: 16 },
        ],
      },
    ],
  },
  {
    id: 'truck',
    title: strings.guideTruck,
    icon: 'truck',
    steps: [
      { prompt: strings.truckStep1, shapes: [{ kind: 'rect', x: 300, y: 310, width: 640, height: 390, rx: 16 }] },
      { prompt: strings.truckStep2, shapes: [{ kind: 'rect', x: 960, y: 420, width: 280, height: 280, rx: 16 }] },
      {
        prompt: strings.truckStep3,
        shapes: [
          { kind: 'circle', cx: 500, cy: 730, r: 95 },
          { kind: 'circle', cx: 1100, cy: 730, r: 95 },
        ],
      },
      { prompt: strings.truckStep4, shapes: [{ kind: 'rect', x: 1065, y: 465, width: 135, height: 105, rx: 10 }] },
    ],
  },
  {
    id: 'robot',
    title: strings.guideRobot,
    steps: [
      { prompt: strings.robotStep1, shapes: [{ kind: 'rect', x: 690, y: 180, width: 220, height: 220, rx: 24 }] },
      { prompt: strings.robotStep2, shapes: [{ kind: 'rect', x: 600, y: 430, width: 400, height: 300, rx: 24 }] },
      {
        prompt: strings.robotStep3,
        shapes: [
          { kind: 'rect', x: 460, y: 460, width: 110, height: 230, rx: 20 },
          { kind: 'rect', x: 1030, y: 460, width: 110, height: 230, rx: 20 },
          { kind: 'rect', x: 650, y: 760, width: 110, height: 150, rx: 20 },
          { kind: 'rect', x: 840, y: 760, width: 110, height: 150, rx: 20 },
        ],
      },
      {
        prompt: strings.robotStep4,
        shapes: [
          { kind: 'circle', cx: 750, cy: 280, r: 28 },
          { kind: 'circle', cx: 850, cy: 280, r: 28 },
          { kind: 'path', d: 'M800 180 L800 115' },
          { kind: 'circle', cx: 800, cy: 95, r: 24 },
        ],
      },
    ],
  },
];
