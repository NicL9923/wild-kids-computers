import { describe, expect, it } from 'vitest';
import { BANDS } from '../../../core/bands.ts';
import { DOCUMENT_HEIGHT, DOCUMENT_WIDTH } from '../../../core/paint/document.ts';
import { strings as emojiNames } from '../../../core/strings/shared/emoji.ts';
import { brushTips, paintEffects } from '../../../registry/paint.ts';
import { IDEA_CARDS, ideaCardsFor } from './ideaCards.ts';
import { SHAPE_GUIDES } from './shapeGuides.ts';

describe('idea cards', () => {
  it('has ten unique cards for every age band with bundled icons and valid targets', () => {
    const tipIds = new Set(brushTips.map((tip) => tip.id));
    const effectIds = new Set(paintEffects.map((effect) => effect.id));
    expect(new Set(IDEA_CARDS.map((card) => card.id)).size).toBe(IDEA_CARDS.length);

    const problems: string[] = [];
    for (const band of BANDS) {
      const cards = ideaCardsFor(band);
      expect(cards, band).toHaveLength(10);
      for (const card of cards) {
        if (!Object.hasOwn(emojiNames, card.icon)) problems.push(`${card.id}: missing icon ${card.icon}`);
        if (card.action.kind === 'stamp' && !Object.hasOwn(emojiNames, card.action.stampId)) {
          problems.push(`${card.id}: missing stamp ${card.action.stampId}`);
        } else if (card.action.kind === 'effect' && !effectIds.has(card.action.effectId)) {
          problems.push(`${card.id}: missing effect ${card.action.effectId}`);
        } else if (card.action.kind === 'tool' && card.action.tipId !== undefined && !tipIds.has(card.action.tipId)) {
          problems.push(`${card.id}: missing tip ${card.action.tipId}`);
        }
      }
    }
    expect(problems).toEqual([]);
  });
});

describe('shape guides', () => {
  it('provides five multi-step guides with icons and geometry inside the canvas', () => {
    expect(SHAPE_GUIDES.map((guide) => guide.id)).toEqual(['cat', 'house', 'fish', 'truck', 'robot']);
    const problems: string[] = [];
    for (const guide of SHAPE_GUIDES) {
      if (guide.icon !== undefined && !Object.hasOwn(emojiNames, guide.icon)) {
        problems.push(`${guide.id}: missing icon ${guide.icon}`);
      }
      if (guide.id === 'robot' && guide.icon === 'gear') {
        problems.push('robot: should draw the robot itself instead of a gear');
      }
      if (guide.steps.length < 4) problems.push(`${guide.id}: fewer than 4 steps`);
      for (const step of guide.steps) {
        if (step.shapes.length === 0) problems.push(`${guide.id}: empty step`);
        for (const shape of step.shapes) {
          if (shape.kind === 'circle') {
            if (
              shape.cx - shape.r < 0 ||
              shape.cx + shape.r > DOCUMENT_WIDTH ||
              shape.cy - shape.r < 0 ||
              shape.cy + shape.r > DOCUMENT_HEIGHT
            ) {
              problems.push(`${guide.id}: circle out of bounds`);
            }
          } else if (shape.kind === 'rect') {
            if (
              shape.x < 0 ||
              shape.y < 0 ||
              shape.x + shape.width > DOCUMENT_WIDTH ||
              shape.y + shape.height > DOCUMENT_HEIGHT
            ) {
              problems.push(`${guide.id}: rect out of bounds`);
            }
          }
        }
      }
    }
    expect(problems).toEqual([]);
  });
});
