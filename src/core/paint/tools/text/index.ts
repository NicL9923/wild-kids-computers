import { textPath } from '../../glyphs.ts';
import type { Path } from '../../path.ts';
import { drawPath, previewStroke } from '../../preview.ts';
import { EMPTY_RECT } from '../../rect.ts';
import { defineTool } from '../../types.ts';

/**
 * Places text. The text starts at the pointer, with the middle of its capitals level with it,
 * and follows the pointer until the stroke ends. The tool size is the height of a capital.
 */
export default defineTool({
  id: 'text',
  order: 6,
  stroke: (ctx) => {
    const text = ctx.settings.text;
    const { size, color } = ctx.settings;
    let cached: Path | null = null;
    return previewStroke(ctx, (_from, at) => {
      if (text === undefined || text.content === '') return EMPTY_RECT;
      cached ??= textPath(text.font, text.content, size, 0, 0);
      return drawPath(ctx, cached.transform(1, 0, 0, 1, at.x, at.y - size / 2), color);
    });
  },
});
