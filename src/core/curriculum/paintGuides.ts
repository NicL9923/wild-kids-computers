import type { PaintGuide } from './catalog/schema.ts';

interface GuidePoint {
  readonly x: number;
  readonly y: number;
}

interface GuideLine {
  readonly from: GuidePoint;
  readonly to: GuidePoint;
  readonly color: { readonly r: number; readonly g: number; readonly b: number; readonly a: number };
  readonly width: number;
}

export interface PaintGuidePicture {
  readonly kind: 'lines';
  readonly width: number;
  readonly height: number;
  readonly lines: readonly GuideLine[];
}

const CANVAS_WIDTH = 1600;
const CANVAS_HEIGHT = 1000;
const GUIDE_COLOR = { r: 194, g: 202, b: 212, a: 255 } as const;
const GUIDE_WIDTH = 4;

function rect(x: number, y: number, w: number, h: number): GuideLine[] {
  const topLeft = { x, y };
  const topRight = { x: x + w, y };
  const bottomRight = { x: x + w, y: y + h };
  const bottomLeft = { x, y: y + h };
  return [
    { from: topLeft, to: topRight, color: GUIDE_COLOR, width: GUIDE_WIDTH },
    { from: topRight, to: bottomRight, color: GUIDE_COLOR, width: GUIDE_WIDTH },
    { from: bottomRight, to: bottomLeft, color: GUIDE_COLOR, width: GUIDE_WIDTH },
    { from: bottomLeft, to: topLeft, color: GUIDE_COLOR, width: GUIDE_WIDTH },
  ];
}

/**
 * Light starting lines for Field guide drawing tasks sent to the paint studio.
 * Compatible with `openPaintStudioWith({ kind: 'lines', ... })`.
 */
export function buildPaintGuide(guide: PaintGuide): PaintGuidePicture {
  switch (guide) {
    case 'blank':
      return { kind: 'lines', width: CANVAS_WIDTH, height: CANVAS_HEIGHT, lines: [] };
    case 'storyboard': {
      // Three side-by-side panels with a lower caption area.
      const margin = 80;
      const gap = 50;
      const panelWidth = (CANVAS_WIDTH - margin * 2 - gap * 2) / 3;
      const panelTop = 120;
      const panelHeight = 760;
      const captionLineY = panelTop + 580;
      const lines: GuideLine[] = [];
      for (let i = 0; i < 3; i += 1) {
        const x = margin + i * (panelWidth + gap);
        lines.push(...rect(x, panelTop, panelWidth, panelHeight));
        lines.push({
          from: { x, y: captionLineY },
          to: { x: x + panelWidth, y: captionLineY },
          color: GUIDE_COLOR,
          width: GUIDE_WIDTH,
        });
      }
      return { kind: 'lines', width: CANVAS_WIDTH, height: CANVAS_HEIGHT, lines };
    }
    case 'columns': {
      // Three tall columns with a header divider line across the top.
      const margin = 80;
      const top = 100;
      const width = CANVAS_WIDTH - margin * 2;
      const height = CANVAS_HEIGHT - top * 2;
      const columnWidth = width / 3;
      const lines: GuideLine[] = [
        ...rect(margin, top, width, height),
        {
          from: { x: margin, y: top + 120 },
          to: { x: margin + width, y: top + 120 },
          color: GUIDE_COLOR,
          width: GUIDE_WIDTH,
        },
        {
          from: { x: margin + columnWidth, y: top },
          to: { x: margin + columnWidth, y: top + height },
          color: GUIDE_COLOR,
          width: GUIDE_WIDTH,
        },
        {
          from: { x: margin + columnWidth * 2, y: top },
          to: { x: margin + columnWidth * 2, y: top + height },
          color: GUIDE_COLOR,
          width: GUIDE_WIDTH,
        },
      ];
      return { kind: 'lines', width: CANVAS_WIDTH, height: CANVAS_HEIGHT, lines };
    }
    case 'grid': {
      // 6 by 4 square grid for planning routes or maps.
      const cell = 180;
      const cols = 6;
      const rows = 4;
      const width = cell * cols;
      const height = cell * rows;
      const left = (CANVAS_WIDTH - width) / 2;
      const top = (CANVAS_HEIGHT - height) / 2;
      const lines: GuideLine[] = [];
      for (let c = 0; c <= cols; c += 1) {
        const x = left + c * cell;
        lines.push({
          from: { x, y: top },
          to: { x, y: top + height },
          color: GUIDE_COLOR,
          width: GUIDE_WIDTH,
        });
      }
      for (let r = 0; r <= rows; r += 1) {
        const y = top + r * cell;
        lines.push({
          from: { x: left, y },
          to: { x: left + width, y },
          color: GUIDE_COLOR,
          width: GUIDE_WIDTH,
        });
      }
      return { kind: 'lines', width: CANVAS_WIDTH, height: CANVAS_HEIGHT, lines };
    }
  }
}
