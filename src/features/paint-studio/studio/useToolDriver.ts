import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type { AudioEngine, ContinuousSound } from '../../../audio/audioEngine.ts';
import type { Color } from '../../../core/paint/color.ts';
import { colorAt } from '../../../core/paint/document.ts';
import { mirrored } from '../../../core/paint/mirror.ts';
import type { StrokePainter } from '../../../core/paint/session.ts';
import type { Surface } from '../../../core/paint/surface.ts';
import type {
  BrushTip,
  PaintEffect,
  PictureEffect,
  ShapeSettings,
  ToolPoint,
  ToolSettings,
} from '../../../core/paint/types.ts';
import type { EmojiId } from '../../../core/strings/shared/emoji.ts';
import { emojiUrl } from '../../../registry/emoji.ts';
import { rasterizeSvg } from './browserPixels.ts';
import { defaultTip, toolById } from './paintPieces.ts';
import type { ToolDriver } from './StudioCanvas.tsx';
import type { StudioDocument } from './studioDocument.ts';
import { fillStyle, penBehavior, type FillStyleId, type StudioToolId } from './studioOptions.ts';

/** Brush speed, in document pixels per millisecond, that makes the brush sound loudest. */
const LOUDEST_SPEED = 3;

/** Mutable per-stroke state kept off React state so pointer moves never trigger re-renders. */
class StrokeSession {
  private seed: number;
  private sound: ContinuousSound | null = null;
  private lastMove: { point: ToolPoint; time: number } | null = null;

  constructor(initialSeed: number) {
    this.seed = initialSeed;
  }

  nextSeed(): number {
    this.seed = (Math.imul(this.seed, 1_664_525) + 1_013_904_223) >>> 0;
    return this.seed;
  }

  begin(at: ToolPoint, startSound: (() => ContinuousSound) | null): void {
    this.lastMove = { point: at, time: performance.now() };
    if (startSound !== null) {
      this.sound?.stop();
      this.sound = startSound();
    }
  }

  move(point: ToolPoint): void {
    const previous = this.lastMove;
    if (previous === null) return;
    const now = performance.now();
    const distance = Math.sqrt((point.x - previous.point.x) ** 2 + (point.y - previous.point.y) ** 2);
    const speed = distance / Math.max(1, now - previous.time);
    this.sound?.set(Math.min(1, speed / LOUDEST_SPEED));
    this.lastMove = { point, time: now };
  }

  end(): void {
    this.sound?.stop();
    this.sound = null;
  }
}

export interface StampChoice {
  readonly id: EmojiId;
  readonly size: number;
  readonly flipX: boolean;
  readonly rotation: number;
}

interface ToolDriverOptions {
  readonly tool: StudioToolId;
  readonly effect: PaintEffect | undefined;
  readonly color: Color;
  readonly brushSize: number;
  readonly tip: BrushTip | undefined;
  readonly shape: ShapeSettings;
  readonly fillStyleId: FillStyleId;
  readonly stamp: StampChoice;
  /** The height of the stamp in document pixels. */
  readonly stampSize: number;
  readonly audio: AudioEngine;
  readonly studioRef: RefObject<StudioDocument>;
  /** A stroke began in this color. */
  readonly onColorUsed: (color: Color) => void;
  readonly startText: (at: ToolPoint) => void;
  /** Paint on both halves of the picture at once. */
  readonly mirror: boolean;
  /** The next press takes the color there instead of using the tool. */
  readonly picking: boolean;
  readonly onPicked: (color: Color) => void;
  readonly runWholePicture: (effect: PictureEffect) => Promise<void>;
}

