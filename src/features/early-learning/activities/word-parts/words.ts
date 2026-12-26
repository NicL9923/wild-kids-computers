export type AffixKind = 'prefix' | 'suffix';

export interface WordPartItem {
  readonly word: string;
  readonly base: string;
  readonly affix: string;
  readonly kind: AffixKind;
  readonly group: 'computer' | 'everyday';
  /** Distractor affixes guaranteed not to form a competing word that matches the clue. */
  readonly distractors: readonly string[];
}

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

export const ALL_ITEMS: readonly WordPartItem[] = [
  ...COMPUTER_PREFIX_ITEMS,
  ...COMPUTER_SUFFIX_ITEMS,
  ...EVERYDAY_ITEMS,
];
