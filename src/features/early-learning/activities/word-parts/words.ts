export type AffixKind = 'prefix' | 'suffix';

export interface WordPartItem {
  readonly word: string;
  readonly base: string;
  readonly affix: string;
  readonly kind: AffixKind;
  readonly group: 'early-prefix' | 'early-inflection' | 'early-suffix' | 'computer' | 'everyday' | 'root';
  /** Distractor affixes/roots guaranteed not to form a competing word that matches the clue. */
  readonly distractors: readonly string[];
}

export interface SplitWordItem {
  readonly word: string;
  readonly parts: readonly [string, string, string];
  readonly spares: readonly [string, string];
}

/** Ages 6 to 8: common prefixes un- and re- (L.K.4b - L.2.4b). */
export const EARLY_PREFIX_ITEMS: readonly WordPartItem[] = [
  {
    word: 'unhappy',
    base: 'happy',
    affix: 'un',
    kind: 'prefix',
    group: 'early-prefix',
    distractors: ['re', 'pre', 'dis'],
  },
  {
    word: 'unpack',
    base: 'pack',
    affix: 'un',
    kind: 'prefix',
    group: 'early-prefix',
    distractors: ['re', 'pre', 'dis'],
  },
  { word: 'untie', base: 'tie', affix: 'un', kind: 'prefix', group: 'early-prefix', distractors: ['re', 'pre', 'mis'] },
  {
    word: 'unkind',
    base: 'kind',
    affix: 'un',
    kind: 'prefix',
    group: 'early-prefix',
    distractors: ['re', 'pre', 'mis'],
  },
  { word: 'undo', base: 'do', affix: 'un', kind: 'prefix', group: 'early-prefix', distractors: ['re', 'pre', 'dis'] },
  { word: 'redo', base: 'do', affix: 're', kind: 'prefix', group: 'early-prefix', distractors: ['un', 'pre', 'mis'] },
  {
    word: 'reopen',
    base: 'open',
    affix: 're',
    kind: 'prefix',
    group: 'early-prefix',
    distractors: ['un', 'pre', 'dis'],
  },
  {
    word: 'rewrite',
    base: 'write',
    affix: 're',
    kind: 'prefix',
    group: 'early-prefix',
    distractors: ['un', 'pre', 'dis'],
  },
  {
    word: 'rebuild',
    base: 'build',
    affix: 're',
    kind: 'prefix',
    group: 'early-prefix',
    distractors: ['un', 'pre', 'mis'],
  },
  {
    word: 'reload',
    base: 'load',
    affix: 're',
    kind: 'prefix',
    group: 'early-prefix',
    distractors: ['un', 'pre', 'up'],
  },
];

/** Ages 6 to 8: inflectional endings -s, -ing, and -ed. */
export const EARLY_INFLECTION_ITEMS: readonly WordPartItem[] = [
  {
    word: 'cats',
    base: 'cat',
    affix: 's',
    kind: 'suffix',
    group: 'early-inflection',
    distractors: ['ing', 'ed', 'ful'],
  },
  {
    word: 'frogs',
    base: 'frog',
    affix: 's',
    kind: 'suffix',
    group: 'early-inflection',
    distractors: ['ing', 'ed', 'less'],
  },
  {
    word: 'books',
    base: 'book',
    affix: 's',
    kind: 'suffix',
    group: 'early-inflection',
    distractors: ['ing', 'ed', 'ful'],
  },
  {
    word: 'jumping',
    base: 'jump',
    affix: 'ing',
    kind: 'suffix',
    group: 'early-inflection',
    distractors: ['ed', 's', 'less'],
  },
  {
    word: 'playing',
    base: 'play',
    affix: 'ing',
    kind: 'suffix',
    group: 'early-inflection',
    distractors: ['ed', 's', 'less'],
  },
  {
    word: 'helping',
    base: 'help',
    affix: 'ing',
    kind: 'suffix',
    group: 'early-inflection',
    distractors: ['ed', 's', 'less'],
  },
  {
    word: 'reading',
    base: 'read',
    affix: 'ing',
    kind: 'suffix',
    group: 'early-inflection',
    distractors: ['ed', 's', 'ful'],
  },
  {
    word: 'jumped',
    base: 'jump',
    affix: 'ed',
    kind: 'suffix',
    group: 'early-inflection',
    distractors: ['ing', 's', 'less'],
  },
  {
    word: 'played',
    base: 'play',
    affix: 'ed',
    kind: 'suffix',
    group: 'early-inflection',
    distractors: ['ing', 's', 'less'],
  },
  {
    word: 'helped',
    base: 'help',
    affix: 'ed',
    kind: 'suffix',
    group: 'early-inflection',
    distractors: ['ing', 's', 'less'],
  },
  {
    word: 'packed',
    base: 'pack',
    affix: 'ed',
    kind: 'suffix',
    group: 'early-inflection',
    distractors: ['ing', 's', 'ful'],
  },
];

