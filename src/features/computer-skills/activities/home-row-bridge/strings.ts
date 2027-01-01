import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('home-row-bridge', {
  title: { text: 'Home row bridge' },
  goal: {
    text: 'Rests pointer fingers on F and J and types short home-row words with a finger guide, with no timer or speed pressure.',
    silent: 'parent',
  },
  instruction: {
    text: 'Rest your pointer fingers on F and J, then type each word with the finger shown.',
  },
  instructionTouch: {
    text: 'Find F and J on the home row, then tap each word with the finger shown.',
  },
  restWarmup: {
    text: 'Feel the little bumps on F and J. Press F and J to start.',
  },
  restWarmupTouch: {
    text: 'Find F and J on the middle row. Tap F and J to start.',
  },
  restReady: { text: 'Home row ready.' },
  lookAtScreen: { text: 'Your fingers know these keys. Try looking at the screen as you type.' },
  wordDone: { text: 'Nice typing.' },
  capsLock: { text: 'Caps Lock is on. Press Caps Lock to turn it off.' },
  wordArea: { text: 'Word to type', silent: 'decorative' },
  restBadgeF: { text: 'F', silent: 'decorative' },
  restBadgeJ: { text: 'J', silent: 'decorative' },
  finishLine: { text: 'Your fingers found their home on the keyboard.' },
  togetherLine: { text: 'Ask them to close their eyes and find the bumps on F and J by feel.' },

  // Finger names (in this namespace so Spanish stays self-contained).
  leftLittle: { text: 'left little finger' },
  leftRing: { text: 'left ring finger' },
  leftMiddle: { text: 'left middle finger' },
  leftPointer: { text: 'left pointer finger' },
  rightPointer: { text: 'right pointer finger' },
  rightMiddle: { text: 'right middle finger' },
  rightRing: { text: 'right ring finger' },
  rightLittle: { text: 'right little finger' },
  thumb: { text: 'thumb' },

  // Level 1 (F, J)
  w_ff: { text: 'ff', silent: 'decorative' },
  w_jj: { text: 'jj', silent: 'decorative' },
  w_fj: { text: 'fj', silent: 'decorative' },
  w_jf: { text: 'jf', silent: 'decorative' },
  w_ffj: { text: 'ffj', silent: 'decorative' },
  w_jjf: { text: 'jjf', silent: 'decorative' },
  w_fjf: { text: 'fjf', silent: 'decorative' },
  w_jfj: { text: 'jfj', silent: 'decorative' },

  // Level 2 (D, F, J, K)
  w_df: { text: 'df', silent: 'decorative' },
  w_jk: { text: 'jk', silent: 'decorative' },
  w_fd: { text: 'fd', silent: 'decorative' },
  w_kj: { text: 'kj', silent: 'decorative' },
  w_dk: { text: 'dk', silent: 'decorative' },
  w_kd: { text: 'kd', silent: 'decorative' },
  w_fdk: { text: 'fdk', silent: 'decorative' },
  w_jkd: { text: 'jkd', silent: 'decorative' },

  // Level 3 (A, S, D, F, J, K, L - short words)
  w_as: { text: 'as', silent: 'decorative' },
  w_all: { text: 'all', silent: 'decorative' },
  w_ask: { text: 'ask', silent: 'decorative' },
  w_dad: { text: 'dad', silent: 'decorative' },
  w_lad: { text: 'lad', silent: 'decorative' },
  w_add: { text: 'add', silent: 'decorative' },
  w_lass: { text: 'lass', silent: 'decorative' },
  w_fall: { text: 'fall', silent: 'decorative' },

  // Level 4 (A, S, D, F, J, K, L - longer words)
  w_flask: { text: 'flask', silent: 'decorative' },
  w_salad: { text: 'salad', silent: 'decorative' },
  w_falls: { text: 'falls', silent: 'decorative' },
  w_asks: { text: 'asks', silent: 'decorative' },
  w_adds: { text: 'adds', silent: 'decorative' },
  w_dads: { text: 'dads', silent: 'decorative' },
  w_lads: { text: 'lads', silent: 'decorative' },
  w_salads: { text: 'salads', silent: 'decorative' },

  // Level 5 (+ G, H)
  w_had: { text: 'had', silent: 'decorative' },
  w_glad: { text: 'glad', silent: 'decorative' },
  w_half: { text: 'half', silent: 'decorative' },
  w_flag: { text: 'flag', silent: 'decorative' },
  w_hall: { text: 'hall', silent: 'decorative' },
  w_dash: { text: 'dash', silent: 'decorative' },
  w_glass: { text: 'glass', silent: 'decorative' },
  w_flash: { text: 'flash', silent: 'decorative' },

  // Level 6 (past - two-word home-row phrases)
  p_askDad: { text: 'ask dad', silent: 'decorative' },
  p_gladLad: { text: 'a glad lad', silent: 'decorative' },
  p_halfGlass: { text: 'half a glass', silent: 'decorative' },
  p_allFlags: { text: 'all flags', silent: 'decorative' },
  p_addDash: { text: 'add a dash', silent: 'decorative' },
  p_aSalad: { text: 'a salad', silent: 'decorative' },
  p_aHall: { text: 'a hall', silent: 'decorative' },
  p_dadAsks: { text: 'dad asks', silent: 'decorative' },

  // Level 7 (past - longer home-row phrases)
  p_dadSalad: { text: 'dad had a salad', silent: 'decorative' },
  p_gladAsks: { text: 'a glad lad asks', silent: 'decorative' },
  p_flagsFlash: { text: 'all flags flash', silent: 'decorative' },
  p_glassFalls: { text: 'half a glass falls', silent: 'decorative' },
  p_dadDash: { text: 'dad adds a dash', silent: 'decorative' },
  p_ladFlask: { text: 'a lad had a flask', silent: 'decorative' },
});