/** Turns the chosen tool and its options into what the canvas does with a press, a drag, and a lift. */
export function useToolDriver(options: ToolDriverOptions): ToolDriver {
  const { tool, effect, color, brushSize, tip, shape, fillStyleId, stamp, stampSize } = options;
  const { audio, studioRef, onColorUsed, startText, runWholePicture, mirror, picking, onPicked } = options;
  const strokeSessionRef = useRef<StrokeSession | null>(null);
  const [stampBitmap, setStampBitmap] = useState<{ id: EmojiId; surface: Surface } | null>(null);

  useEffect(() => {
    const session = new StrokeSession(Date.now() >>> 0);
    strokeSessionRef.current = session;
    return () => {
      session.end();
      if (strokeSessionRef.current === session) strokeSessionRef.current = null;
    };
  }, []);

  // Draw the chosen stamp at the size it will land, so it stays sharp. Retain the previous bitmap
  // for the same stamp while resizing so fast clicks do not drop stamps, and ignore rasterize errors.
  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const surface = await rasterizeSvg(emojiUrl(stamp.id), stampSize);
        if (live) setStampBitmap({ id: stamp.id, surface });
      } catch {
        // Leave the previous bitmap or no bitmap; never reject unhandled.
      }
    })();
    return () => {
      live = false;
    };
  }, [stamp.id, stampSize]);
  const stampReady = stampBitmap !== null && stampBitmap.id === stamp.id;

  return useMemo((): ToolDriver => {
    const behavior = penBehavior(tool, effect);
    const idle: ToolDriver = {
      behavior,
      ringSize: 0,
      begin: () => undefined,
      move: () => undefined,
      end: () => undefined,
      cancel: () => undefined,
    };
    const makeSettings = (): ToolSettings => {
      const seed = strokeSessionRef.current?.nextSeed() ?? 1;
      const base: ToolSettings = {
        color,
        size: brushSize,
        tip: tip ?? defaultTip(),
        seed,
        shape,
        fill: fillStyle(fillStyleId, color),
      };
      if (tool === 'stamp' && stampReady) {
        return {
          ...base,
          size: stampSize,
          stamp: { bitmap: stampBitmap.surface, rotation: stamp.rotation, flipX: stamp.flipX, flipY: false },
        };
      }
      return base;
    };
    const paintWith = (
      painterId: string | StrokePainter,
      onEnd?: (changed: boolean) => void,
      continuous?: 'brush' | 'eraser',
      coalesce = true,
      mirrorable = false,
    ): ToolDriver => {
      let versionBefore = 0;
      return {
        behavior,
        coalesce,
        ringSize: tool === 'fill' ? 0 : brushSize,
        begin(at) {
          versionBefore = studioRef.current.version;
          const named = typeof painterId === 'string' ? toolById(painterId) : painterId;
          const painter = mirrorable && mirror ? mirrored(named) : named;
          studioRef.current.begin(painter, makeSettings(), at);
          if (tool !== 'eraser' && tool !== 'stamp') onColorUsed(color);
          strokeSessionRef.current?.begin(
            at,
            continuous === undefined ? null : () => audio.startContinuous(continuous),
          );
        },
        move(points) {
          studioRef.current.move(points);
          const last = points.at(-1);
          if (last !== undefined) strokeSessionRef.current?.move(last);
        },
        end() {
          studioRef.current.end();
          strokeSessionRef.current?.end();
          onEnd?.(studioRef.current.version !== versionBefore);
        },
        cancel() {
          studioRef.current.cancel();
          strokeSessionRef.current?.end();
        },
      };
    };

    // One entry per tool, so a new tool does not compile until it says what the canvas does.
    const drivers: Readonly<Record<StudioToolId, () => ToolDriver>> = {
      brush: () => paintWith('brush', undefined, 'brush', true, true),
      eraser: () => paintWith('eraser', undefined, 'eraser', true, true),
      line: () => paintWith('line', () => audio.play('snap'), undefined, false),
      shapes: () => paintWith('shapes', () => audio.play('snap'), undefined, false),
      fill: () =>
        paintWith('fill', (changed) => {
          if (changed) audio.play('fill');
        }),
      stamp: () => ({
        ...paintWith(
          'stamp',
          (changed) => {
            if (changed) audio.play('stamp');
          },
          undefined,
          false,
        ),
        ringSize: 0,
        ghost: {
          url: emojiUrl(stamp.id),
          size: stampSize,
          transform: `rotate(${stamp.rotation}deg) scaleX(${stamp.flipX ? -1 : 1})`,
        },
      }),
      text: () => ({ ...idle, begin: startText }),
      effects: () => {
        if (effect === undefined) return idle;
        if (effect.group === 'whole-picture') return { ...idle, begin: () => void runWholePicture(effect) };
        return paintWith(effect, undefined, 'brush', true, true);
      },
    };
    if (picking) {
      return { ...idle, behavior: 'once', begin: (at) => onPicked(colorAt(studioRef.current.doc, at.x, at.y)) };
    }
    return drivers[tool]();
  }, [
    tool,
    effect,
    brushSize,
    color,
    tip,
    shape,
    fillStyleId,
    stamp.id,
    stamp.rotation,
    stamp.flipX,
    stampBitmap,
    stampReady,
    stampSize,
    audio,
    studioRef,
    onColorUsed,
    startText,
    runWholePicture,
    mirror,
    picking,
    onPicked,
  ]);
}
