import { defineStrings } from '../../../core/strings/defineStrings.ts';

/**
 * Spoken strings for paint studio idea cards and step-by-step shape guides.
 * Everything stays playful, plain, and pressure-free. Nothing is checked or graded.
 */
export const strings = defineStrings('paint-ideas', {
  openButton: { text: 'Ideas' },
  panelTitle: { text: 'Painting ideas' },
  ideasTab: { text: 'Idea cards' },
  shapesTab: { text: 'Draw with shapes' },
  tryIt: { text: 'Try it' },
  anotherIdea: { text: 'Another idea' },
  nextStep: { text: 'Next step' },
  previousStep: { text: 'Step before' },
  doneGuide: { text: 'Done' },
  chooseGuide: { text: 'Pick a picture to draw with shapes.' },

  // band-3-5 ideas (10)
  yRainDots: { text: 'Can you make rain with the dots brush?' },
  yFishWater: { text: 'Stamp a fish. Paint the water.' },
  yRainbowSky: { text: 'Paint a big rainbow across the sky.' },
  yCrayonSun: { text: 'Draw a bright sun with the crayon.' },
  yFlowerGarden: { text: 'Stamp a garden full of flowers.' },
  yMagicBubbles: { text: 'Paint soap bubbles floating in the air.' },
  yConfettiParty: { text: 'Add confetti all over your picture.' },
  yMirrorSurprise: { text: 'Try the mirror effect on your painting.' },
  yBigSmallDuck: { text: 'Stamp a big duck and a small duck.' },
  yColorPage: { text: 'Open a coloring page and fill it with color.' },

  // band-6-8 ideas (10)
  mHalfButterfly: { text: 'Draw half a butterfly with mirror drawing.' },
  mNearFarTrees: { text: 'Put a big tree in front and a small tree far away.' },
  mPatternSky: { text: 'Try a striped or dotted fill inside a shape.' },
  mShapeHouse: { text: 'Make a house using a square and a triangle.' },
  mNightGarden: { text: 'Spray stars across a dark night sky.', allow: ['star'] },
  mLabelArt: { text: 'Add your name or a title with the letters tool.' },
  mSwirlWater: { text: 'Swirl blue and green paint like ocean waves.' },
  mTurnedRocket: { text: 'Turn a rocket stamp so it flies up.' },
  mCozyRoom: { text: 'Stamp furniture to make your own room.' },
  mRainbowRoad: { text: 'Paint a rainbow road and stamp a car on it.' },

  // band-9-12 ideas (10)
  oTwoBlues: { text: 'Use only light and dark blue.' },
  oPickColor: { text: 'Pick a color out of your picture and use it again.' },
  oWarmSunset: { text: 'Make a sunset with separate orange, pink, and yellow fade fills.' },
  oRibbonLetter: { text: 'Write a big letter with the ribbon pen.' },
  oMixNewColor: { text: 'Mix a color you do not see on the palette.' },
  oMirrorCity: { text: 'Draw a city skyline with mirror drawing.' },
  oZoomDetails: { text: 'Zoom in to add tiny details to your art.' },
  oStoryScene: { text: 'Build a scene with computer and home stamps.' },
  oLayerShapes: { text: 'Layer outline shapes over filled shapes.' },
  oWeatherMix: { text: 'Try two paint effects together for a storm scene.' },

  // Shape guide titles and steps
  guideCat: { text: 'Cat' },
  catStep1: { text: 'Start with a big circle for the head.' },
  catStep2: { text: 'Add two triangle ears on top.' },
  catStep3: { text: 'Draw a big oval underneath for the body.' },
  catStep4: { text: 'Add a tail, eyes, and whiskers.' },

  guideHouse: { text: 'House' },
  houseStep1: { text: 'Draw a big square for the house.' },
  houseStep2: { text: 'Put a triangle roof on top.' },
  houseStep3: { text: 'Add a tall door in the middle.' },
  houseStep4: { text: 'Add two square windows and a chimney.' },

  guideFish: { text: 'Fish' },
  fishStep1: { text: 'Draw a big oval for the body.' },
  fishStep2: { text: 'Add a triangle tail on the back.' },
  fishStep3: { text: 'Put a small fin on top and bottom.' },
  fishStep4: { text: 'Add an eye and some round bubbles.' },

  guideTruck: { text: 'Truck' },
  truckStep1: { text: 'Draw a long rectangle for the back.' },
  truckStep2: { text: 'Add a smaller square in front for the cab.' },
  truckStep3: { text: 'Put two round wheels underneath.' },
  truckStep4: { text: 'Add a window on the cab.' },

  guideRobot: { text: 'Robot' },
  robotStep1: { text: 'Draw a square for the robot head.' },
  robotStep2: { text: 'Add a big rectangle for the body.' },
  robotStep3: { text: 'Add two rectangle arms and two legs.' },
  robotStep4: { text: 'Put on two circle eyes and an antenna.' },
});