/** Ages 6 to 8: common suffixes -ful and -less. */
export const EARLY_SUFFIX_ITEMS: readonly WordPartItem[] = [
  {
    word: 'careful',
    base: 'care',
    affix: 'ful',
    kind: 'suffix',
    group: 'early-suffix',
    distractors: ['less', 'ing', 'ed'],
  },
  {
    word: 'careless',
    base: 'care',
    affix: 'less',
    kind: 'suffix',
    group: 'early-suffix',
    distractors: ['ful', 'ing', 'ed'],
  },
  {
    word: 'helpful',
    base: 'help',
    affix: 'ful',
    kind: 'suffix',
    group: 'early-suffix',
    distractors: ['less', 'ing', 'ed'],
  },
  {
    word: 'helpless',
    base: 'help',
    affix: 'less',
    kind: 'suffix',
    group: 'early-suffix',
    distractors: ['ful', 'ing', 'ed'],
  },
  {
    word: 'playful',
    base: 'play',
    affix: 'ful',
    kind: 'suffix',
    group: 'early-suffix',
    distractors: ['less', 'ing', 'ed'],
  },
  {
    word: 'fearless',
    base: 'fear',
    affix: 'less',
    kind: 'suffix',
    group: 'early-suffix',
    distractors: ['ful', 'ing', 'ed'],
  },
  {
    word: 'painless',
    base: 'pain',
    affix: 'less',
    kind: 'suffix',
    group: 'early-suffix',
    distractors: ['ful', 'ing', 'ed'],
  },
  {
    word: 'hopeful',
    base: 'hope',
    affix: 'ful',
    kind: 'suffix',
    group: 'early-suffix',
    distractors: ['less', 'ing', 'ed'],
  },
];

export const COMPUTER_PREFIX_ITEMS: readonly WordPartItem[] = [
  { word: 'undo', base: 'do', affix: 'un', kind: 'prefix', group: 'computer', distractors: ['re', 'pre', 'dis'] },
  { word: 'redo', base: 'do', affix: 're', kind: 'prefix', group: 'computer', distractors: ['un', 'pre', 'mis'] },
  { word: 'reopen', base: 'open', affix: 're', kind: 'prefix', group: 'computer', distractors: ['un', 'pre', 'dis'] },
  { word: 'rename', base: 'name', affix: 're', kind: 'prefix', group: 'computer', distractors: ['un', 'pre', 'mis'] },
  { word: 'resize', base: 'size', affix: 're', kind: 'prefix', group: 'computer', distractors: ['un', 'pre', 'dis'] },
  { word: 'unlock', base: 'lock', affix: 'un', kind: 'prefix', group: 'computer', distractors: ['re', 'pre', 'mis'] },
  { word: 'preview', base: 'view', affix: 'pre', kind: 'prefix', group: 'computer', distractors: ['re', 'un', 'dis'] },
  { word: 'upload', base: 'load', affix: 'up', kind: 'prefix', group: 'computer', distractors: ['down', 're', 'un'] },
  { word: 'download', base: 'load', affix: 'down', kind: 'prefix', group: 'computer', distractors: ['up', 're', 'un'] },
  { word: 'reload', base: 'load', affix: 're', kind: 'prefix', group: 'computer', distractors: ['un', 'pre', 'up'] },
  { word: 'restart', base: 'start', affix: 're', kind: 'prefix', group: 'computer', distractors: ['un', 'pre', 'dis'] },
  { word: 'rebuild', base: 'build', affix: 're', kind: 'prefix', group: 'computer', distractors: ['un', 'pre', 'mis'] },
];

