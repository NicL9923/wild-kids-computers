import { strings as emojiNames, type EmojiId } from '../../strings/shared/emoji.ts';

/**
 * Vector glyph IDs for Field Guide lessons whose concepts have no exact bundled Fluent Emoji
 * (digits 1 to 9, geometric shapes, arrows, analog clocks, and simple diagrams).
 */
export const FIELD_GUIDE_GLYPHS = [
  'digit-1',
  'digit-2',
  'digit-3',
  'digit-4',
  'digit-5',
  'digit-6',
  'digit-7',
  'digit-8',
  'digit-9',
  'shape-circle',
  'shape-triangle',
  'arrow-up',
  'arrow-down',
  'arrow-right',
  'arrow-left-right',
  'turn-right',
  'turn-left',
  'icon-pause',
  'trend-up',
  'trend-down',
  'clock-2-30',
  'clock-3-00',
  'clock-3-30',
  'clock-4-15',
  'organ-brain',
  'organ-lungs',
  'organ-ribs',
  'organ-skull',
  'sock-pair',
  'sock-stripe',
  'sock-dot',
  'sock-heart',
  'cup-picnic',
  'desk-laptop',
  'table-snack',
  'zone-sky',
  'zone-grass',
  'layer-front',
  'layer-behind',
  'towel-hand',
  'dollar-bill',
  'button-play',
  'button-next',
  'button-price',
  'button-buy',
  'bee-down-flower-right',
  'pot-on-tray',
  'hat-lost',
  'hat-found',
  'icon-river',
  'icon-bot',
  'icon-landmark',
  'icon-wallet',
  'icon-stethoscope',
  'icon-compass',
  'icon-bandage',
  'icon-spool',
  'icon-telescope',
  'icon-vote',
  'icon-scale',
  'icon-scroll',
  'icon-ban',
  'icon-cooking-pot',
  'icon-map-pin',
  'icon-fist',
  'icon-hole',
  'icon-bridge',
  'icon-sad-face',
  'icon-eye-off',
  'icon-raised-hand',
  'icon-shopping-bag',
  'icon-handshake',
  'book-wide',
  'book-narrow',
  'dog-food-bowl',
  'dog-leash',
  'line-thick',
  'line-thin',
  'line-wavy',
  'tree-near',
  'tree-far',
  'world-map',
  'world-map-equator',
  'world-map-poles',
  'world-map-oceans',
] as const;

export type FieldGuideGlyphId = (typeof FIELD_GUIDE_GLYPHS)[number];
export type CatalogIconId = EmojiId | FieldGuideGlyphId;

const glyphSet = new Set<string>(FIELD_GUIDE_GLYPHS);

export function isEmojiId(value: string): value is EmojiId {
  return Object.hasOwn(emojiNames, value);
}

function isFieldGuideGlyphId(value: string): value is FieldGuideGlyphId {
  return glyphSet.has(value);
}

export function isCatalogIconId(value: string): value is CatalogIconId {
  return isEmojiId(value) || isFieldGuideGlyphId(value);
}
