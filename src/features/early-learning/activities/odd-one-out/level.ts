import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';

/**
 * Odd one out: a few pictures from one group, such as fruit, and one picture from another. The
 * groups are written by hand so that the odd picture is odd for one reason a child can say,
 * "the others are all fruit", and no other picture is odd for another reason a child would
 * notice first.
 *
 * Each group lists which groups its odd picture may come from. "Far" groups are plainly
 * different: a car among fruit. "Near" groups are close: a carrot among fruit. Some pairs are
 * left out on purpose because a second reason would compete. Birds never meet planes or bugs,
 * which fly too, and sea animals never meet boats or birds that swim.
 */

/** One main color per picture, judged from the bundled art so the youngest band never sees a second answer by color. */
export type MainColor =
  | 'red'
  | 'orange'
  | 'yellow'
  | 'green'
  | 'blue'
  | 'purple'
  | 'pink'
  | 'brown'
  | 'white'
  | 'gray'
  | 'black'
  | 'multi';

export const ITEM_COLORS: Readonly<Partial<Record<EmojiId, MainColor>>> = {
  apple: 'red',
  banana: 'yellow',
  grapes: 'purple',
  strawberry: 'red',
  cherries: 'red',
  watermelon: 'red',
  pear: 'green',
  pineapple: 'orange',
  lemon: 'yellow',
  carrot: 'orange',
  corn: 'yellow',
  broccoli: 'green',
  cucumber: 'green',
  potato: 'brown',
  eggplant: 'purple',
  peas: 'green',
  lettuce: 'green',
  onion: 'brown',
  'ice-cream': 'multi',
  cupcake: 'pink',
  'birthday-cake': 'white',
  cookie: 'brown',
  doughnut: 'brown',
  candy: 'red',
  lollipop: 'multi',
  chocolate: 'brown',
  cow: 'white',
  pig: 'pink',
  sheep: 'white',
  goat: 'brown',
  horse: 'brown',
  donkey: 'gray',
  whale: 'blue',
  dolphin: 'blue',
  fish: 'blue',
  octopus: 'pink',
  crab: 'red',
  shark: 'gray',
  jellyfish: 'purple',
  shrimp: 'orange',
  owl: 'brown',
  duck: 'brown',
  eagle: 'brown',
  parrot: 'red',
  flamingo: 'pink',
  peacock: 'green',
  swan: 'white',
  ant: 'black',
  bee: 'yellow',
  ladybug: 'red',
  butterfly: 'orange',
  caterpillar: 'green',
  car: 'red',
  bus: 'blue',
  taxi: 'yellow',
  truck: 'orange',
  van: 'blue',
  'fire-truck': 'red',
  ambulance: 'white',
  motorcycle: 'red',
  shirt: 'green',
  jeans: 'blue',
  shorts: 'green',
  dress: 'blue',
  coat: 'brown',
  scarf: 'red',
  gloves: 'purple',
  socks: 'blue',
  guitar: 'red',
  violin: 'brown',
  trumpet: 'yellow',
  saxophone: 'yellow',
  drum: 'red',
  piano: 'black',
  flute: 'brown',
  'soccer-ball': 'white',
  basketball: 'orange',
  baseball: 'white',
  football: 'brown',
  volleyball: 'white',
  sun: 'yellow',
  cloud: 'white',
  rain: 'blue',
  snowflake: 'blue',
  lightning: 'orange',
  rainbow: 'multi',
  moon: 'yellow',
  sailboat: 'orange',
  canoe: 'orange',
  ship: 'white',
  airplane: 'blue',
  helicopter: 'orange',
  rocket: 'white',
};

export interface Group {
  readonly members: readonly EmojiId[];
  /** Groups the odd picture may come from in easier rounds. */
  readonly far: readonly GroupId[];
  /** Groups the odd picture may come from in harder rounds. Empty when none is close enough to be fair. */
  readonly near: readonly GroupId[];
}

