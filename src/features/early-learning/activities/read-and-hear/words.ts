/**
 * Minimal-pair word triads for Read and hear, ordered by the shared phonics steps in
 * `reading/phonics.ts`. Every word in a triad is strictly decodable at its tier's phonics step,
 * and the three words differ by one or two close sounds so the child must read the print carefully.
 */

export interface Triad {
  readonly id: string;
  readonly words: readonly [string, string, string];
}

export interface TriadTier {
  readonly phonicsStep: number;
  readonly triads: readonly Triad[];
}

export const TIERS: readonly TriadTier[] = [
  // Level 1: Steps 1-2 (m, s, a, t, p, i, n, d)
  {
    phonicsStep: 2,
    triads: [
      { id: 'mat-sat-map', words: ['mat', 'sat', 'map'] },
      { id: 'pin-tin-pan', words: ['pin', 'tin', 'pan'] },
      { id: 'tap-tip-tan', words: ['tap', 'tip', 'tan'] },
      { id: 'sit-pit-pat', words: ['sit', 'pit', 'pat'] },
      { id: 'mad-sad-man', words: ['mad', 'sad', 'man'] },
      { id: 'nap-nip-dip', words: ['nap', 'nip', 'dip'] },
    ],
  },
  // Level 2: Steps 1-4 (+ o, g, c, k, e, u, r, h)
  {
    phonicsStep: 4,
    triads: [
      { id: 'cat-cot-cut', words: ['cat', 'cot', 'cut'] },
      { id: 'dog-dig-dot', words: ['dog', 'dig', 'dot'] },
      { id: 'pen-pet-peg', words: ['pen', 'pet', 'peg'] },
      { id: 'hat-hot-hut', words: ['hat', 'hot', 'hut'] },
      { id: 'run-rug-mug', words: ['run', 'rug', 'mug'] },
      { id: 'cup-cap-cop', words: ['cup', 'cap', 'cop'] },
      { id: 'hen-men-ten', words: ['hen', 'men', 'ten'] },
    ],
  },
  // Level 3: Steps 1-7 (all 26 single letters + blends)
  {
    phonicsStep: 7,
    triads: [
      { id: 'bat-bed-bus', words: ['bat', 'bed', 'bus'] },
      { id: 'box-fox-fix', words: ['box', 'fox', 'fix'] },
      { id: 'van-fan-man', words: ['van', 'fan', 'man'] },
      { id: 'log-leg-bug', words: ['log', 'leg', 'bug'] },
      { id: 'frog-flag-flat', words: ['frog', 'flag', 'flat'] },
      { id: 'nest-rest-best', words: ['nest', 'rest', 'best'] },
      { id: 'drum-drop-drip', words: ['drum', 'drop', 'drip'] },
      { id: 'hand-sand-land', words: ['hand', 'sand', 'land'] },
    ],
  },
  // Level 4: Step 8 (digraphs sh, ch, th, ck)
  {
    phonicsStep: 8,
    triads: [
      { id: 'ship-shop-chip', words: ['ship', 'shop', 'chip'] },
      { id: 'chin-shin-thin', words: ['chin', 'shin', 'thin'] },
      { id: 'chat-that-shed', words: ['chat', 'that', 'shed'] },
      { id: 'moth-math-path', words: ['moth', 'math', 'path'] },
      { id: 'back-pack-sack', words: ['back', 'pack', 'sack'] },
      { id: 'rock-lock-sock', words: ['rock', 'lock', 'sock'] },
      { id: 'duck-luck-tuck', words: ['duck', 'luck', 'tuck'] },
      { id: 'fish-dish-wish', words: ['fish', 'dish', 'wish'] },
    ],
  },
  // Level 5: Step 9 (final-e a_e, i_e, o_e, u_e)
  {
    phonicsStep: 9,
    triads: [
      { id: 'cake-lake-make', words: ['cake', 'lake', 'make'] },
      { id: 'bike-bite-kite', words: ['bike', 'bite', 'kite'] },
      { id: 'bone-cone-tone', words: ['bone', 'cone', 'tone'] },
      { id: 'rose-nose-hose', words: ['rose', 'nose', 'hose'] },
      { id: 'wave-cave-save', words: ['wave', 'cave', 'save'] },
      { id: 'cube-tube-tune', words: ['cube', 'tube', 'tune'] },
      { id: 'game-gate-gave', words: ['game', 'gate', 'gave'] },
      { id: 'slide-glide-slime', words: ['slide', 'glide', 'slime'] },
    ],
  },
  // Level 6: Step 10 (vowel teams ai, ee, ea, oa, oo)
  {
    phonicsStep: 10,
    triads: [
      { id: 'rain-pain-tail', words: ['rain', 'pain', 'tail'] },
      { id: 'snail-trail-train', words: ['snail', 'trail', 'train'] },
      { id: 'seed-feed-weed', words: ['seed', 'feed', 'weed'] },
      { id: 'leaf-meal-seal', words: ['leaf', 'meal', 'seal'] },
      { id: 'goat-boat-coat', words: ['goat', 'boat', 'coat'] },
      { id: 'soap-road-toad', words: ['soap', 'road', 'toad'] },
      { id: 'moon-soon-spoon', words: ['moon', 'soon', 'spoon'] },
      { id: 'pool-cool-tool', words: ['pool', 'cool', 'tool'] },
    ],
  },
  // Level 7: Step 11 (ng, wh, ay, igh)
  {
    phonicsStep: 11,
    triads: [
      { id: 'ring-king-sing', words: ['ring', 'king', 'sing'] },
      { id: 'wing-song-long', words: ['wing', 'song', 'long'] },
      { id: 'whip-when-whisk', words: ['whip', 'when', 'whisk'] },
      { id: 'whale-wheat-white', words: ['whale', 'wheat', 'white'] },
      { id: 'day-hay-say', words: ['day', 'hay', 'say'] },
      { id: 'play-stay-tray', words: ['play', 'stay', 'tray'] },
      { id: 'light-night-right', words: ['light', 'night', 'right'] },
      { id: 'strong-string-spring', words: ['strong', 'string', 'spring'] },
    ],
  },
  // Level 8: Step 12 (ow, ou, oi)
  {
    phonicsStep: 12,
    triads: [
      { id: 'cow-how-now', words: ['cow', 'how', 'now'] },
      { id: 'down-town-brown', words: ['down', 'town', 'brown'] },
      { id: 'snow-grow-slow', words: ['snow', 'grow', 'slow'] },
      { id: 'crow-glow-show', words: ['crow', 'glow', 'show'] },
      { id: 'cloud-loud-proud', words: ['cloud', 'loud', 'proud'] },
      { id: 'round-sound-found', words: ['round', 'sound', 'found'] },
      { id: 'coin-join-boil', words: ['coin', 'join', 'boil'] },
      { id: 'soil-foil-coil', words: ['soil', 'foil', 'coil'] },
    ],
  },
  // Level 9 (past): Step 13 (ar, or, er)
  {
    phonicsStep: 13,
    triads: [
      { id: 'car-bar-star', words: ['car', 'bar', 'star'] },
      { id: 'barn-dark-farm', words: ['barn', 'dark', 'farm'] },
      { id: 'park-part-sharp', words: ['park', 'part', 'sharp'] },
      { id: 'corn-born-horn', words: ['corn', 'born', 'horn'] },
      { id: 'fork-fort-short', words: ['fork', 'fort', 'short'] },
      { id: 'storm-north-sport', words: ['storm', 'north', 'sport'] },
      { id: 'fern-herd-verb', words: ['fern', 'herd', 'verb'] },
      { id: 'yard-card-cart', words: ['yard', 'card', 'cart'] },
    ],
  },
  // Level 10 (past): Step 13 mixed cross-pattern minimal contrasts
  {
    phonicsStep: 13,
    triads: [
      { id: 'ship-sheep-shop', words: ['ship', 'sheep', 'shop'] },
      { id: 'coat-cart-corn', words: ['coat', 'cart', 'corn'] },
      { id: 'rain-ring-right', words: ['rain', 'ring', 'right'] },
      { id: 'light-like-lake', words: ['light', 'like', 'lake'] },
      { id: 'cloud-clown-crown', words: ['cloud', 'clown', 'crown'] },
      { id: 'star-stay-start', words: ['star', 'stay', 'start'] },
      { id: 'chin-coin-corn', words: ['chin', 'coin', 'corn'] },
      { id: 'fern-fork-farm', words: ['fern', 'fork', 'farm'] },
    ],
  },
];

export const ALL_WORDS: readonly string[] = [...new Set(TIERS.flatMap((tier) => tier.triads.flatMap((t) => t.words)))];
