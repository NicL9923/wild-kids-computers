import { readdirSync } from 'node:fs';
import { cpus } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { rgba } from '../src/core/paint/color.ts';
import { createDocument, DOCUMENT_HEIGHT, DOCUMENT_WIDTH, type PaintDocument } from '../src/core/paint/document.ts';
import { History } from '../src/core/paint/history.ts';
import { cos, sin, TAU } from '../src/core/paint/math.ts';
import { startStroke, type StrokePainter } from '../src/core/paint/session.ts';
import { cloneSurface, createSurface, type Surface } from '../src/core/paint/surface.ts';
import chalk from '../src/core/paint/tips/chalk.ts';
import calligraphy from '../src/core/paint/tips/calligraphy.ts';
import crayon from '../src/core/paint/tips/crayon.ts';
import checks from '../src/core/paint/tips/checks.ts';
import round from '../src/core/paint/tips/round.ts';
import soft from '../src/core/paint/tips/soft.ts';
import brush from '../src/core/paint/tools/brush/index.ts';
import fill from '../src/core/paint/tools/fill/index.ts';
import shapes from '../src/core/paint/tools/shapes/index.ts';
import stamp from '../src/core/paint/tools/stamp/index.ts';
import type { BrushTip, PaintEffect, ShapeKind, ToolPoint, ToolSettings } from '../src/core/paint/types.ts';

/**
 * Paint engine timings on the full 1600 by 1000 canvas: npm run perf
 * Prints numbers and gates nothing. A child's laptop can be several times slower than a
 * developer machine, so the targets need a wide margin here.
 */

const FRAME_BUDGET_MS = 1000 / 120;

/** Distort and color effects run at a large brush size and must stay well inside one frame. */
const STROKE_EFFECT_SIZE = 120;
const STROKE_EFFECT_TARGET_MS = 4;

interface Stats {
  median: number;
  p95: number;
  max: number;
}

function stats(samples: number[]): Stats {
  const sorted = samples.toSorted((a, b) => a - b);
  const at = (q: number): number => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0;
  return { median: at(0.5), p95: at(0.95), max: sorted.at(-1) ?? 0 };
}

const ms = (value: number): string => `${value.toFixed(2)} ms`;

function settings(overrides: Partial<ToolSettings>): ToolSettings {
  return { color: rgba(40, 90, 220), size: 12, tip: round, seed: 1, ...overrides };
}

function time(run: () => void): number {
  const start = performance.now();
  run();
  return performance.now() - start;
}

function measureFill(): Stats {
  const doc = createDocument();
  const history = new History(doc);
  const samples: number[] = [];
  for (let i = 0; i < 12; i++) {
    // Alternate colors so every fill covers the whole canvas.
    const color = i % 2 === 0 ? rgba(250, 200, 40) : rgba(70, 180, 80);
    samples.push(
      time(() => {
        const stroke = startStroke(history, fill, settings({ color }));
        stroke.begin({ x: 800, y: 500 });
        stroke.end();
      }),
    );
  }
  return stats(samples.slice(2));
}

/** A looping scribble across most of the canvas. */
const pointAt = (a: number): ToolPoint => ({ x: 800 + 650 * cos(a) * cos(a * 0.37), y: 500 + 400 * sin(a * 1.3) });

/**
 * Fast scribbles: the pointer travels `speed` pixels per 120 Hz frame along a looping path,
 * reported as four coalesced points per frame. Each sample is one frame's work, undo tiles
 * included.
 */
function measureStroke(tip: BrushTip, size: number, speed: number, painter: StrokePainter = brush): Stats {
  const doc = createDocument();
  const history = new History(doc);
  const samples: number[] = [];
  let angle = 0;
  for (let strokeIndex = 0; strokeIndex < 6; strokeIndex++) {
    const stroke = startStroke(history, painter, settings({ tip, size }));
    stroke.begin(pointAt(angle));
    for (let frame = 0; frame < 240; frame++) {
      const points: ToolPoint[] = [];
      for (let k = 0; k < 4; k++) {
        angle += speed / 4 / 700;
        points.push(pointAt(angle));
      }
      samples.push(
        time(() => {
          for (const point of points) stroke.move(point);
        }),
      );
    }
    stroke.end();
    angle += TAU / 7;
  }
  return stats(samples.slice(60));
}

