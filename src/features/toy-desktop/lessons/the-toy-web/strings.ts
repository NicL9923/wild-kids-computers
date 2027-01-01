import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('the-toy-web', {
  title: { text: 'The toy web' },
  goal: {
    text: 'Follows links, goes back, uses tabs and the bar at the top, picks helpful search results, and finds a saved download.',
    silent: 'parent',
  },
  instruction: { text: 'Use the toy web to find the page.' },

  // Shared step lines.
  goBack: { text: 'Now go back to the page before.' },
  openNewTab: { text: 'Open a new tab.' },
  wrongResult: { text: 'That page is about something else. Go back and try another one.' },
  openDownloads: { text: 'Now open Files, go to Downloads, and open the note you saved.' },

  // Link instructions.
  linkPonds: { text: 'Click the link to Ponds.' },
  linkPondsTouch: { text: 'Tap the link to Ponds.' },
  linkTadpoles: { text: 'Click the link to Tadpoles.' },
  linkTadpolesTouch: { text: 'Tap the link to Tadpoles.' },
  linkWind: { text: 'Click the link to Wind.' },
  linkWindTouch: { text: 'Tap the link to Wind.' },
  linkClouds: { text: 'Click the link to Clouds.' },
  linkCloudsTouch: { text: 'Tap the link to Clouds.' },
  linkBats: { text: 'Click the link to Bats.' },
  linkBatsTouch: { text: 'Tap the link to Bats.' },
  linkFlowers: { text: 'Click the link to Flowers.' },
  linkFlowersTouch: { text: 'Tap the link to Flowers.' },
  linkIcebergs: { text: 'Click the link to Icebergs.' },
  linkIcebergsTouch: { text: 'Tap the link to Icebergs.' },
  linkMoon: { text: 'Click the link to The Moon.' },
  linkMoonTouch: { text: 'Tap the link to The Moon.' },
  linkRocks: { text: 'Click the link to Rocks.' },
  linkRocksTouch: { text: 'Tap the link to Rocks.' },

  // Address bar instructions.
  typeFrogs: { text: 'Type frogs in the bar at the top, then press Go.' },
  typeKites: { text: 'Type kites in the bar at the top, then press Go.' },
  typeOwls: { text: 'Type owls in the bar at the top, then press Go.' },
  typeBees: { text: 'Type bees in the bar at the top, then press Go.' },
  typeStars: { text: 'Type stars in the bar at the top, then press Go.', allow: ['star'] },
  typePenguins: { text: 'Type penguins in the bar at the top, then press Go.' },
  typeWhales: { text: 'Type whales in the bar at the top, then press Go.' },
  typeTadpoles: { text: 'Type tadpoles in the bar at the top, then press Go.' },
  typeRainbows: { text: 'Type rainbows in the bar at the top, then press Go.' },
  typeVolcanoes: { text: 'Type volcanoes in the bar at the top, then press Go.' },

  // Search questions.
  askFrogs: { text: 'Find out what frogs eat.' },
  askBees: { text: 'Find out what honeybees collect from flowers.' },
  askWhales: { text: 'Find out what blue whales eat.' },
  askPenguins: { text: 'Find out what keeps penguins warm in cold water.' },
  askTadpoles: { text: 'Find out what tadpoles breathe with underwater.' },
  askRainbows: { text: 'Find out what makes a rainbow in the sky.' },

  // Download instructions.
  downloadFrogs: { text: 'Save the Frog facts note to Downloads.' },
  downloadPonds: { text: 'Save the Pond list note to Downloads.' },
  downloadKites: { text: 'Save the Kite tips note to Downloads.' },
  downloadOwls: { text: 'Save the Owl facts note to Downloads.' },
  downloadStars: { text: 'Save the Star facts note to Downloads.', allow: ['star'] },
  downloadBees: { text: 'Save the Bee facts note to Downloads.' },
  downloadPenguins: { text: 'Save the Penguin facts note to Downloads.' },
  downloadWhales: { text: 'Save the Whale facts note to Downloads.' },

  // Recommendation feed ("Why am I seeing this?").
  openVideos: { text: 'Click the link to Videos.' },
  openVideosTouch: { text: 'Tap the link to Videos.' },
  feedTapAnimals: { text: 'Tap two Animals videos and watch how the Up next list narrows.' },
  feedTapSpace: { text: 'Tap two Space videos and watch how the Up next list narrows.' },
  feedTapCrafts: { text: 'Tap two Crafts videos and watch how the Up next list narrows.' },
  feedTapMusic: { text: 'Tap two Music videos and watch how the Up next list narrows.' },
  feedWidenNow: {
    text: 'Look at Why am I seeing this. Your Up next list narrowed to one topic. Tap another topic or Show all topics to widen it again.',
  },
});
