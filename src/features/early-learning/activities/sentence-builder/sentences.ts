import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';

/**
 * Short sentences to build from word tiles, three to six words each, with a picture of what the
 * sentence says. Plain words a young reader meets often, one clause, a capital at the start and a
 * period at the end. The id names the sentence's string.
 */
export interface Sentence {
  readonly id: string;
  readonly picture: EmojiId;
  readonly text: string;
}

export const SENTENCES = [
  // Three words
  { id: 'dogs-can-run', picture: 'dog', text: 'Dogs can run.' },
  { id: 'fish-can-swim', picture: 'fish', text: 'Fish can swim.' },
  { id: 'birds-can-fly', picture: 'bird', text: 'Birds can fly.' },
  { id: 'frogs-can-jump', picture: 'frog', text: 'Frogs can jump.' },
  { id: 'i-like-apples', picture: 'apple', text: 'I like apples.' },
  { id: 'we-love-pizza', picture: 'pizza', text: 'We love pizza.' },
  { id: 'cats-like-milk', picture: 'milk', text: 'Cats like milk.' },
  // Four words
  { id: 'the-sun-is-hot', picture: 'sun', text: 'The sun is hot.' },
  { id: 'i-see-a-bee', picture: 'bee', text: 'I see a bee.' },
  { id: 'the-snow-is-cold', picture: 'snowflake', text: 'The snow is cold.' },
  { id: 'a-duck-can-swim', picture: 'duck', text: 'A duck can swim.' },
  { id: 'look-at-the-rainbow', picture: 'rainbow', text: 'Look at the rainbow.' },
  { id: 'i-brush-my-teeth', picture: 'toothbrush', text: 'I brush my teeth.' },
  { id: 'the-rocket-goes-up', picture: 'rocket', text: 'The rocket goes up.' },
  { id: 'the-bee-makes-honey', picture: 'honey', text: 'The bee makes honey.' },
  // Five words
  { id: 'i-like-to-read-books', picture: 'books', text: 'I like to read books.' },
  { id: 'the-bus-goes-to-school', picture: 'bus', text: 'The bus goes to school.' },
  { id: 'we-play-in-the-park', picture: 'park', text: 'We play in the park.' },
  { id: 'my-dog-likes-to-dig', picture: 'bone', text: 'My dog likes to dig.' },
  { id: 'i-wear-a-warm-coat', picture: 'coat', text: 'I wear a warm coat.' },
  { id: 'a-snail-is-very-slow', picture: 'snail', text: 'A snail is very slow.' },
  { id: 'i-can-ride-my-bike', picture: 'bike', text: 'I can ride my bike.' },
  { id: 'the-owl-sleeps-all-day', picture: 'owl', text: 'The owl sleeps all day.' },
  { id: 'we-made-a-big-snowman', picture: 'snowman', text: 'We made a big snowman.' },
  // Six words
  { id: 'the-frog-sits-on-a-log', picture: 'frog', text: 'The frog sits on a log.' },
  { id: 'the-fish-swims-in-the-sea', picture: 'tropical-fish', text: 'The fish swims in the sea.' },
  { id: 'the-moon-comes-out-at-night', picture: 'moon', text: 'The moon comes out at night.' },
  { id: 'the-cat-naps-on-the-bed', picture: 'cat', text: 'The cat naps on the bed.' },
  { id: 'i-put-on-my-rain-boots', picture: 'rain-boot', text: 'I put on my rain boots.' },
  { id: 'the-bird-sings-in-the-tree', picture: 'bird', text: 'The bird sings in the tree.' },
  { id: 'we-plant-seeds-in-the-garden', picture: 'seedling', text: 'We plant seeds in the garden.' },
] as const satisfies readonly Sentence[];

export interface OlderSentence extends Sentence {
  /** Spare tiles that sound like a word in the sentence but are spelled differently. */
  readonly spares: readonly string[];
}

/**
 * Thirty sentences for ages 9 to 12, eight to eleven words each, paired with sound-alike spare
 * tiles so listening alone never gives the spelling away (Common Core L.4.1g).
 */
