import { fitText, textPath } from '../../glyphs.ts';
import { drawPath, previewStroke } from '../../preview.ts';
import { EMPTY_RECT } from '../../rect.ts';
import { defineTool } from '../../types.ts';

/**
 * Places text. The text starts at the pointer, with the middle of its capitals level with it,
 * and follows the pointer until the stroke ends. The tool size is the height of a capital. Lines
 * wrap, move, and if need be shrink, so that every letter lands on the paper.
 */
export default defineTool({
  id: 'text',
  order: 6,
  stroke: (ctx) => {
    const text = ctx.settings.text;
    const { size, color } = ctx.settings;
    return previewStroke(ctx, (_from, at) => {
      if (text === undefined || text.content === '') return EMPTY_RECT;
      const { width, height } = ctx.doc;
      const fit = fitText(text.font, text.content, size, at.x, at.y - size / 2, width, height);
      return drawPath(ctx, textPath(text.font, fit.text, fit.size, fit.x, fit.y), color);
    });
  },
});
