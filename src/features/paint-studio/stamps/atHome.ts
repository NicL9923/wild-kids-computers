import { defineStampCategory } from '../stampCategory.ts';
import { strings } from './strings.ts';

export default defineStampCategory({
  id: 'atHome',
  order: 130,
  title: strings.atHome,
  icon: 'couch',
  stamps: [
    'bed',
    'chair',
    'couch',
    'door',
    'window',
    'tv',
    'bathtub',
    'toothbrush',
    'broom',
    'soap',
    'sponge',
    'alarm-clock',
    'mirror',
    'candle',
    'watch',
    'radio',
    'spoon',
    'fork-and-knife',
    'plate',
    'picture',
    'envelope',
    'baby-bottle',
  ],
});