export const OLDER_SENTENCES = [
  {
    id: 'older-their-muddy-boots',
    picture: 'boot',
    text: 'They left their muddy boots by the back door.',
    spares: ['there', "they're"],
  },
  {
    id: 'older-robot-lost-its-way',
    picture: 'map',
    text: 'The robot lost its way because the map was old.',
    spares: ["it's"],
  },
  {
    id: 'older-youre-allowed-to-save',
    picture: 'save-disk',
    text: "You're allowed to save your work before you close it.",
    spares: ['Your'],
  },
  {
    id: 'older-two-of-us-too-tired',
    picture: 'walking',
    text: 'The two of us were too tired to walk home.',
    spares: ['to'],
  },
  {
    id: 'older-teacher-knew-new-file',
    picture: 'open-folder',
    text: 'Our teacher knew how to open the new file.',
    spares: ['hour'],
  },
  {
    id: 'older-hear-whole-band-here',
    picture: 'guitar',
    text: 'We could hear the whole band from over here.',
    spares: ['hole'],
  },
  {
    id: 'older-write-full-name-line',
    picture: 'pencil',
    text: 'Please write your full name on the top line.',
    spares: ['right'],
  },
  {
    id: 'older-rode-bikes-country-road',
    picture: 'bike',
    text: 'We rode our bikes down the quiet country road.',
    spares: ['hour'],
  },
  {
    id: 'older-brown-bear-pine-tree',
    picture: 'bear',
    text: 'A large brown bear slept beside the pine tree.',
    spares: ['bare'],
  },
  {
    id: 'older-ate-three-strawberries',
    picture: 'strawberry',
    text: 'She ate three sweet strawberries after her warm lunch.',
    spares: ['eight'],
  },
  {
    id: 'older-captain-checked-sail',
    picture: 'sailboat',
    text: 'The captain checked the sail before leaving the harbor.',
    spares: ['sale'],
  },
  {
    id: 'older-sent-letter-morning-mail',
    picture: 'envelope',
    text: 'Grandpa sent us a letter in the morning mail.',
    spares: ['cent', 'male'],
  },
  {
    id: 'older-weight-of-the-parcel',
    picture: 'box',
    text: 'We checked the weight of the parcel before shipping.',
    spares: ['wait'],
  },
  {
    id: 'older-baker-mixed-warm-flour',
    picture: 'bread',
    text: 'The baker mixed warm flour into the bowl of dough.',
    spares: ['flower'],
  },
  {
    id: 'older-yellow-flower-muddy-trail',
    picture: 'flower',
    text: 'We picked a yellow flower beside the muddy trail.',
    spares: ['flour'],
  },
  {
    id: 'older-green-frog-right-across',
    picture: 'frog',
    text: 'The green frog jumped right across the flat rock.',
    spares: ['write'],
  },
  {
    id: 'older-stacked-dry-wood-wall',
    picture: 'log',
    text: 'We stacked the dry wood beside the brick wall.',
    spares: ['would'],
  },
  {
    id: 'older-small-plane-soccer-field',
    picture: 'airplane',
    text: 'The small plane circled above the green soccer field.',
    spares: ['plain'],
  },
  {
    id: 'older-winter-week-seedling',
    picture: 'seedling',
    text: 'Every spring week makes the tiny seedling look stronger.',
    spares: ['weak'],
  },
  {
    id: 'older-sister-read-two-chapters',
    picture: 'book',
    text: 'My sister read two chapters before turning off the light.',
    spares: ['red'],
  },
  {
    id: 'older-check-weather-before-park',
    picture: 'sun-and-cloud',
    text: 'You should check the weather before going to the park.',
    spares: ['whether'],
  },
  {
    id: 'older-press-brake-on-bike',
    picture: 'bike',
    text: 'Do not forget to press the brake on your bike.',
    spares: ['break'],
  },
  {
    id: 'older-bright-deer-quiet-lake',
    picture: 'deer',
    text: 'We saw a brown deer standing near the quiet lake.',
    spares: ['dear'],
  },
  {
    id: 'older-cool-wind-blew-leaves',
    picture: 'leaf',
    text: 'The cool wind blew dry leaves across the wide yard.',
    spares: ['blue'],
  },
  {
    id: 'older-packed-juicy-pear-lunch',
    picture: 'pear',
    text: 'Mom packed a juicy pear inside my lunch bag.',
    spares: ['pair'],
  },
  {
    id: 'older-puppy-wagged-short-tail',
    picture: 'dog',
    text: 'The happy puppy wagged its short tail near the door.',
    spares: ['tale'],
  },
  {
    id: 'older-sea-turtle-coral-reef',
    picture: 'turtle',
    text: 'A quiet sea turtle swam past the sunny coral reef.',
    spares: ['see'],
  },
  {
    id: 'older-meet-friends-park-bench',
    picture: 'park',
    text: 'We can meet our friends by the park bench.',
    spares: ['meat', 'hour'],
  },
  {
    id: 'older-pitcher-threw-fast-ball',
    picture: 'baseball',
    text: 'The pitcher threw a fast ball toward home plate.',
    spares: ['through'],
  },
  {
    id: 'older-saved-piece-apple-pie',
    picture: 'pie',
    text: 'She saved a small piece of warm apple pie.',
    spares: ['peace'],
  },
] as const satisfies readonly OlderSentence[];

