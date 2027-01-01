import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('pause-and-choose', {
  title: { text: 'Pause and choose' },
  goal: {
    text: 'Spots design pulls in a toy video app, like autoplay and endless lists, and switches them off so stopping feels easy.',
    silent: 'parent',
  },
  instruction: {
    text: 'Look at this toy video app. Tap what the app uses to make stopping hard.',
  },
  instructionTwo: {
    text: 'Look at this toy video app. Tap the two parts built to make stopping hard.',
  },
  switchInstruction: {
    text: 'Now open Settings in the toy video app and switch that pull off.',
  },
  switchInstructionTwo: {
    text: 'Now open Settings in the toy video app and switch both tricks off.',
  },
  reflectInstruction: {
    text: 'Why can stopping feel tricky in apps like this? Pick the best answer.',
  },
  windowTitle: { text: 'Toy Video', silent: 'decorative' },
  upNextHeading: { text: 'Up next', silent: 'decorative' },
  calmSideNote: { text: 'No automatic next clip.', silent: 'decorative' },
  settingsButton: { text: 'Settings' },
  settingsHeading: { text: 'Toy Video settings', silent: 'decorative' },
  backToVideo: { text: 'Back to video' },
  pauseButton: { text: 'Pause' },
  volumeLabel: { text: 'Volume' },
  switchOn: { text: 'On', silent: 'decorative' },
  switchOff: { text: 'Off', silent: 'decorative' },
  calmBanner: { text: 'Calm view: this clip stops when it ends, and you choose what to do next.' },
  finishLine: { text: 'You spotted the design tricks and switched them off.' },
  togetherLine: { text: 'Check autoplay settings together on a video app your family uses.' },

  // Pretend nature clip titles.
  clipOtters: { text: 'Baby otters swim', silent: 'decorative' },
  clipClouds: { text: 'Cloud shapes drift', silent: 'decorative' },
  clipFrogs: { text: 'Pond frogs leap', silent: 'decorative' },
  clipBread: { text: 'Baking warm bread', silent: 'decorative' },
  clipKites: { text: 'Paper kites fly', silent: 'decorative' },
  clipSnails: { text: 'Garden snail walk', silent: 'decorative' },

  // Design pulls shown inside the toy video app.
  pullAutoplayLabel: { text: 'Next clip starts on its own' },
  pullEndlessLabel: { text: 'More clips load below with no end' },
  pullAlertLabel: { text: 'Red dot: new clips waiting' },
  pullGiantNextLabel: { text: 'Play next clip right now' },
  tinyCloseLabel: { text: 'Close', silent: 'decorative' },

  // Settings switch labels.
  settingAutoplay: { text: 'Autoplay next clip' },
  settingEndless: { text: 'Endless clip list' },
  settingAlert: { text: 'Bright alert dots' },
  settingGiantNext: { text: 'Giant next button' },

  // Calm blame-free explanations when spotted.
  whyAutoplay: {
    text: 'Autoplay starts the next clip before you decide. The design pulls your attention, and you can switch it off.',
  },
  whyEndless: {
    text: 'An endless list has no stopping place. The design pulls you to scroll, and you can switch it off.',
  },
  whyAlert: {
    text: 'Bright dots are built to call your eye back. The design pulls your attention, and you can switch them off.',
  },
  whyGiantNext: {
    text: 'A giant Next button makes watching another clip easier than closing. You can switch to plain buttons.',
  },
  helpfulControlNudge: {
    text: 'That control helps you watch calmly. Look for a part built to pull you into another clip.',
  },
  wrongSettingNudge: {
    text: 'Try switching off the pull you just spotted.',
  },

  // Calm reflection question (no blame, no fear).
  reflectRight: { text: 'The app was designed to pull you into the next clip, and you can switch those parts off.' },
  reflectWrongColors: { text: 'Because the screen shows nature colors like blue and green.' },
  reflectWrongSound: { text: 'Because a video app can only stop when the speaker is muted.' },
  reflectTryAgain: {
    text: 'Remember what you switched off: it is the app design that pulls, and switching it off puts you in charge.',
  },
});