/** Paper with three thick colored scribbles across it. */
function paintedPicture(): PaintDocument {
  const doc = createDocument();
  const history = new History(doc);
  const colors = [rgba(220, 60, 50), rgba(90, 180, 70), rgba(40, 90, 220)];
  colors.forEach((color, k) => {
    const stroke = startStroke(history, brush, settings({ color, size: 90 }));
    stroke.begin(pointAt(k * 2));
    for (let step = 1; step < 200; step++) stroke.move(pointAt(k * 2 + step * 0.05));
    stroke.end();
  });
  return doc;
}

function isEffectModule(value: unknown): value is { default: PaintEffect } {
  return typeof value === 'object' && value !== null && 'default' in value;
}

/** Every effect, found the way the registry finds them: one directory each under effects/. */
async function loadEffects(): Promise<PaintEffect[]> {
  const dir = path.join(process.cwd(), 'src/core/paint/effects');
  const effects: PaintEffect[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true }).toSorted((a, b) => a.name.localeCompare(b.name))) {
    if (!entry.isDirectory()) continue;
    const module: unknown = await import(pathToFileURL(path.join(dir, entry.name, 'index.ts')).href);
    if (!isEffectModule(module)) throw new Error(`${entry.name} has no default export.`);
    effects.push(module.default);
  }
  return effects;
}

function measureEffects(effects: readonly PaintEffect[]): { id: string; first: number; steady: number }[] {
  const results: { id: string; first: number; steady: number }[] = [];
  for (const effect of effects) {
    if (effect.group !== 'whole-picture') continue;
    const id = effect.id;
    // A painted picture, not blank paper, so an effect whose cost depends on the picture has edges to find.
    const doc = paintedPicture();
    const source = cloneSurface(doc.paint);
    const target = cloneSurface(doc.paint);
    const first = time(() => effect.apply(source, target));
    const steady = stats(Array.from({ length: 8 }, () => time(() => effect.apply(source, target)))).median;
    results.push({ id, first, steady });
  }
  return results;
}

/** Stroke effects that move or recolor pixels, timed like a large brush: one frame of fast strokes each. */
async function measureStrokeEffects(): Promise<{ id: string; group: string; frame: Stats }[]> {
  const dir = path.join(process.cwd(), 'src/core/paint/effects');
  const results: { id: string; group: string; frame: Stats }[] = [];
  for (const id of readdirSync(dir).toSorted()) {
    const module: unknown = await import(pathToFileURL(path.join(dir, id, 'index.ts')).href);
    if (!isEffectModule(module)) throw new Error(`${id} has no default export.`);
    const effect = module.default;
    if (effect.group !== 'distort' && effect.group !== 'color') continue;
    results.push({ id, group: effect.group, frame: measureStroke(round, STROKE_EFFECT_SIZE, 60, effect) });
  }
  return results;
}

function stampBitmap(): Surface {
  const size = 96;
  const surface = createSurface(size, size);
  const center = size / 2;
  const radius = size * 0.45;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - center;
      const dy = y + 0.5 - center;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > radius) continue;
      const i = (y * size + x) * 4;
      surface.data[i] = Math.round((x / size) * 255);
      surface.data[i + 1] = Math.round((y / size) * 200);
      surface.data[i + 2] = 220;
      surface.data[i + 3] = d < radius - 1 ? 255 : Math.round((radius - d) * 255);
    }
  }
  return surface;
}

function measureStampDrag(): Stats {
  const doc = createDocument();
  const history = new History(doc);
  const bitmap = stampBitmap();
  const samples: number[] = [];
  const stroke = startStroke(
    history,
    stamp,
    settings({ size: 120, stamp: { bitmap, rotation: 30, flipX: false, flipY: false } }),
  );
  stroke.begin(pointAt(0));
  for (let frame = 1; frame <= 120; frame++) {
    const target = pointAt(frame * 0.04);
    samples.push(time(() => stroke.move(target)));
  }
  stroke.end();
  return stats(samples.slice(20));
}

