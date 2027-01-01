import { visualBand, type Band } from '../../../core/bands.ts';
import { PAPER } from '../../../core/paint/document.ts';
import { cloneSurface, type Surface } from '../../../core/paint/surface.ts';
import { thumbnail } from '../../../core/paint/thumbnail.ts';
import {
  MOVIE_FRAME_LIMITS,
  MOVIE_SPEEDS,
  movieFrameDelayMs,
  type MovieSpeed,
  type MovieWorkData,
} from '../../../core/storage/works.ts';
import { StudioDocument } from '../studio/studioDocument.ts';

export interface MovieFrame {
  readonly id: string;
  readonly doc: StudioDocument;
}

export function maxFramesFor(band: Band): number {
  return MOVIE_FRAME_LIMITS[visualBand(band)];
}

/** Youngest band gets one calm speed (2 pictures per second); older bands get all three (1 to 3 fps). */
export function speedsFor(band: Band): readonly MovieSpeed[] {
  return band === 'band-3-5' ? ['medium'] : MOVIE_SPEEDS;
}

export function clampedSpeed(band: Band, speed: MovieSpeed): MovieSpeed {
  const allowed = speedsFor(band);
  return allowed.includes(speed) ? speed : 'medium';
}

export function delayMsForBand(band: Band, speed: MovieSpeed): number {
  return movieFrameDelayMs(clampedSpeed(band, speed));
}

export function serializeMovieData(speed: MovieSpeed, frames: readonly MovieFrame[]): string {
  const manifest: MovieWorkData = {
    version: 1,
    kind: 'movie',
    speed,
    frames: frames.map((frame) => frame.id),
  };
  return JSON.stringify(manifest);
}

export function createBlankFrame(id: string): MovieFrame {
  return { id, doc: new StudioDocument() };
}

export function createFrameFromSurface(id: string, surface: Surface): MovieFrame {
  const doc = new StudioDocument();
  doc.load(cloneSurface(surface), null, null);
  return { id, doc };
}

export function appendBlankFrame(
  frames: readonly MovieFrame[],
  afterIndex: number,
  maxFrames: number,
  newId: string,
): { frames: MovieFrame[]; index: number } | null {
  if (frames.length >= maxFrames) return null;
  const insertAt = Math.max(0, Math.min(frames.length, afterIndex + 1));
  const next = [...frames.slice(0, insertAt), createBlankFrame(newId), ...frames.slice(insertAt)];
  return { frames: next, index: insertAt };
}

export function duplicateFrameAt(
  frames: readonly MovieFrame[],
  index: number,
  maxFrames: number,
  newId: string,
): { frames: MovieFrame[]; index: number } | null {
  if (frames.length >= maxFrames) return null;
  const source = frames[index];
  if (source === undefined) return null;
  const insertAt = index + 1;
  const copy = createFrameFromSurface(newId, source.doc.doc.paint);
  const next = [...frames.slice(0, insertAt), copy, ...frames.slice(insertAt)];
  return { frames: next, index: insertAt };
}

export function removeFrameAt(
  frames: readonly MovieFrame[],
  index: number,
): { frames: MovieFrame[]; index: number; removedId: string } | null {
  if (frames.length <= 1) return null;
  const removed = frames[index];
  if (removed === undefined) return null;
  const next = frames.filter((_, i) => i !== index);
  const nextIndex = Math.max(0, Math.min(next.length - 1, index));
  return { frames: next, index: nextIndex, removedId: removed.id };
}

export function moveFrame(
  frames: readonly MovieFrame[],
  fromIndex: number,
  toIndex: number,
): { frames: MovieFrame[]; index: number } {
  if (fromIndex < 0 || fromIndex >= frames.length || toIndex < 0 || toIndex >= frames.length || fromIndex === toIndex) {
    return { frames: [...frames], index: fromIndex };
  }
  const next = [...frames];
  const [item] = next.splice(fromIndex, 1);
  if (item === undefined) return { frames: [...frames], index: fromIndex };
  next.splice(toIndex, 0, item);
  return { frames: next, index: toIndex };
}

export function reorderFrameById(frames: readonly MovieFrame[], sourceId: string, targetId: string): MovieFrame[] {
  if (sourceId === targetId) return [...frames];
  const fromIndex = frames.findIndex((frame) => frame.id === sourceId);
  const toIndex = frames.findIndex((frame) => frame.id === targetId);
  if (fromIndex < 0 || toIndex < 0) return [...frames];
  return moveFrame(frames, fromIndex, toIndex).frames;
}

export function stepPlaybackIndex(current: number, count: number, delta: 1 | -1): number {
  if (count <= 0) return 0;
  return (current + delta + count) % count;
}

/** Small JPEG/PNG data URL for strip thumbnails and faint onion-skin overlays in the browser. */
export function surfacePreviewUrl(surface: Surface, maxWidth: number, maxHeight: number): string {
  const small = thumbnail(surface, maxWidth, maxHeight);
  const canvas = document.createElement('canvas');
  canvas.width = small.width;
  canvas.height = small.height;
  const ctx = canvas.getContext('2d');
  if (ctx === null) return '';
  ctx.fillStyle = `rgb(${PAPER.r} ${PAPER.g} ${PAPER.b})`;
  ctx.fillRect(0, 0, small.width, small.height);
  const copy = new Uint8ClampedArray(small.data);
  ctx.putImageData(new ImageData(copy, small.width, small.height), 0, 0);
  return canvas.toDataURL('image/png');
}