export type Conjunction = 'because' | 'but' | 'so';
export type JoinTileWord = Conjunction | 'until' | 'or';

export interface JoinSentence {
  readonly id: string;
  readonly picture: EmojiId;
  readonly first: string;
  readonly joiner: Conjunction;
  readonly second: string;
  readonly extraDistractor: 'until' | 'or';
  /** Full joined sentence, spoken when the child completes the round. */
  readonly text: string;
}

/**
 * Eighteen pairs of short sentences for ages 9 to 12 to join with `because`, `but`, or `so`
 * (Common Core L.3.1h-i). Six cause/reason, six contrast, six result.
 */
export const JOIN_SENTENCES = [
  {
    id: 'join-boots-because-muddy',
    picture: 'rain-boot',
    first: 'We wore tall boots',
    joiner: 'because',
    second: 'the trail was muddy.',
    extraDistractor: 'until',
    text: 'We wore tall boots because the trail was muddy.',
  },
  {
    id: 'join-umbrella-because-clouds',
    picture: 'umbrella',
    first: 'She packed an umbrella',
    joiner: 'because',
    second: 'dark clouds filled the sky.',
    extraDistractor: 'until',
    text: 'She packed an umbrella because dark clouds filled the sky.',
  },
  {
    id: 'join-seedling-because-sun',
    picture: 'seedling',
    first: 'The seedling grew quickly',
    joiner: 'because',
    second: 'it got sun and water every day.',
    extraDistractor: 'or',
    text: 'The seedling grew quickly because it got sun and water every day.',
  },
  {
    id: 'join-window-because-wind',
    picture: 'window',
    first: 'He shut the window tightly',
    joiner: 'because',
    second: 'the forecast warned of a strong wind.',
    extraDistractor: 'or',
    text: 'He shut the window tightly because the forecast warned of a strong wind.',
  },
  {
    id: 'join-flashlight-because-dark',
    picture: 'flashlight',
    first: 'They brought a flashlight',
    joiner: 'because',
    second: 'the cave was dark inside.',
    extraDistractor: 'until',
    text: 'They brought a flashlight because the cave was dark inside.',
  },
  {
    id: 'join-owl-because-night',
    picture: 'owl',
    first: 'The owl hunts at night',
    joiner: 'because',
    second: 'most field mice come out after dark.',
    extraDistractor: 'or',
    text: 'The owl hunts at night because most field mice come out after dark.',
  },
  {
    id: 'join-wind-but-park',
    picture: 'park',
    first: 'The wind was cold,',
    joiner: 'but',
    second: 'we still walked to the park.',
    extraDistractor: 'or',
    text: 'The wind was cold, but we still walked to the park.',
  },
  {
    id: 'join-turtle-but-first',
    picture: 'turtle',
    first: 'The turtle moves slowly,',
    joiner: 'but',
    second: 'it reached the pond ahead of us.',
    extraDistractor: 'until',
    text: 'The turtle moves slowly, but it reached the pond ahead of us.',
  },
  {
    id: 'join-bike-but-flat',
    picture: 'bike',
    first: 'I wanted to ride my bike,',
    joiner: 'but',
    second: 'the front tire was flat.',
    extraDistractor: 'or',
    text: 'I wanted to ride my bike, but the front tire was flat.',
  },
  {
    id: 'join-puzzle-but-finished',
    picture: 'puzzle-piece',
    first: 'The puzzle had five hundred pieces,',
    joiner: 'but',
    second: 'we still finished it before dinner.',
    extraDistractor: 'until',
    text: 'The puzzle had five hundred pieces, but we still finished it before dinner.',
  },
  {
    id: 'join-bed-but-sock',
    picture: 'socks',
    first: 'He looked under the bed,',
    joiner: 'but',
    second: 'his missing sock was not there.',
    extraDistractor: 'or',
    text: 'He looked under the bed, but his missing sock was not there.',
  },
  {
    id: 'join-pond-but-fish',
    picture: 'fish',
    first: 'The pond looked still,',
    joiner: 'but',
    second: 'tiny fish were darting underneath.',
    extraDistractor: 'or',
    text: 'The pond looked still, but tiny fish were darting underneath.',
  },
  {
    id: 'join-sky-so-inside',
    picture: 'storm',
    first: 'The sky grew dark,',
    joiner: 'so',
    second: 'we hurried back inside.',
    extraDistractor: 'or',
    text: 'The sky grew dark, so we hurried back inside.',
  },
  {
    id: 'join-soup-so-waited',
    picture: 'bowl',
    first: 'The soup was very hot,',
    joiner: 'so',
    second: 'she waited before taking a spoonful.',
    extraDistractor: 'or',
    text: 'The soup was very hot, so she waited before taking a spoonful.',
  },
  {
    id: 'join-dog-so-door',
    picture: 'dog',
    first: 'Our dog heard a knock,',
    joiner: 'so',
    second: 'it ran straight to the door.',
    extraDistractor: 'until',
    text: 'Our dog heard a knock, so it ran straight to the door.',
  },
  {
    id: 'join-jar-so-help',
    picture: 'grandparent',
    first: 'Grandpa baked warm apple muffins,',
    joiner: 'so',
    second: 'the whole kitchen smelled sweet.',
    extraDistractor: 'or',
    text: 'Grandpa baked warm apple muffins, so the whole kitchen smelled sweet.',
  },
  {
    id: 'join-bus-so-walked',
    picture: 'walking',
    first: 'The hiking trail was three miles long,',
    joiner: 'so',
    second: 'we packed plenty of water for the walk.',
    extraDistractor: 'until',
    text: 'The hiking trail was three miles long, so we packed plenty of water for the walk.',
  },
  {
    id: 'join-soil-so-water',
    picture: 'potted-plant',
    first: 'The plant soil felt dry,',
    joiner: 'so',
    second: 'he poured fresh water into the pot.',
    extraDistractor: 'or',
    text: 'The plant soil felt dry, so he poured fresh water into the pot.',
  },
] as const satisfies readonly JoinSentence[];