export const COMPUTER_SUFFIX_ITEMS: readonly WordPartItem[] = [
  {
    word: 'printer',
    base: 'print',
    affix: 'er',
    kind: 'suffix',
    group: 'computer',
    distractors: ['ful', 'less', 'ly'],
  },
  { word: 'folder', base: 'fold', affix: 'er', kind: 'suffix', group: 'computer', distractors: ['ful', 'less', 'ly'] },
  {
    word: 'painter',
    base: 'paint',
    affix: 'er',
    kind: 'suffix',
    group: 'computer',
    distractors: ['ful', 'less', 'ly'],
  },
  { word: 'helper', base: 'help', affix: 'er', kind: 'suffix', group: 'computer', distractors: ['ful', 'less', 'ly'] },
  { word: 'player', base: 'play', affix: 'er', kind: 'suffix', group: 'computer', distractors: ['ful', 'less', 'ly'] },
  { word: 'viewer', base: 'view', affix: 'er', kind: 'suffix', group: 'computer', distractors: ['ful', 'less', 'ly'] },
  {
    word: 'speaker',
    base: 'speak',
    affix: 'er',
    kind: 'suffix',
    group: 'computer',
    distractors: ['ful', 'less', 'ly'],
  },
  {
    word: 'checker',
    base: 'check',
    affix: 'er',
    kind: 'suffix',
    group: 'computer',
    distractors: ['ful', 'less', 'ly'],
  },
];

export const EVERYDAY_ITEMS: readonly WordPartItem[] = [
  { word: 'unhappy', base: 'happy', affix: 'un', kind: 'prefix', group: 'everyday', distractors: ['re', 'pre', 'dis'] },
  { word: 'preheat', base: 'heat', affix: 'pre', kind: 'prefix', group: 'everyday', distractors: ['re', 'un', 'mis'] },
  { word: 'rewrite', base: 'write', affix: 're', kind: 'prefix', group: 'everyday', distractors: ['un', 'pre', 'dis'] },
  { word: 'unpack', base: 'pack', affix: 'un', kind: 'prefix', group: 'everyday', distractors: ['re', 'pre', 'dis'] },
  { word: 'untie', base: 'tie', affix: 'un', kind: 'prefix', group: 'everyday', distractors: ['re', 'pre', 'mis'] },
  { word: 'unkind', base: 'kind', affix: 'un', kind: 'prefix', group: 'everyday', distractors: ['re', 'pre', 'mis'] },
  {
    word: 'disagree',
    base: 'agree',
    affix: 'dis',
    kind: 'prefix',
    group: 'everyday',
    distractors: ['re', 'pre', 'un'],
  },
  { word: 'misread', base: 'read', affix: 'mis', kind: 'prefix', group: 'everyday', distractors: ['re', 'pre', 'un'] },
  {
    word: 'misspell',
    base: 'spell',
    affix: 'mis',
    kind: 'prefix',
    group: 'everyday',
    distractors: ['re', 'pre', 'dis'],
  },
  { word: 'careful', base: 'care', affix: 'ful', kind: 'suffix', group: 'everyday', distractors: ['less', 'ly', 'er'] },
  {
    word: 'careless',
    base: 'care',
    affix: 'less',
    kind: 'suffix',
    group: 'everyday',
    distractors: ['ful', 'ly', 'er'],
  },
  {
    word: 'painless',
    base: 'pain',
    affix: 'less',
    kind: 'suffix',
    group: 'everyday',
    distractors: ['ful', 'ly', 'ness'],
  },
  { word: 'helpful', base: 'help', affix: 'ful', kind: 'suffix', group: 'everyday', distractors: ['less', 'ly', 'er'] },
  {
    word: 'fearless',
    base: 'fear',
    affix: 'less',
    kind: 'suffix',
    group: 'everyday',
    distractors: ['ful', 'ly', 'ness'],
  },
  {
    word: 'kindness',
    base: 'kind',
    affix: 'ness',
    kind: 'suffix',
    group: 'everyday',
    distractors: ['ful', 'less', 'ly'],
  },
  {
    word: 'slowly',
    base: 'slow',
    affix: 'ly',
    kind: 'suffix',
    group: 'everyday',
    distractors: ['ful', 'less', 'ness'],
  },
  {
    word: 'readable',
    base: 'read',
    affix: 'able',
    kind: 'suffix',
    group: 'everyday',
    distractors: ['ful', 'less', 'ness'],
  },
  {
    word: 'washable',
    base: 'wash',
    affix: 'able',
    kind: 'suffix',
    group: 'everyday',
    distractors: ['ful', 'less', 'ness'],
  },
];