export const GROUP_IDS = [
  'fruit',
  'vegetables',
  'sweets',
  'farm',
  'sea',
  'birds',
  'bugs',
  'road',
  'clothes',
  'instruments',
  'balls',
  'sky',
  'boats',
  'aircraft',
] as const;

export type GroupId = (typeof GROUP_IDS)[number];

export const GROUPS: Readonly<Record<GroupId, Group>> = {
  fruit: {
    members: ['apple', 'banana', 'grapes', 'strawberry', 'cherries', 'watermelon', 'pear', 'pineapple', 'lemon'],
    far: ['farm', 'sea', 'bugs', 'road', 'clothes', 'instruments', 'sky'],
    near: ['vegetables', 'sweets'],
  },
  vegetables: {
    members: ['carrot', 'corn', 'broccoli', 'cucumber', 'potato', 'eggplant', 'peas', 'lettuce', 'onion'],
    far: ['farm', 'birds', 'road', 'clothes', 'instruments', 'balls', 'sky', 'aircraft'],
    near: ['fruit'],
  },
  sweets: {
    members: ['ice-cream', 'cupcake', 'birthday-cake', 'cookie', 'doughnut', 'candy', 'lollipop', 'chocolate'],
    far: ['farm', 'sea', 'road', 'clothes', 'instruments', 'sky'],
    near: ['vegetables'],
  },
  farm: {
    members: ['cow', 'pig', 'sheep', 'goat', 'horse', 'donkey'],
    far: ['fruit', 'vegetables', 'road', 'clothes', 'instruments', 'balls', 'aircraft', 'boats'],
    near: ['sea', 'bugs'],
  },
  sea: {
    members: ['whale', 'dolphin', 'fish', 'octopus', 'crab', 'shark', 'jellyfish', 'shrimp'],
    far: ['fruit', 'sweets', 'road', 'clothes', 'instruments', 'balls', 'aircraft'],
    near: ['farm'],
  },
  birds: {
    members: ['owl', 'duck', 'eagle', 'parrot', 'flamingo', 'peacock', 'swan'],
    far: ['fruit', 'vegetables', 'sweets', 'road', 'clothes', 'instruments', 'balls'],
    near: ['farm'],
  },
  bugs: {
    members: ['ant', 'bee', 'ladybug', 'butterfly', 'caterpillar'],
    far: ['fruit', 'vegetables', 'road', 'clothes', 'instruments', 'balls'],
    near: ['farm'],
  },
  road: {
    members: ['car', 'bus', 'taxi', 'truck', 'van', 'fire-truck', 'ambulance', 'motorcycle'],
    far: ['fruit', 'farm', 'sea', 'clothes', 'instruments'],
    near: ['boats', 'aircraft'],
  },
  clothes: {
    members: ['shirt', 'jeans', 'shorts', 'dress', 'coat', 'scarf', 'gloves', 'socks'],
    far: ['fruit', 'vegetables', 'farm', 'sea', 'road', 'instruments', 'sky'],
    near: [],
  },
  instruments: {
    members: ['guitar', 'violin', 'trumpet', 'saxophone', 'drum', 'piano', 'flute'],
    far: ['fruit', 'vegetables', 'farm', 'sea', 'road', 'clothes'],
    near: [],
  },
  balls: {
    members: ['soccer-ball', 'basketball', 'baseball', 'football', 'volleyball'],
    far: ['vegetables', 'farm', 'road', 'clothes', 'instruments'],
    near: [],
  },
  sky: {
    members: ['sun', 'cloud', 'rain', 'snowflake', 'lightning', 'rainbow', 'moon'],
    far: ['fruit', 'farm', 'road', 'clothes', 'instruments'],
    near: [],
  },
  // Too few to fill a round on their own: they only give odd pictures.
  boats: { members: ['sailboat', 'canoe', 'ship'], far: [], near: [] },
  aircraft: { members: ['airplane', 'helicopter', 'rocket'], far: [], near: [] },
};

