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

  it('matches spoken shape names to their drawn outlines in every step', () => {
    const problems: string[] = [];
    for (const guide of SHAPE_GUIDES) {
      for (const [index, step] of guide.steps.entries()) {
        const prompt = step.prompt.text.toLowerCase();
        const rects = step.shapes.filter((shape) => shape.kind === 'rect');
        if (/\bsquare\b/.test(prompt) && !/\brectangle\b/.test(prompt)) {
          const squares = rects.filter((rect) => rect.width === rect.height);
          const expectedSquares = /\btwo square\b/.test(prompt) ? 2 : 1;
          if (squares.length < expectedSquares) {
            problems.push(
              `${guide.id} step ${index + 1}: expected ${expectedSquares} square(s), found ${squares.length}`,
            );
          }
          // Single-square steps should not draw a non-square rectangle.
          if (expectedSquares === 1 && !/\bchimney\b/.test(prompt)) {
            for (const rect of rects) {
              if (rect.width !== rect.height) {
                problems.push(`${guide.id} step ${index + 1}: says square but drew ${rect.width}x${rect.height}`);
              }
            }
          }
        }
        if (/\brectangle\b/.test(prompt) && !/\bsquare\b/.test(prompt)) {
          for (const rect of rects) {
            if (rect.width === rect.height) {
              problems.push(`${guide.id} step ${index + 1}: says rectangle but drew ${rect.width}x${rect.height}`);
            }
          }
        }
        if (/\boval\b/.test(prompt)) {
          const hasOval = step.shapes.some((shape) => shape.kind === 'ellipse' && shape.rx !== shape.ry);
          if (!hasOval) problems.push(`${guide.id} step ${index + 1}: says oval without a non-circular ellipse`);
        }
        if (/\bcircle\b/.test(prompt)) {
          const hasCircle = step.shapes.some((shape) => shape.kind === 'circle');
          if (!hasCircle) problems.push(`${guide.id} step ${index + 1}: says circle without a circle`);
        }
        if (/\btriangle\b/.test(prompt)) {
          const hasTriangle = step.shapes.some(
            (shape) => shape.kind === 'polygon' && shape.points.trim().split(/\s+/).length === 3,
          );
          if (!hasTriangle) problems.push(`${guide.id} step ${index + 1}: says triangle without a 3-point polygon`);
        }
      }
    }
    expect(problems).toEqual([]);
  });
});

describe('idea card accuracy', () => {
  it('asks for separate fade fills instead of a single three-color fade', () => {
    const sunset = IDEA_CARDS.find((card) => card.id === 'o-warm-sunset');
    expect(sunset).toBeDefined();
    expect(sunset?.text.text.toLowerCase()).not.toContain('blend orange, pink, and yellow with a fade fill');
    expect(sunset?.text.text.toLowerCase()).toContain('separate');
  });
});
