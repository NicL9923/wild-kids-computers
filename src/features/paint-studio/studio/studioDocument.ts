import { createDocument, PAPER } from '../../../core/paint/document.ts';
import { History, type HistoryOptions } from '../../../core/paint/history.ts';
import { EMPTY_RECT, unionRect, type Rect } from '../../../core/paint/rect.ts';
import { startStroke, type StrokePainter } from '../../../core/paint/session.ts';
import { createSurface, type Surface } from '../../../core/paint/surface.ts';
import type { PaintDocument } from '../../../core/paint/document.ts';
import type { ToolPoint, ToolSettings, ToolStroke } from '../../../core/paint/types.ts';

const PAPER_PACKED = new Uint32Array(new Uint8ClampedArray([PAPER.r, PAPER.g, PAPER.b, PAPER.a]).buffer)[0] ?? 0;

/**
 * One picture in the studio: the engine's document and history, the stroke in progress, the area
 * that needs repainting, and a version that changes whenever the picture does. React reads it
 * through `subscribe`. Nothing here touches the DOM, so tests drive it directly.
 */
export class StudioDocument {
  readonly doc: PaintDocument;
  readonly history: History;
  private stroke: ToolStroke | null = null;
  private dirty: Rect = EMPTY_RECT;
  private readonly listeners = new Set<() => void>();
  /** Coloring page ids by mask, so undo and redo bring the right page id back with the mask. */
  private readonly pageIds = new WeakMap<Surface, string>();

  constructor(width?: number, height?: number, history?: HistoryOptions) {
    this.doc = createDocument(width, height);
    this.history = new History(this.doc, history);
  }

  /**
   * Counts the changes committed to the picture: every stroke that changed a pixel, undo, redo,
   * and whole-picture change. A picture saved at one version has unsaved changes when this
   * differs. It counts commits, so it moves even when the history drops old steps to fit its caps.
   * A stroke still open has not counted yet; see `stroking`.
   */
  get version(): number {
    return this.history.revision;
  }

  get canUndo(): boolean {
    return this.stroke === null && this.history.canUndo;
  }

  get canRedo(): boolean {
    return this.stroke === null && this.history.canRedo;
  }

  get stroking(): boolean {
    return this.stroke !== null;
  }

  /** Whether the document is untouched blank paper with no coloring page mask. */
  get blank(): boolean {
    if (this.doc.mask !== null) return false;
    const data = this.doc.paint.data;
    const pixels = new Uint32Array(data.buffer, data.byteOffset, this.doc.width * this.doc.height);
    for (let i = 0; i < pixels.length; i++) {
      if (pixels[i] !== PAPER_PACKED) return false;
    }
    return true;
  }

  /** The coloring page under the paint, or null on blank paper. */
  get pageId(): string | null {
    const mask = this.doc.mask;
    return mask === null ? null : (this.pageIds.get(mask) ?? null);
  }

  /** The current mask, which changes only through history steps. */
  get mask(): Surface | null {
    return this.doc.mask;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** The area changed since the last call, and resets it. */
  takeDirty(): Rect {
    const dirty = this.dirty;
    this.dirty = EMPTY_RECT;
    return dirty;
  }

  begin(painter: StrokePainter, settings: ToolSettings, at: ToolPoint): void {
    if (this.stroke !== null) this.end();
    this.stroke = startStroke(this.history, painter, settings);
    this.paint(this.stroke.begin(at));
    this.emit();
  }

  move(points: readonly ToolPoint[]): void {
    const stroke = this.stroke;
    if (stroke === null) return;
    let changed = EMPTY_RECT;
    for (const point of points) changed = unionRect(changed, stroke.move(point));
    this.paint(changed);
  }

  /** Commits the stroke in progress. Does nothing when no stroke is open. */
  end(): void {
    const stroke = this.stroke;
    if (stroke === null) return;
    this.stroke = null;
    this.paint(stroke.end());
    this.emit();
  }

  cancel(): void {
    const stroke = this.stroke;
    if (stroke === null) return;
    this.stroke = null;
    this.paint(stroke.cancel());
    this.emit();
  }

  undo(): void {
    this.end();
    if (!this.history.canUndo) return;
    this.paint(this.history.undo());
    this.emit();
  }

  redo(): void {
    this.end();
    if (!this.history.canRedo) return;
    this.paint(this.history.redo());
    this.emit();
  }

  /**
   * Puts a saved picture in place before any history exists, such as when opening a gallery
   * picture. It is the starting point, so undo cannot go behind it. Throws once the history has a step.
   */
  load(paint: Surface, mask: Surface | null, pageId: string | null): void {
    if (this.history.canUndo || this.history.canRedo || this.stroke !== null) {
      throw new Error('Load a picture only into a new StudioDocument.');
    }
    if (paint.width !== this.doc.width || paint.height !== this.doc.height) {
      throw new RangeError(
        `The picture is ${paint.width} by ${paint.height}, but the document is ${this.doc.width} by ${this.doc.height}.`,
      );
    }
    if (mask !== null && pageId !== null) this.pageIds.set(mask, pageId);
    this.doc.paint.data.set(paint.data);
    this.doc.mask = mask;
    this.invalidate();
    this.emit();
  }

  /** Blank paper as one undoable step. A coloring page keeps its lines, so the child starts the page over. */
  startOver(): void {
    this.replace(createSurface(this.doc.width, this.doc.height, PAPER), this.doc.mask, this.pageId);
  }

  /** Replaces the paint and the mask as one undoable step, such as opening a coloring page. */
  replace(paint: Surface, mask: Surface | null, pageId: string | null): void {
    this.end();
    if (mask !== null && pageId !== null) this.pageIds.set(mask, pageId);
    this.paint(this.history.replaceDocument(paint, mask));
    this.emit();
  }

  /** Replaces the paint layer as one undoable step: the result of a whole-picture effect. */
  replacePaint(pixels: Uint8ClampedArray): void {
    this.end();
    this.paint(this.history.replacePaint(pixels));
    this.emit();
  }

  /**
   * Lands a whole-picture effect that was worked out from the picture at `version`, as one
   * undoable step. A worker takes a while, and the picture may have changed meanwhile, such as by
   * an undo. Applying the old result then would wipe that change and its redo, so it is refused.
   * Returns whether it landed.
   */
  replacePaintFrom(version: number, pixels: Uint8ClampedArray): boolean {
    if (this.stroke !== null || this.version !== version) return false;
    this.replacePaint(pixels);
    return true;
  }

  /**
   * Replaces paint and mask together from a snapshot taken at `version`, as one undoable step.
   * Used when a whole-picture effect flattens a coloring page's lines into the picture so undo
   * brings back both the original paint and the original line-art mask.
   */
  replaceFrom(version: number, paint: Surface, mask: Surface | null, pageId: string | null): boolean {
    if (this.stroke !== null || this.version !== version) return false;
    this.replace(paint, mask, pageId);
    return true;
  }

  /** Marks everything for repainting, such as after the canvas element is replaced. */
  invalidate(): void {
    this.paint({ x: 0, y: 0, width: this.doc.width, height: this.doc.height });
  }

  private paint(rect: Rect): void {
    this.dirty = unionRect(this.dirty, rect);
  }

  private emit(): void {
    for (const listener of this.listeners) listener();
  }
}