interface Tier {
  /** Pictures on screen, the odd one included. */
  readonly items: number;
  readonly distance: 'far' | 'near';
  /** When true, no picture that belongs in the group may be alone in its main color. */
  readonly sameColorOthers?: boolean;
}

/** One entry per difficulty, 1 first. Each step adds one picture or brings the groups closer. */
export const TIERS: readonly Tier[] = [
  { items: 3, distance: 'far', sameColorOthers: true },
  { items: 4, distance: 'far' },
  { items: 5, distance: 'far' },
  { items: 4, distance: 'near' },
  { items: 5, distance: 'near' },
  { items: 6, distance: 'near' },
];

export const MAX_DIFFICULTY = TIERS.length;
export const MAX_PAST_DIFFICULTY = TIERS.length + 2;

export interface OddOneOutLevel {
  readonly mode: 'odd' | 'find-every';
  /** The group the other pictures share (or the target group in `find-every` past rounds). */
  readonly group: GroupId;
  readonly odd: EmojiId;
  /** Pictures that belong to `group` in `find-every` rounds (empty in `odd` rounds). */
  readonly matching: readonly EmojiId[];
  /** Every picture in screen order. */
  readonly items: readonly EmojiId[];
}

function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(`Odd one out has difficulty 1 to ${String(MAX_PAST_DIFFICULTY)}, not ${String(difficulty)}.`);
  }
  return tier;
}

/** Every pair of members in `group` that share a main color. */
function sameColorPairs(group: Group): [EmojiId, EmojiId][] {
  const pairs: [EmojiId, EmojiId][] = [];
  for (let i = 0; i < group.members.length; i += 1) {
    for (let j = i + 1; j < group.members.length; j += 1) {
      const a = group.members[i];
      const b = group.members[j];
      if (a !== undefined && b !== undefined && ITEM_COLORS[a] !== undefined && ITEM_COLORS[a] === ITEM_COLORS[b]) {
        pairs.push([a, b]);
      }
    }
  }
  return pairs;
}

/** The groups that can fill a round at this tier: enough members, and somewhere to take the odd picture from. */
export function groupsFor(tier: Tier): GroupId[] {
  return GROUP_IDS.filter((id) => {
    const group = GROUPS[id];
    if (group.members.length < tier.items - 1 || group[tier.distance].length === 0) return false;
    if (tier.sameColorOthers && tier.items === 3) return sameColorPairs(group).length > 0;
    return true;
  });
}

/** Pure: the same seed and difficulty give the same pictures. The band does not change it. */
export function generateLevel(seed: number, difficulty: number, _band: Band): OddOneOutLevel {
  if (difficulty > MAX_DIFFICULTY && difficulty <= MAX_PAST_DIFFICULTY && Number.isInteger(difficulty)) {
    const random = createRandom(seed);
    const matchCount = difficulty === MAX_DIFFICULTY + 1 ? 3 : 4;
    const distractorCount = difficulty === MAX_DIFFICULTY + 1 ? 3 : 4;
    const eligible = GROUP_IDS.filter((id) => GROUPS[id].members.length >= matchCount && GROUPS[id].far.length > 0);
    const group = random.pick(eligible);
    const main = GROUPS[group];
    const matching = random.sample(main.members, matchCount);
    const farPool = main.far.flatMap((id) => GROUPS[id].members).filter((item) => !main.members.includes(item));
    const distractors = random.sample(farPool, distractorCount);
    return {
      mode: 'find-every',
      group,
      odd: distractors[0] ?? matching[0] ?? 'apple',
      matching,
      items: random.shuffle([...matching, ...distractors]),
    };
  }
  const tier = tierFor(difficulty);
  const random = createRandom(seed);
  const group = random.pick(groupsFor(tier));
  const main = GROUPS[group];
  const others =
    tier.sameColorOthers && tier.items === 3
      ? random.pick(sameColorPairs(main))
      : random.sample(main.members, tier.items - 1);
  const odd = random.pick(GROUPS[random.pick(main[tier.distance])].members);
  return { mode: 'odd', group, odd, matching: [], items: random.shuffle([...others, odd]) };
}
