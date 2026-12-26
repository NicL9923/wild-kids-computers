import { createDocument, DOCUMENT_HEIGHT, DOCUMENT_WIDTH } from '../../core/paint/document.ts';
import { outlines } from '../../core/curriculum/outlines.ts';
import type { Page } from '../../core/curriculum/journal.ts';
import type { TopicId } from '../../core/curriculum/topicIds.ts';
import type { EncodedPicture } from '../paint-studio/studio/autosave.ts';
import { encodePicture } from '../paint-studio/studio/pictureFile.ts';
import { OUTLINE_WIDTH, PAGE_HEIGHT, PAGE_WIDTH, palette } from './GuideArt.tsx';

/** The color a `var(--token)` stands for on this page, for drawing outside the stylesheet. */
function resolve(css: `var(--${string})`): string {
  const token = /^var\((--[\w-]+)\)$/.exec(css)?.[1];
  const value = token && getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  if (!value) throw new Error(`No color for ${css}.`);
  return value;
}

/** A coloring page as gallery files, drawn the way the screen shows it. */
export function encodeColoring(topic: TopicId, page: Page): Promise<EncodedPicture> {
  const canvas = new OffscreenCanvas(DOCUMENT_WIDTH, DOCUMENT_HEIGHT);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (context === null) throw new Error('This browser cannot draw on an offscreen canvas.');
  context.scale(DOCUMENT_WIDTH / PAGE_WIDTH, DOCUMENT_HEIGHT / PAGE_HEIGHT);
  context.fillStyle = resolve(palette.white);
  context.fillRect(0, 0, PAGE_WIDTH, PAGE_HEIGHT);
  context.lineJoin = 'round';
  context.lineCap = 'round';
  context.strokeStyle = resolve('var(--wk-color-text)');
  context.lineWidth = OUTLINE_WIDTH;
  outlines[topic].forEach((d, index) => {
    const shape = new Path2D(d);
    context.fillStyle = resolve(palette[page.fills[index] ?? 'white']);
    // A canvas fill takes a path, not a value to repeat.
    // oxlint-disable-next-line unicorn/no-array-fill-with-reference-type
    context.fill(shape);
    context.stroke(shape);
  });
  for (const line of page.lines) {
    context.strokeStyle = resolve(palette[line.color]);
    context.lineWidth = line.width;
    context.beginPath();
    line.points.forEach(([x, y], index) => (index ? context.lineTo(x, y) : context.moveTo(x, y)));
    context.stroke();
  }
  const paper = createDocument();
  paper.paint.data.set(context.getImageData(0, 0, DOCUMENT_WIDTH, DOCUMENT_HEIGHT).data);
  return encodePicture(paper, null);
}