export const ALL_SENTENCES: readonly Sentence[] = [...SENTENCES, ...OLDER_SENTENCES, ...JOIN_SENTENCES];

export type SentenceId =
  | (typeof SENTENCES)[number]['id']
  | (typeof OLDER_SENTENCES)[number]['id']
  | (typeof JOIN_SENTENCES)[number]['id'];

/** Groups of words that sound alike in General American English, compared in lowercase. */
const HOMOPHONE_GROUPS: readonly (readonly string[])[] = [
  ['their', 'there', "they're"],
  ['its', "it's"],
  ['your', "you're"],
  ['to', 'too', 'two'],
  ['knew', 'new'],
  ['no', 'know'],
  ['our', 'hour'],
  ['hear', 'here'],
  ['whole', 'hole'],
  ['right', 'write'],
  ['road', 'rode'],
  ['bear', 'bare'],
  ['ate', 'eight'],
  ['sail', 'sale'],
  ['sent', 'cent', 'scent'],
  ['mail', 'male'],
  ['weight', 'wait'],
  ['flour', 'flower'],
  ['wood', 'would'],
  ['plane', 'plain'],
  ['week', 'weak'],
  ['read', 'red'],
  ['weather', 'whether'],
  ['brake', 'break'],
  ['deer', 'dear'],
  ['blew', 'blue'],
  ['pear', 'pair'],
  ['tail', 'tale'],
  ['sea', 'see'],
  ['meet', 'meat'],
  ['threw', 'through'],
  ['piece', 'peace'],
];

/** True when two different spellings sound the same (ignoring capital letters). */
export function isHomophone(a: string, b: string): boolean {
  const left = a.toLowerCase();
  const right = b.toLowerCase();
  if (left === right) return false;
  return HOMOPHONE_GROUPS.some((group) => group.includes(left) && group.includes(right));
}

/** The sentence's words without the period, as the tiles show them. */
export function wordsOf(sentence: Sentence): string[] {
  return sentence.text.replace(/\.$/, '').split(' ');
}
