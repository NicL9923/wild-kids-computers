import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('is-it-real', {
  title: { text: 'Is it real?' },
  goal: {
    text: 'Checks clues about who sent a picture, other places, and what a grown-up says before deciding if it is real.',
    silent: 'parent',
  },
  instruction: { text: 'Open a clue, then decide if this picture is real.' },
  windowTitle: { text: 'Picture check' },
  checkClueFirst: { text: 'Open a clue first before you guess.' },
  checkTwoClues: { text: 'Clues can disagree. Open at least two clues before you decide.' },

  // Clue buttons.
  clueSender: { text: 'Who sent it?' },
  clueElsewhere: { text: 'Anywhere else?' },
  clueGrownUp: { text: 'Ask a grown-up' },

  // Choices.
  real: { text: 'Real' },
  madeUp: { text: 'Made up' },
  notSure: { text: 'Not sure yet' },

  // Calm explanations.
  whyReal: { text: 'Trusted guides and a grown-up all say this is real.' },
  whyMadeUp: { text: 'The clues say this picture was made up as a joke or art.' },
  whyNotSure: { text: 'The clues do not tell us yet, so not sure is the best pick.' },

  // Card 1: giant-fox (made-up)
  'giant-fox-claim': { text: 'A fox as big as a house.' },
  'giant-fox-alt': { text: 'A drawing of a giant orange fox beside a small cottage.', silent: 'decorative' },
  'giant-fox-sender': { text: 'A joke page sent this picture.' },
  'giant-fox-elsewhere': { text: 'No nature guide shows a fox that size.' },
  'giant-fox-grownup': { text: 'A grown-up says it was drawn as a joke.' },

  // Card 2: flying-turtle (made-up)
  'flying-turtle-claim': { text: 'A turtle flew over the town.' },
  'flying-turtle-alt': { text: 'A drawing of a green turtle with bird wings over a town.', silent: 'decorative' },
  'flying-turtle-sender': { text: 'A cartoon art page posted this picture.' },
  'flying-turtle-elsewhere': { text: 'No animal guide shows a flying turtle.' },
  'flying-turtle-grownup': { text: 'A grown-up says someone drew the wings on.' },

  // Card 3: purple-penguin (made-up)
  'purple-penguin-claim': { text: 'A purple penguin rules the ice.' },
  'purple-penguin-alt': { text: 'A drawing of a purple penguin wearing a gold crown on ice.', silent: 'decorative' },
  'purple-penguin-sender': { text: 'A toy shop sent it to sell hats.' },
  'purple-penguin-elsewhere': { text: 'No zoo page shows a purple penguin.' },
  'purple-penguin-grownup': { text: 'A grown-up says it is made-up art.' },

  // Card 4: rainbow-arc (real)
  'rainbow-arc-claim': { text: 'A rainbow can show after rain.' },
  'rainbow-arc-alt': {
    text: 'A drawing of a rainbow curving over green hills and a rain cloud.',
    silent: 'decorative',
  },
  'rainbow-arc-sender': { text: 'A weather guide shared this picture.' },
  'rainbow-arc-elsewhere': { text: 'Many science pages show this too.' },
  'rainbow-arc-grownup': { text: 'A grown-up says sun and rain make it.' },

  // Card 5: owl-head-turn (real)
  'owl-head-turn-claim': { text: 'An owl can turn its head far back.' },
  'owl-head-turn-alt': {
    text: 'A drawing of a brown owl turning its head straight back on a branch.',
    silent: 'decorative',
  },
  'owl-head-turn-sender': { text: 'A bird guide shared this picture.' },
  'owl-head-turn-elsewhere': { text: 'Many bird pages show the same thing.' },
  'owl-head-turn-grownup': { text: 'A grown-up says owls turn far around.' },

  // Card 6: floating-iceberg (real)
  'floating-iceberg-claim': { text: 'Most of an iceberg hides underwater.' },
  'floating-iceberg-alt': { text: 'A drawing of an iceberg with most of its ice under the sea.', silent: 'decorative' },
  'floating-iceberg-sender': { text: 'An ocean guide shared this picture.' },
  'floating-iceberg-elsewhere': { text: 'Other ocean pages show the same fact.' },
  'floating-iceberg-grownup': { text: 'A grown-up says most of it stays underwater.' },

  // Card 7: meadow-glow (not-sure)
  'meadow-glow-claim': { text: 'This bug glowed in our park last night.' },
  'meadow-glow-alt': { text: 'A drawing of a small green glowing bug on a leaf at night.', silent: 'decorative' },
  'meadow-glow-sender': { text: 'Someone you do not know sent it.' },
  'meadow-glow-elsewhere': { text: 'No other page mentions it yet.' },
  'meadow-glow-grownup': { text: 'A grown-up cannot tell from one picture.' },

  // Card 8: double-tree (not-sure)
  'double-tree-claim': { text: 'A storm twisted these two trees together.' },
  'double-tree-alt': {
    text: 'A drawing of two pine trees twisting around each other on a hill.',
    silent: 'decorative',
  },
  'double-tree-sender': { text: 'A friend passed it from another chat.' },
  'double-tree-elsewhere': { text: 'You cannot tell where it first came from.' },
  'double-tree-grownup': { text: 'A grown-up says we need more facts.' },

  // Card 9: missing-park-duck (not-sure)
  'missing-park-duck-claim': { text: 'This duck lives at your school pond.' },
  'missing-park-duck-alt': { text: 'A drawing of a yellow duck beside a park bench and pond.', silent: 'decorative' },
  'missing-park-duck-sender': { text: 'A message sent it with no date.' },
  'missing-park-duck-elsewhere': { text: 'No school note talks about this duck.' },
  'missing-park-duck-grownup': { text: 'A grown-up says check before deciding.' },

  // Conflicting-clue cards (ages 9 to 12): clues do not all point one way.
  // Card 10: park-closed-rumor (not-sure) - trusted sender vs missing second source.
  'park-closed-rumor-claim': { text: 'The town park is closed all week.' },
  'park-closed-rumor-alt': {
    text: 'A drawing of a sunny town park gate with trees and a small notice board.',
    silent: 'decorative',
  },
  'park-closed-rumor-sender': { text: 'Your aunt forwarded this message from a neighbor.' },
  'park-closed-rumor-elsewhere': { text: 'The town park page has not been updated this week.' },
  'park-closed-rumor-grownup': { text: 'A grown-up says family can pass on a mix-up. Nobody has checked it yet.' },
  'park-closed-rumor-why': {
    text: 'Even a trusted sender can pass on a mix-up when no second source backs it up, so not sure is the best pick.',
  },

  // Card 11: glowing-ocean-waves (real) - flashy sender vs ocean science guides.
  'glowing-ocean-waves-claim': { text: 'Ocean waves can glow bright blue at night.' },
  'glowing-ocean-waves-alt': {
    text: 'A drawing of dark ocean waves glowing bright blue along the shore at night.',
    silent: 'decorative',
  },
  'glowing-ocean-waves-sender': { text: 'A flashy travel post shared this with big wild letters.' },
  'glowing-ocean-waves-elsewhere': {
    text: 'Two ocean science museums explain that tiny sea plankton make blue light when waves break.',
  },
  'glowing-ocean-waves-grownup': { text: 'A grown-up thought it looked fake at first, then checked a science book.' },
  'glowing-ocean-waves-why': {
    text: 'The post looked flashy, yet two science museums and a book confirm that real sea plankton make blue light.',
  },

  // Card 12: pink-lake-edited (made-up) - trusted friend vs park camera.
  'pink-lake-edited-claim': { text: 'Our park pond turned neon pink overnight.' },
  'pink-lake-edited-alt': {
    text: 'A drawing of a park pond colored bright neon pink beside green grass and a bench.',
    silent: 'decorative',
  },
  'pink-lake-edited-sender': { text: 'Your friend sent this photo and said they saw it online.' },
  'pink-lake-edited-elsewhere': { text: 'The park camera from this morning shows the pond is still blue-green.' },
  'pink-lake-edited-grownup': {
    text: 'A grown-up says some salt lakes are pink, yet this park photo has a color filter.',
  },
  'pink-lake-edited-why': {
    text: 'Even when a friend believes a picture, the live park camera and filter clue show it was changed.',
  },

  // Card 13: rare-white-squirrel (not-sure) - trusted cousin vs missing confirmation.
  'rare-white-squirrel-claim': { text: 'A rare white squirrel moved into the library oak tree.' },
  'rare-white-squirrel-alt': {
    text: 'A drawing of a distant small white squirrel high on an oak tree branch.',
    silent: 'decorative',
  },
  'rare-white-squirrel-sender': { text: 'Your cousin sent this far-away photo and thinks it is the library tree.' },
  'rare-white-squirrel-elsewhere': { text: 'No wildlife club or library page has spotted it there yet.' },
  'rare-white-squirrel-grownup': {
    text: 'A grown-up says white squirrels are real, yet this blurry shot could be from another park.',
  },
  'rare-white-squirrel-why': {
    text: 'A trusted sender and a real animal are not enough without a second source for this spot, so pick not sure.',
  },
});