function measureOutlinedShape(kind: ShapeKind): Stats {
  const doc = createDocument();
  const history = new History(doc);
  const samples: number[] = [];
  const stroke = startStroke(history, shapes, settings({ size: 10, shape: { kind, style: 'outline' } }));
  stroke.begin({ x: 300, y: 200 });
  for (let frame = 1; frame <= 80; frame++) {
    const target = { x: 450 + frame * 8, y: 320 + frame * 5 };
    samples.push(time(() => stroke.move(target)));
  }
  stroke.end();
  return stats(samples.slice(10));
}

function measureUndo(): { undo: Stats; redo: Stats } {
  const doc = createDocument();
  const history = new History(doc);
  const stroke = startStroke(history, fill, settings({ color: rgba(250, 200, 40) }));
  stroke.begin({ x: 10, y: 10 });
  stroke.end();
  const undo: number[] = [];
  const redo: number[] = [];
  for (let i = 0; i < 12; i++) {
    undo.push(time(() => history.undo()));
    redo.push(time(() => history.redo()));
  }
  return { undo: stats(undo.slice(2)), redo: stats(redo.slice(2)) };
}

const cpu = cpus()[0]?.model ?? 'unknown CPU';
console.log(`Paint engine on ${DOCUMENT_WIDTH} by ${DOCUMENT_HEIGHT}, Node ${process.versions.node}, ${cpu}`);
console.log('');

const fillStats = measureFill();
console.log(
  `Full-canvas flood fill        median ${ms(fillStats.median)}, max ${ms(fillStats.max)}  (target under 100 ms)`,
);

for (const [label, tip, size] of [
  ['Soft brush 120 px', soft, 120],
  ['Soft brush 200 px', soft, 200],
  ['Round brush 40 px', round, 40],
  ['Checks brush 120 px', checks, 120],
  ['Chalk brush 120 px', chalk, 120],
  ['Crayon brush 120 px', crayon, 120],
  ['Ribbon pen 120 px', calligraphy, 120],
] as const) {
  const stroke = measureStroke(tip, size, 60);
  console.log(
    `${label.padEnd(30)}per frame median ${ms(stroke.median)}, p95 ${ms(stroke.p95)}, max ${ms(stroke.max)}  (budget ${ms(FRAME_BUDGET_MS)} at 120 Hz)`,
  );
}

const stampDrag = measureStampDrag();
console.log(
  `${'Stamp drag 120 px (30°)'.padEnd(30)}per frame median ${ms(stampDrag.median)}, p95 ${ms(stampDrag.p95)}, max ${ms(stampDrag.max)}  (budget ${ms(FRAME_BUDGET_MS)} at 120 Hz)`,
);

for (const [label, kind] of [
  ['Outlined flower drag', 'flower'],
  ['Outlined ellipse drag', 'ellipse'],
] as const) {
  const shape = measureOutlinedShape(kind);
  console.log(
    `${label.padEnd(30)}per frame median ${ms(shape.median)}, p95 ${ms(shape.p95)}, max ${ms(shape.max)}  (budget ${ms(FRAME_BUDGET_MS)} at 120 Hz)`,
  );
}

const effects = await loadEffects();

// Paint-on effects follow the pointer like a brush, so they get the same fast scribble.
const PAINT_ON_BUDGET_MS = 4;
for (const effect of effects) {
  if (effect.group !== 'paint-on') continue;
  const stroke = measureStroke(round, 120, 60, effect);
  console.log(
    `Paint on: ${effect.id.padEnd(20)}per frame median ${ms(stroke.median)}, p95 ${ms(stroke.p95)}, max ${ms(stroke.max)}  (budget ${ms(PAINT_ON_BUDGET_MS)} at 120 px)`,
  );
}

for (const effect of measureEffects(effects)) {
  console.log(
    `Whole picture: ${effect.id.padEnd(15)} first ${ms(effect.first)} (builds its map), then ${ms(effect.steady)}`,
  );
}

for (const effect of await measureStrokeEffects()) {
  const { median, p95, max } = effect.frame;
  console.log(
    `${`${effect.group}: ${effect.id}`.padEnd(30)}per frame median ${ms(median)}, p95 ${ms(p95)}, max ${ms(max)}  (${STROKE_EFFECT_SIZE} px, target under ${ms(STROKE_EFFECT_TARGET_MS)})`,
  );
}

const undo = measureUndo();
console.log(`Undo of a full-canvas step     median ${ms(undo.undo.median)}, redo ${ms(undo.redo.median)}`);
