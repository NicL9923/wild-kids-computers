import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('story-order', {
  title: { text: 'Story order' },
  goal: {
    text: 'Listens to a short story, puts the story pictures in order, and explains why something happened.',
    silent: 'parent',
  },
  instruction: { text: 'Listen to the story, then put the pictures in order.' },
  whyInstruction: { text: 'Why did it happen? Pick the answer.' },
  hearStory: { text: 'Hear the story' },
  finishLine: { text: 'You put the stories in order from beginning to end.' },
  togetherLine: { text: 'Tell a three-part story together about what happened this morning.' },
  trayLabel: { text: 'Story pictures to place', silent: 'decorative' },
  slotsLabel: { text: 'Story order slots', silent: 'decorative' },
  answersLabel: { text: 'Answers to choose from', silent: 'decorative' },
  slot1: { text: 'First' },
  slot2: { text: 'Second' },
  slot3: { text: 'Third' },
  slot4: { text: 'Fourth' },

  // 1. Pip's muddy boots
  'muddy-boots-0': { text: 'Pip the dog saw a big shiny puddle in the yard.' },
  'muddy-boots-1': { text: 'Pip jumped right in with a huge splash of mud.' },
  'muddy-boots-2': { text: 'Pip hopped into a warm bubble bath and came out clean.' },
  'muddy-boots-3': { text: 'Pip curled up dry for a cozy nap on the bed.' },
  'muddy-boots-q': { text: 'Why did Pip need a bubble bath?' },
  'muddy-boots-a': { text: 'Pip got muddy in the puddle.' },
  'muddy-boots-x': { text: 'Pip ate too many apples.' },
  'muddy-boots-y': { text: 'Pip hid under a red blanket.' },
  'muddy-boots-why': { text: 'Pip splashed in the mud puddle, so Pip needed a warm bath to get clean.' },

  // 2. Bear's tall pancakes
  'pancake-tower-0': { text: 'Bear stirred pancake batter in a big bowl.' },
  'pancake-tower-1': { text: 'Bear stacked pancakes higher and higher on a plate.' },
  'pancake-tower-2': { text: 'A loud sneeze made the tall pancake stack tip right over.' },
  'pancake-tower-3': { text: 'Bear chuckled and ate the fluffy pancakes with sweet honey.' },
  'pancake-tower-q': { text: 'Why did the pancake stack tip over?' },
  'pancake-tower-a': { text: 'Bear sneezed near the tall stack.' },
  'pancake-tower-x': { text: 'A frog hopped through the kitchen window.' },
  'pancake-tower-y': { text: 'The honey jar was completely empty.' },
  'pancake-tower-why': { text: 'Bear sneezed right next to the tall stack, and it tipped over.' },

  // 3. Fox's windy hat
  'runaway-hat-0': { text: 'Fox put on a tall hat to take a walk in the park.' },
  'runaway-hat-1': { text: 'A gust of wind lifted the hat up into a leafy tree.' },
  'runaway-hat-2': { text: 'A helpful bird dropped the hat right back down to Fox.' },
  'runaway-hat-3': { text: 'Fox tied a ribbon on the hat so the wind could not take it.' },
  'runaway-hat-q': { text: 'Why did the hat end up in the tree?' },
  'runaway-hat-a': { text: 'A gust of wind blew it up high.' },
  'runaway-hat-x': { text: 'Fox tossed it up to catch a ball.' },
  'runaway-hat-y': { text: 'The bird traded it for a carrot.' },
  'runaway-hat-why': { text: "A playful gust of wind carried Fox's hat right up into the branches." },

  // 4. Snail's picnic hill
  'sleepy-snail-0': { text: 'Snail packed a juicy strawberry in a little picnic basket.' },
  'sleepy-snail-1': { text: 'Snail crept slowly up a bumpy green hill in the sunshine.' },
  'sleepy-snail-2': { text: 'At the top, Snail shared the sweet strawberry with Ladybug.' },
  'sleepy-snail-3': { text: 'Both friends rested together under a wide shady leaf.' },
  'sleepy-snail-q': { text: 'Why did Snail climb up the bumpy hill?' },
  'sleepy-snail-a': { text: 'To share a picnic at the top.' },
  'sleepy-snail-x': { text: 'To search for a lost umbrella.' },
  'sleepy-snail-y': { text: 'To swim in an ocean wave.' },
  'sleepy-snail-why': { text: 'Snail packed a strawberry basket to share a picnic on top of the hill.' },

  // 5. Duck's rainy walk
  'duck-umbrella-0': { text: 'Duck stepped outside under bright sunny clouds.' },
  'duck-umbrella-1': { text: 'Dark clouds rolled in and big raindrops began to fall.' },
  'duck-umbrella-2': { text: 'Duck popped open an umbrella and splashed in tall boots.' },
  'duck-umbrella-3': { text: 'When the rain stopped, a bright rainbow arched in the sky.' },
  'duck-umbrella-q': { text: 'Why did Duck open the umbrella?' },
  'duck-umbrella-a': { text: 'Raindrops began to fall from the dark clouds.' },
  'duck-umbrella-x': { text: 'Deep snow covered the whole garden.' },
  'duck-umbrella-y': { text: 'Duck wanted to sail a wooden boat.' },
  'duck-umbrella-why': { text: 'Dark clouds brought rain, so Duck opened an umbrella to stay dry.' },

  // 6. Cat's missing sock
  'cat-sock-0': { text: 'Cat noticed one striped sock was missing from the basket.' },
  'cat-sock-1': { text: 'Cat followed tiny paw prints right under the soft couch.' },
  'cat-sock-2': { text: 'Mouse was curled up asleep inside the warm sock.' },
  'cat-sock-3': { text: 'Cat brought Mouse a tiny blanket and took the sock back.' },
  'cat-sock-q': { text: 'Why was the sock missing from the basket?' },
  'cat-sock-a': { text: 'Mouse was using it as a cozy bed.' },
  'cat-sock-x': { text: 'The wind blew it out the front door.' },
  'cat-sock-y': { text: 'Cat buried it in the muddy garden.' },
  'cat-sock-why': { text: 'Mouse had crawled inside the warm striped sock for a nap.' },

  // 7. Penguin's snowy sled
  'penguin-sled-0': { text: 'Penguin pulled a wooden sled up to the snowy hilltop.' },
  'penguin-sled-1': { text: 'Penguin zoomed down the hill and bumped into a soft snow pile.' },
  'penguin-sled-2': { text: 'Penguin popped out covered in white snow like a snowman.' },
  'penguin-sled-3': { text: 'Penguin brushed off the snow and climbed up for another slide.' },
  'penguin-sled-q': { text: 'Why did Penguin look like a snowman?' },
  'penguin-sled-a': { text: 'The sled bumped into a soft snow pile.' },
  'penguin-sled-x': { text: 'Penguin painted white stripes with a brush.' },
  'penguin-sled-y': { text: 'White cupcakes fell from the cloudy sky.' },
  'penguin-sled-why': { text: 'Penguin slid into a big soft pile of snow at the bottom of the hill.' },

  // 8. Frog's pond band
  'frog-band-0': { text: 'Frog found a hollow wooden log beside the quiet pond.' },
  'frog-band-1': { text: 'Frog tapped the log and made a loud booming drumbeat.' },
  'frog-band-2': { text: 'Duck and Turtle gathered around to play music with Frog.' },
  'frog-band-3': { text: 'The whole pond danced together under the bright full moon.' },
  'frog-band-q': { text: 'Why did the pond animals gather around Frog?' },
  'frog-band-a': { text: 'They heard Frog tapping a beat on the log.' },
  'frog-band-x': { text: 'They were hiding from a chilly snowstorm.' },
  'frog-band-y': { text: 'Frog was handing out thick winter coats.' },
  'frog-band-why': { text: "Frog's booming drumbeat on the hollow log brought friends over to play music." },
});
