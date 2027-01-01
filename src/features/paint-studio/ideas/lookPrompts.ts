import { visualBand, type Band, type VisualBand } from '../../../core/bands.ts';
import type { SpokenHandle } from '../../../core/strings/defineStrings.ts';
import type { EmojiId } from '../../../core/strings/shared/emoji.ts';
import { strings as lookStrings } from '../look/strings.ts';

export interface LookOption {
  readonly id: string;
  readonly icon: EmojiId;
  readonly label: SpokenHandle;
  readonly reply: SpokenHandle;
}

export interface LookPrompt {
  readonly id: string;
  readonly prompt: SpokenHandle;
  readonly options: readonly LookOption[];
}

const SHARED_PROMPTS: readonly LookPrompt[] = [
  {
    id: 'see-first',
    prompt: lookStrings.promptSeeFirst,
    options: [
      { id: 'colors', icon: 'paint-palette', label: lookStrings.seeColors, reply: lookStrings.seeColorsReply },
      { id: 'shapes', icon: 'sun', label: lookStrings.seeShapes, reply: lookStrings.seeShapesReply },
      { id: 'story', icon: 'fox', label: lookStrings.seeStory, reply: lookStrings.seeStoryReply },
      { id: 'details', icon: 'magnifying-glass', label: lookStrings.seeDetails, reply: lookStrings.seeDetailsReply },
    ],
  },
  {
    id: 'change-one',
    prompt: lookStrings.promptChangeOne,
    options: [
      { id: 'details', icon: 'sparkles', label: lookStrings.changeDetails, reply: lookStrings.changeDetailsReply },
      { id: 'colors', icon: 'rainbow', label: lookStrings.changeColors, reply: lookStrings.changeColorsReply },
      {
        id: 'background',
        icon: 'mountain',
        label: lookStrings.changeBackground,
        reply: lookStrings.changeBackgroundReply,
      },
      { id: 'keep', icon: 'heart', label: lookStrings.changeKeep, reply: lookStrings.changeKeepReply },
    ],
  },
];

const BAND_PROMPTS: Readonly<Record<VisualBand, readonly LookPrompt[]>> = {
  'band-3-5': [
    {
      id: 'young-color',
      prompt: lookStrings.promptYoungColor,
      options: [
        { id: 'bright', icon: 'sun', label: lookStrings.youngBright, reply: lookStrings.youngBrightReply },
        { id: 'dark', icon: 'moon', label: lookStrings.youngDark, reply: lookStrings.youngDarkReply },
        { id: 'many', icon: 'rainbow', label: lookStrings.youngMany, reply: lookStrings.youngManyReply },
        { id: 'soft', icon: 'cloud', label: lookStrings.youngSoft, reply: lookStrings.youngSoftReply },
      ],
    },
    {
      id: 'young-action',
      prompt: lookStrings.promptYoungAction,
      options: [
        { id: 'moving', icon: 'wind', label: lookStrings.youngMoving, reply: lookStrings.youngMovingReply },
        { id: 'playing', icon: 'balloon', label: lookStrings.youngPlaying, reply: lookStrings.youngPlayingReply },
        { id: 'calm', icon: 'leaf', label: lookStrings.youngCalm, reply: lookStrings.youngCalmReply },
        { id: 'surprise', icon: 'sparkles', label: lookStrings.youngSurprise, reply: lookStrings.youngSurpriseReply },
      ],
    },
  ],
  'band-6-8': [
    {
      id: 'mid-mood',
      prompt: lookStrings.promptMidMood,
      options: [
        { id: 'cheerful', icon: 'sun', label: lookStrings.midCheerful, reply: lookStrings.midCheerfulReply },
        { id: 'calm', icon: 'wave', label: lookStrings.midCalm, reply: lookStrings.midCalmReply },
        { id: 'exciting', icon: 'lightning', label: lookStrings.midExciting, reply: lookStrings.midExcitingReply },
        {
          id: 'curious',
          icon: 'magnifying-glass',
          label: lookStrings.midCurious,
          reply: lookStrings.midCuriousReply,
        },
      ],
    },
    {
      id: 'mid-care',
      prompt: lookStrings.promptMidCare,
      options: [
        { id: 'shape', icon: 'house', label: lookStrings.midShape, reply: lookStrings.midShapeReply },
        { id: 'color', icon: 'paint-palette', label: lookStrings.midColor, reply: lookStrings.midColorReply },
        { id: 'place', icon: 'tree', label: lookStrings.midPlace, reply: lookStrings.midPlaceReply },
        { id: 'lines', icon: 'pencil', label: lookStrings.midLines, reply: lookStrings.midLinesReply },
      ],
    },
  ],
  'band-9-12': [
    {
      id: 'old-eye',
      prompt: lookStrings.promptOldEye,
      options: [
        { id: 'center', icon: 'eye', label: lookStrings.oldCenter, reply: lookStrings.oldCenterReply },
        { id: 'bright', icon: 'sun', label: lookStrings.oldBright, reply: lookStrings.oldBrightReply },
        { id: 'big', icon: 'mountain', label: lookStrings.oldBig, reply: lookStrings.oldBigReply },
        { id: 'whole', icon: 'map', label: lookStrings.oldWhole, reply: lookStrings.oldWholeReply },
      ],
    },
    {
      id: 'old-version',
      prompt: lookStrings.promptOldVersion,
      options: [
        { id: 'shade', icon: 'sun-and-cloud', label: lookStrings.oldShade, reply: lookStrings.oldShadeReply },
        { id: 'depth', icon: 'pine-tree', label: lookStrings.oldDepth, reply: lookStrings.oldDepthReply },
        { id: 'palette', icon: 'paint-palette', label: lookStrings.oldPalette, reply: lookStrings.oldPaletteReply },
        { id: 'zoom', icon: 'magnifying-glass', label: lookStrings.oldZoom, reply: lookStrings.oldZoomReply },
      ],
    },
  ],
};

/** Reflection prompts for looking closely at your own picture, tailored by age band. */
export function lookPromptsFor(band: Band): readonly LookPrompt[] {
  return [...SHARED_PROMPTS, ...BAND_PROMPTS[visualBand(band)]];
}