/** Ages 9 to 12: multi-part long words split into prefix, base, and suffix (RF.4.3a). */
export const SPLIT_WORD_ITEMS: readonly SplitWordItem[] = [
  { word: 'unhelpful', parts: ['un', 'help', 'ful'], spares: ['re', 'less'] },
  { word: 'replaying', parts: ['re', 'play', 'ing'], spares: ['un', 'ed'] },
  { word: 'carelessness', parts: ['care', 'less', 'ness'], spares: ['ful', 'ly'] },
  { word: 'previewing', parts: ['pre', 'view', 'ing'], spares: ['re', 'ed'] },
  { word: 'unkindness', parts: ['un', 'kind', 'ness'], spares: ['re', 'ly'] },
  { word: 'rebuilding', parts: ['re', 'build', 'ing'], spares: ['un', 'ed'] },
  { word: 'disagreement', parts: ['dis', 'agree', 'ment'], spares: ['re', 'ness'] },
  { word: 'misreading', parts: ['mis', 'read', 'ing'], spares: ['re', 'ed'] },
  { word: 'unpacked', parts: ['un', 'pack', 'ed'], spares: ['re', 'ing'] },
  { word: 'helpfulness', parts: ['help', 'ful', 'ness'], spares: ['less', 'ly'] },
  { word: 'repainted', parts: ['re', 'paint', 'ed'], spares: ['un', 'ing'] },
  { word: 'unlocking', parts: ['un', 'lock', 'ing'], spares: ['re', 'ed'] },
  { word: 'unreadable', parts: ['un', 'read', 'able'], spares: ['re', 'less'] },
  { word: 'fearlessly', parts: ['fear', 'less', 'ly'], spares: ['ful', 'ness'] },
];

/** Ages 9 to 12: Greek and Latin roots (L.4.4b, L.5.4b). */
export const ROOT_ITEMS: readonly WordPartItem[] = [
  {
    word: 'telephone',
    base: 'phone',
    affix: 'tele',
    kind: 'prefix',
    group: 'root',
    distractors: ['geo', 'bio', 'micro'],
  },
  {
    word: 'telegraph',
    base: 'graph',
    affix: 'tele',
    kind: 'prefix',
    group: 'root',
    distractors: ['auto', 'bio', 'geo'],
  },
  {
    word: 'autograph',
    base: 'auto',
    affix: 'graph',
    kind: 'suffix',
    group: 'root',
    distractors: ['port', 'phone', 'scope'],
  },
  {
    word: 'photograph',
    base: 'photo',
    affix: 'graph',
    kind: 'suffix',
    group: 'root',
    distractors: ['port', 'scope', 'meter'],
  },
  {
    word: 'transport',
    base: 'trans',
    affix: 'port',
    kind: 'suffix',
    group: 'root',
    distractors: ['graph', 'spect', 'dict'],
  },
  { word: 'portable', base: 'able', affix: 'port', kind: 'prefix', group: 'root', distractors: ['aud', 'vis', 'rupt'] },
  { word: 'biology', base: 'logy', affix: 'bio', kind: 'prefix', group: 'root', distractors: ['geo', 'tele', 'therm'] },
  {
    word: 'geography',
    base: 'graphy',
    affix: 'geo',
    kind: 'prefix',
    group: 'root',
    distractors: ['bio', 'auto', 'photo'],
  },
  {
    word: 'microscope',
    base: 'scope',
    affix: 'micro',
    kind: 'prefix',
    group: 'root',
    distractors: ['tele', 'bio', 'auto'],
  },
  { word: 'inspect', base: 'in', affix: 'spect', kind: 'suffix', group: 'root', distractors: ['port', 'dict', 'rupt'] },
  {
    word: 'predict',
    base: 'pre',
    affix: 'dict',
    kind: 'suffix',
    group: 'root',
    distractors: ['port', 'spect', 'struct'],
  },
  {
    word: 'construct',
    base: 'con',
    affix: 'struct',
    kind: 'suffix',
    group: 'root',
    distractors: ['port', 'rupt', 'dict'],
  },
  { word: 'audible', base: 'ible', affix: 'aud', kind: 'prefix', group: 'root', distractors: ['vis', 'port', 'rupt'] },
  { word: 'visible', base: 'ible', affix: 'vis', kind: 'prefix', group: 'root', distractors: ['aud', 'port', 'dict'] },
];

export const ALL_ITEMS: readonly WordPartItem[] = [
  ...COMPUTER_PREFIX_ITEMS,
  ...COMPUTER_SUFFIX_ITEMS,
  ...EVERYDAY_ITEMS,
];

export const EARLY_ALL_ITEMS: readonly WordPartItem[] = [
  ...EARLY_PREFIX_ITEMS,
  ...EARLY_INFLECTION_ITEMS,
  ...EARLY_SUFFIX_ITEMS,
];

export const ALL_WORD_PART_ITEMS: readonly WordPartItem[] = [
  ...ALL_ITEMS,
  ...EARLY_INFLECTION_ITEMS,
  ...EARLY_SUFFIX_ITEMS.filter((item) => !ALL_ITEMS.some((existing) => existing.word === item.word)),
  ...ROOT_ITEMS,
];
