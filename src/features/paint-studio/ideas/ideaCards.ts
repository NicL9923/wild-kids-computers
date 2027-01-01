import { visualBand, type Band } from '../../../core/bands.ts';
import type { SpokenHandle } from '../../../core/strings/defineStrings.ts';
import type { EmojiId } from '../../../core/strings/shared/emoji.ts';
import type { FillStyleId, StudioToolId } from '../studio/studioOptions.ts';
import { strings } from './strings.ts';

type IdeaAction =
  | {
      readonly kind: 'tool';
      readonly tool: StudioToolId;
      readonly tipId?: string;
      readonly mirror?: boolean;
      readonly fillStyleId?: FillStyleId;
    }
  | { readonly kind: 'stamp'; readonly stampId: EmojiId }
  | { readonly kind: 'effect'; readonly effectId: string }
  | { readonly kind: 'pages' }
  | { readonly kind: 'pickColor' }
  | { readonly kind: 'mixColor' };

export interface IdeaCard {
  readonly id: string;
  readonly band: Band;
  readonly text: SpokenHandle;
  readonly icon: EmojiId;
  readonly action: IdeaAction;
}

export const IDEA_CARDS: readonly IdeaCard[] = [
  // band-3-5
  {
    id: 'y-rain-dots',
    band: 'band-3-5',
    text: strings.yRainDots,
    icon: 'rain',
    action: { kind: 'tool', tool: 'brush', tipId: 'dotted' },
  },
  {
    id: 'y-fish-water',
    band: 'band-3-5',
    text: strings.yFishWater,
    icon: 'fish',
    action: { kind: 'stamp', stampId: 'fish' },
  },
  {
    id: 'y-rainbow-sky',
    band: 'band-3-5',
    text: strings.yRainbowSky,
    icon: 'rainbow',
    action: { kind: 'tool', tool: 'brush', tipId: 'rainbow' },
  },
  {
    id: 'y-crayon-sun',
    band: 'band-3-5',
    text: strings.yCrayonSun,
    icon: 'sun',
    action: { kind: 'tool', tool: 'brush', tipId: 'crayon' },
  },
  {
    id: 'y-flower-garden',
    band: 'band-3-5',
    text: strings.yFlowerGarden,
    icon: 'flower',
    action: { kind: 'stamp', stampId: 'flower' },
  },
  {
    id: 'y-magic-bubbles',
    band: 'band-3-5',
    text: strings.yMagicBubbles,
    icon: 'bubbles',
    action: { kind: 'effect', effectId: 'soapBubbles' },
  },
  {
    id: 'y-confetti-party',
    band: 'band-3-5',
    text: strings.yConfettiParty,
    icon: 'sparkles',
    action: { kind: 'effect', effectId: 'confetti' },
  },
  {
    id: 'y-mirror-surprise',
    band: 'band-3-5',
    text: strings.yMirrorSurprise,
    icon: 'butterfly',
    action: { kind: 'effect', effectId: 'mirror' },
  },
  {
    id: 'y-big-small-duck',
    band: 'band-3-5',
    text: strings.yBigSmallDuck,
    icon: 'duck',
    action: { kind: 'stamp', stampId: 'duck' },
  },
  { id: 'y-color-page', band: 'band-3-5', text: strings.yColorPage, icon: 'crayon', action: { kind: 'pages' } },

  // band-6-8
  {
    id: 'm-half-butterfly',
    band: 'band-6-8',
    text: strings.mHalfButterfly,
    icon: 'butterfly',
    action: { kind: 'tool', tool: 'brush', mirror: true },
  },
  {
    id: 'm-near-far-trees',
    band: 'band-6-8',
    text: strings.mNearFarTrees,
    icon: 'tree',
    action: { kind: 'stamp', stampId: 'tree' },
  },
  {
    id: 'm-pattern-sky',
    band: 'band-6-8',
    text: strings.mPatternSky,
    icon: 'paint-palette',
    action: { kind: 'tool', tool: 'fill', fillStyleId: 'stripes' },
  },
  {
    id: 'm-shape-house',
    band: 'band-6-8',
    text: strings.mShapeHouse,
    icon: 'house',
    action: { kind: 'tool', tool: 'shapes' },
  },
  {
    id: 'm-night-garden',
    band: 'band-6-8',
    text: strings.mNightGarden,
    icon: 'moon',
    action: { kind: 'tool', tool: 'brush', tipId: 'spray' },
  },
  {
    id: 'm-label-art',
    band: 'band-6-8',
    text: strings.mLabelArt,
    icon: 'pencil',
    action: { kind: 'tool', tool: 'text' },
  },
  {
    id: 'm-swirl-water',
    band: 'band-6-8',
    text: strings.mSwirlWater,
    icon: 'wave',
    action: { kind: 'effect', effectId: 'swirl' },
  },
  {
    id: 'm-turned-rocket',
    band: 'band-6-8',
    text: strings.mTurnedRocket,
    icon: 'rocket',
    action: { kind: 'stamp', stampId: 'rocket' },
  },
  {
    id: 'm-cozy-room',
    band: 'band-6-8',
    text: strings.mCozyRoom,
    icon: 'couch',
    action: { kind: 'stamp', stampId: 'couch' },
  },
  {
    id: 'm-rainbow-road',
    band: 'band-6-8',
    text: strings.mRainbowRoad,
    icon: 'car',
    action: { kind: 'tool', tool: 'brush', tipId: 'rainbow' },
  },

  // band-9-12
  {
    id: 'o-two-blues',
    band: 'band-9-12',
    text: strings.oTwoBlues,
    icon: 'water-drop',
    action: { kind: 'tool', tool: 'brush', tipId: 'soft' },
  },
  {
    id: 'o-pick-color',
    band: 'band-9-12',
    text: strings.oPickColor,
    icon: 'magnifying-glass',
    action: { kind: 'pickColor' },
  },
  {
    id: 'o-warm-sunset',
    band: 'band-9-12',
    text: strings.oWarmSunset,
    icon: 'sun-and-cloud',
    action: { kind: 'tool', tool: 'fill', fillStyleId: 'gradient' },
  },
  {
    id: 'o-ribbon-letter',
    band: 'band-9-12',
    text: strings.oRibbonLetter,
    icon: 'sparkles',
    action: { kind: 'tool', tool: 'brush', tipId: 'calligraphy' },
  },
  {
    id: 'o-mix-new-color',
    band: 'band-9-12',
    text: strings.oMixNewColor,
    icon: 'paint-palette',
    action: { kind: 'mixColor' },
  },
  {
    id: 'o-mirror-city',
    band: 'band-9-12',
    text: strings.oMirrorCity,
    icon: 'city',
    action: { kind: 'tool', tool: 'brush', mirror: true },
  },
  {
    id: 'o-zoom-details',
    band: 'band-9-12',
    text: strings.oZoomDetails,
    icon: 'eye',
    action: { kind: 'tool', tool: 'brush', tipId: 'round' },
  },
  {
    id: 'o-story-scene',
    band: 'band-9-12',
    text: strings.oStoryScene,
    icon: 'laptop',
    action: { kind: 'stamp', stampId: 'laptop' },
  },
  {
    id: 'o-layer-shapes',
    band: 'band-9-12',
    text: strings.oLayerShapes,
    icon: 'star',
    action: { kind: 'tool', tool: 'shapes' },
  },
  {
    id: 'o-weather-mix',
    band: 'band-9-12',
    text: strings.oWeatherMix,
    icon: 'storm',
    action: { kind: 'effect', effectId: 'confetti' },
  },
];

export function ideaCardsFor(band: Band): readonly IdeaCard[] {
  const target = visualBand(band);
  return IDEA_CARDS.filter((card) => card.band === target);
}
