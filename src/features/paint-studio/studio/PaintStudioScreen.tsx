import { useBlocker, useNavigate } from '@tanstack/react-router';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { TryAgainScreen } from '../../../activityShell/TryAgainScreen.tsx';
import { useSpokenLabel } from '../../../activityShell/useSpokenLabel.ts';
import { strings as startStrings } from '../../../app/start/strings.ts';
import { quitWork } from '../../../app/kiosk/quitWork.ts';
import { useBand, useSessionLength } from '../../../app/session/sessionHooks.ts';
import type { ProfilePictures } from '../../../app/session/sessionStore.ts';
import { useAudio, useMute } from '../../../audio/AudioProvider.tsx';
import type { ContinuousSound } from '../../../audio/audioEngine.ts';
import { IconButton } from '../../../components/ui/IconButton.tsx';
import { InterfaceIcon } from '../../../components/ui/InterfaceIcon.tsx';
import { Screen } from '../../../components/ui/Screen.tsx';
import { TextField } from '../../../components/ui/TextField.tsx';
import { Button } from '../../../components/ui/Button.tsx';
import type { Color } from '../../../core/paint/color.ts';
import { DOCUMENT_HEIGHT, DOCUMENT_WIDTH, PAPER, flattenDocument } from '../../../core/paint/document.ts';
import type { GlyphTable } from '../../../core/paint/glyphs.ts';
import type { StrokePainter } from '../../../core/paint/session.ts';
import { createSurface, surfaceFromData, wrapSurface, type Surface } from '../../../core/paint/surface.ts';
import type { PictureEffect, ShapeSettings, ToolPoint, ToolSettings } from '../../../core/paint/types.ts';
import { t, type SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { strings as emojiNames, type EmojiId } from '../../../core/strings/shared/emoji.ts';
import { coloringPageById } from '../../../registry/coloringPages.ts';
import { emojiUrl } from '../../../registry/emoji.ts';
import { brushTips, paintFonts, paintTools } from '../../../registry/paint.ts';
import type { ColoringPage } from '../coloringPage.ts';
import { CLOSING_PATH, HOME_PATH } from '../../../app/paths.ts';
import { PAINT_GALLERY_PATH, PAINT_STUDIO_PATH } from '../paths.ts';
import { clearStartingPicture, paintLines, peekStartingPicture, type StartingPicture } from '../startingPicture.ts';
import { strings } from '../strings.ts';
import type { Scope } from '../../../core/activityKit/scope.ts';
import { withDeadline } from '../../../core/activityKit/deadline.ts';
import { systemScheduler } from '../../../core/activityKit/scheduler.ts';
import { useBoundedPictures } from '../boundedPictures.ts';
import { kitScheduler } from '../../../activityShell/kitTime.ts';
import { createScopeLifetime } from '../../../activityShell/useScope.ts';
import { DisposedError, createEffectRunner, startEffectWorker, type EffectRunner } from '../worker/effectRunner.ts';
import { Autosaver, type KeptPicture } from './autosave.ts';
import { decodePngUrl, fitOnPaper, rasterizeSvg } from './browserPixels.ts';
import { EmojiPicture, Glyph, SizeDot, StudioButton } from './controls.tsx';
import { Palette } from './Palette.tsx';
import { EffectPanel, PagePanel, ShapePanel, StampPanel, TipPanel } from './panels.tsx';
import { decodePicture, encodePicture } from './pictureFile.ts';
import { effectPreview, effectUsesColor, fillPreview, sampleScene, shapePreview, tipPreview } from './previews.ts';
import { StudioCanvas, type StudioCanvasHandle, type ToolDriver } from './StudioCanvas.tsx';
import { StudioDocument } from './studioDocument.ts';
import {
  FILL_STYLE_IDS,
  FILL_STYLE_NAMES,
  SHAPE_NAMES,
  SIZE_NAMES,
  STAMP_TURN,
  TOOL_NAMES,
  defaultSizeIndex,
  effectName,
  effectsFor,
  fillStyle,
  isYoungest,
  paletteFor,
  penBehavior,
  sizesFor,
  tipName,
  toolsFor,
  type FillStyleId,
  type StudioToolId,
} from './studioOptions.ts';
import { SurfaceImage } from './SurfaceImage.tsx';
import { SESSION_CHECK_MS } from './timing.ts';
import { unflattenUnderMask } from './unflatten.ts';

/** How long painting must pause before the picture saves itself. */
const AUTOSAVE_DELAY_MS = 1500;
/** The longest a change waits to be saved when painting never pauses. */
const AUTOSAVE_MAX_WAIT_MS = 10_000;
/** How long input waits after a save for leaving, in case the route change that asked for it never came. */
const STALLED_LEAVE_MS = 2000;
/**
 * How long decoding a picture or a coloring page mask may take before the studio gives up on it.
 * Decoding a 1600 by 1000 PNG is faster than encoding one, which `npm run perf` puts under 0.6
 * seconds even for a picture of pure noise.
 */
const DECODE_DEADLINE_MS = 10_000;
/** How long the text tool's letters may take to load. They are a small file in the app. */
const FONT_DEADLINE_MS = 10_000;
/** Real time, for deadlines on work that runs in real time even when a test pins the kit's clock. */
const realTime = systemScheduler();
/** Brush speed, in document pixels per millisecond, that makes the brush sound loudest. */
const LOUDEST_SPEED = 3;

const NOT_OPENED = [startStrings.unavailable] as const;

type Panel = 'stamps' | 'effects' | 'pages' | 'tips' | 'shapes' | 'color-mixer';
type LockReason = 'effect' | 'leaving' | 'switching' | 'opening-page';

/** Mutable per-stroke state kept off React state so pointer moves never trigger re-renders. */
class StrokeSession {
  private seed: number;
  private sound: ContinuousSound | null = null;
  private lastMove: { point: ToolPoint; time: number } | null = null;

  constructor(initialSeed: number) {
    this.seed = initialSeed;
  }

  nextSeed(): number {
    this.seed = nextSeed(this.seed);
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

const TOOL_PICTURES: Readonly<Record<StudioToolId, React.ReactNode>> = {
  brush: <EmojiPicture id='paintbrush' />,
  eraser: <EmojiPicture id='sponge' />,
  line: <Glyph name='line' />,
  shapes: <Glyph name='shapes' />,
  fill: <EmojiPicture id='bucket' />,
  text: <Glyph name='letters' />,
  stamp: <EmojiPicture id='butterfly' />,
  effects: <EmojiPicture id='sparkles' />,
};

function toolById(id: string) {
  const tool = paintTools.find((item) => item.id === id);
  // Unreachable while the registry test passes: the engine registers all seven tools.
  if (tool === undefined) throw new Error(`The paint tool "${id}" is missing.`);
  return tool;
}

function pictureFromStart(start: StartingPicture): Surface {
  if (start.kind === 'lines') return paintLines(start);
  const source = surfaceFromData(start.width, start.height, start.data);
  return start.width === DOCUMENT_WIDTH && start.height === DOCUMENT_HEIGHT
    ? source
    : fitOnPaper(source, DOCUMENT_WIDTH, DOCUMENT_HEIGHT);
}

/** Opens a gallery picture, with its coloring page lines back on their own layer. Null when it cannot be read. */
async function openGalleryPicture(pictures: ProfilePictures, id: string): Promise<StudioDocument | null> {
  const read = await pictures.read(id, 'picture');
  if (!read.ok) return null;
  try {
    const { picture, pageId } = await withDeadline(
      decodePicture(read.value),
      DECODE_DEADLINE_MS,
      realTime,
      'Decoding the picture',
    );
    const page = pageId === null ? undefined : coloringPageById(pageId);
    const mask =
      page === undefined
        ? null
        : await withDeadline(decodePngUrl(page.mask), DECODE_DEADLINE_MS, realTime, 'Decoding the page');
    const studio = new StudioDocument();
    studio.load(mask === null ? picture : unflattenUnderMask(picture, mask), mask, page?.id ?? null);
    return studio;
  } catch {
    return null;
  }
}

function nextSeed(seed: number): number {
  return (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0;
}

export function PaintStudioScreen({ pictureId }: { pictureId: string | null }) {
  const band = useBand();
  const audio = useAudio();
  const [muted, toggleMute] = useMute();
  const pictures = useBoundedPictures();
  const { isLimitReached } = useSessionLength();
  const navigate = useNavigate();
  const youngest = isYoungest(band);

  const [scopeLifetime] = useState(() => createScopeLifetime(kitScheduler));
  const scope = scopeLifetime.scope;
  const runnerRef = useRef<EffectRunner | null>(null);
  const [warm, setWarm] = useState(false);
  const [studio, setStudio] = useState(() => new StudioDocument());
  const [openState, setOpenState] = useState<'opening' | 'opened' | 'new' | 'failed'>('opening');
  const [, setRenderCount] = useState(0);
  const saverRef = useRef<Autosaver | null>(null);
  const canvasRef = useRef<StudioCanvasHandle | null>(null);
  const studioRef = useRef(studio);
  useLayoutEffect(() => {
    studioRef.current = studio;
  }, [studio]);

  const [tool, setTool] = useState<StudioToolId>('brush');
  const [color, setColor] = useState<Color>(() => paletteFor(band)[0]?.color ?? PAPER);
  const [sizeIndex, setSizeIndex] = useState(() => defaultSizeIndex(band));
  const [tipId, setTipId] = useState('round');
  const [shape, setShape] = useState<ShapeSettings>({ kind: 'heart', style: 'filled' });
  const [fillStyleId, setFillStyleId] = useState<FillStyleId>('solid');
  const [stamp, setStamp] = useState<{ id: EmojiId; size: number; flipX: boolean; rotation: number }>({
    id: 'butterfly',
    size: defaultSizeIndex(band),
    flipX: false,
    rotation: 0,
  });
  const [stampBitmap, setStampBitmap] = useState<{ id: EmojiId; key: string; surface: Surface } | null>(null);
  const [effectId, setEffectId] = useState<string>(() => effectsFor(band)[0]?.id ?? 'confetti');
  const [panel, setPanel] = useState<Panel | null>(null);
  const locksRef = useRef<Map<LockReason, number>>(new Map());
  const [locks, setLocks] = useState<ReadonlySet<LockReason>>(() => new Set());
  const effectPromiseRef = useRef<Promise<void> | null>(null);
  /** The newest save failed. The picture stays, and the screen says so. */
  const [saveFailed, setSaveFailed] = useState(false);
  const [penIsDown, setPenIsDown] = useState(false);
  const [penIsSticky, setPenIsSticky] = useState(false);
  const [text, setText] = useState<{ at: ToolPoint; content: string } | null>(null);
  const [font, setFont] = useState<GlyphTable | null>(null);
  const strokeSessionRef = useRef<StrokeSession | null>(null);
  const textInput = useRef<HTMLInputElement>(null);

  const tools = toolsFor(band);
  const sizes = useMemo(() => sizesFor(band), [band]);
  const effects = useMemo(() => effectsFor(band), [band]);

  const say = useCallback((handle: SpokenHandle) => void audio.speak(handle), [audio]);
  const handleStickyChange = useCallback(
    (sticky: boolean) => {
      setPenIsSticky(sticky);
      if (sticky) say(strings.penDown);
    },
    [say],
  );
  const acquireLock = useCallback(
    (reason: LockReason): (() => void) => {
      const counts = locksRef.current;
      counts.set(reason, (counts.get(reason) ?? 0) + 1);
      if (!scope.disposed) setLocks(new Set(counts.keys()));
      let released = false;
      return () => {
        if (released) return;
        released = true;
        const next = (counts.get(reason) ?? 1) - 1;
        if (next <= 0) counts.delete(reason);
        else counts.set(reason, next);
        if (!scope.disposed) setLocks(new Set(counts.keys()));
      };
    },
    [scope],
  );
  const isLocked = useCallback((): boolean => locksRef.current.size > 0, []);
  const busy = locks.has('effect');
  /** The studio is saving the picture before it lets go of it. Input waits. */
  const leaving = locks.has('leaving');
  const locked = locks.size > 0;
  const effect = effects.find((item) => item.id === effectId);
  const tip = brushTips.find((item) => item.id === tipId) ?? brushTips[0];
  const sizeChoice = sizes[Math.min(sizeIndex, sizes.length - 1)] ?? sizes[0];
  const stampSize = (sizes[Math.min(stamp.size, sizes.length - 1)] ?? sizes[0])?.stamp ?? 170;

  // The timers, frames, and worker live as long as the screen. Before the worker stops, the
  // picture is saved one last time, in case the screen closed without a route change, such as
  // when the profile stopped being ready. Every route change has saved it already; see below.
  useEffect(() => {
    scopeLifetime.open();
    const strokeSession = new StrokeSession(Date.now() >>> 0);
    strokeSessionRef.current = strokeSession;
    const runner = createEffectRunner(startEffectWorker, encodePicture, realTime);
    runnerRef.current = runner;
    let live = true;
    void (async () => {
      await runner.warm();
      if (live) setWarm(true);
    })();
    return () => {
      live = false;
      strokeSession.end();
      if (strokeSessionRef.current === strokeSession) strokeSessionRef.current = null;
      if (runnerRef.current === runner) runnerRef.current = null;
      const saver = saverRef.current;
      saverRef.current = null;
      scopeLifetime.close();
      void (async () => {
        try {
          await saver?.keep();
        } finally {
          saver?.dispose();
          runner.dispose();
        }
      })();
    };
  }, [scopeLifetime]);

  /** Saving fails or works again. The child and the adult hear and see it the first time it fails. */
  const onFailingChange = useCallback(
    (failing: boolean) => {
      setSaveFailed(failing);
      if (failing) say(strings.pictureNotSaved);
    },
    [say],
  );

  /** Says again that the picture is not saved, when a try to leave it found saving still failing. */
  const repeatNotSaved = useCallback(
    (wasFailing: boolean) => {
      if (wasFailing) say(strings.pictureNotSaved);
    },
    [say],
  );

  /** Puts down any letters being typed and lifts the pen. */
  const settle = useCallback(() => {
    canvasRef.current?.lift();
    studioRef.current.end();
    setText(null);
  }, []);

  /**
   * Shows another picture. The saver saves the old one first and lets go of it only when that
   * landed. Resolves to whether it switched; on false the old picture stays, and the child heard why.
   */
  const switchPicture = useCallback(
    async (next: KeptPicture): Promise<boolean> => {
      const release = acquireLock('switching');
      try {
        const saver = saverRef.current;
        if (saver === null || scope.disposed || locksRef.current.has('leaving')) return false;
        settle();
        const wasFailing = saver.failing;
        const switched = await saver.switchTo(next);
        if (switched) {
          if (!scope.disposed) setStudio(next.studio);
        } else {
          repeatNotSaved(wasFailing);
        }
        return switched;
      } finally {
        release();
      }
    },
    [acquireLock, repeatNotSaved, scope, settle],
  );

  /**
   * Moves to another sheet of paper: start over, or an undo or redo across it. The sheet on
   * screen is saved first; if that fails it stays, and the child hears why.
   */
  const turnPage = useCallback(
    async (turn: () => void): Promise<void> => {
      const saver = saverRef.current;
      if (saver === null || scope.disposed) return;
      const release = acquireLock('switching');
      try {
        const wasFailing = saver.failing;
        const turned = await saver.turnPage(() => {
          if (!scope.disposed && !locksRef.current.has('leaving')) turn();
        });
        if (!turned) repeatNotSaved(wasFailing);
      } finally {
        release();
      }
    },
    [acquireLock, repeatNotSaved, scope],
  );

  // Open the starting picture, the gallery picture, or blank paper.
  useEffect(() => {
    if (openState !== 'opening') return undefined;
    const runner = runnerRef.current;
    if (runner === null) return undefined;
    let cancelled = false;
    async function open(activeScope: Scope, activeRunner: EffectRunner): Promise<void> {
      // Yield a microtask for blank/starting opens too, so React StrictMode's discarded first mount
      // cancels before consuming a starting picture, creating an autosaver, or speaking.
      const next =
        pictureId === null
          ? await Promise.resolve(new StudioDocument())
          : await openGalleryPicture(pictures, pictureId);
      if (cancelled) return;
      if (next === null) {
        setOpenState('failed');
        return;
      }
      const start = pictureId === null ? peekStartingPicture() : null;
      if (start !== null) {
        next.replace(pictureFromStart(start), null, null);
        clearStartingPicture(start);
      }
      // A starting picture is new work, so it saves. An opened picture saves only after a change.
      saverRef.current = new Autosaver(
        {
          scope: activeScope,
          delayMs: AUTOSAVE_DELAY_MS,
          maxWaitMs: AUTOSAVE_MAX_WAIT_MS,
          now: () => kitScheduler.monotonic(),
          encode: (owner, encodeOptions) => activeRunner.encode(owner.doc, owner.pageId, encodeOptions),
          save: pictures.save,
          onFailingChange,
        },
        { studio: next, id: pictureId, savedVersion: start === null ? next.version : 0 },
      );
      setStudio(next);
      setOpenState(pictureId === null ? 'new' : 'opened');
      say(strings.instruction);
    }
    void open(scope, runner);
    return () => {
      cancelled = true;
    };
  }, [scope, openState, pictureId, pictures, onFailingChange, say]);

  // Re-render when the picture changes, so undo and redo stay current. The saver saves on its own.
  useEffect(() => studio.subscribe(() => setRenderCount((count) => count + 1)), [studio]);

  // The text tool's letters load on first need.
  useEffect(() => {
    if (youngest) return undefined;
    let live = true;
    const load = paintFonts.get('meadow-sans');
    void (async () => {
      if (load === undefined) return;
      // Letters that never load leave the text tool quiet, as a missing font file does.
      const table = await withDeadline(load(), FONT_DEADLINE_MS, realTime, 'Loading the letters').catch(() => null);
      if (live && table !== null) setFont(table);
    })();
    return () => {
      live = false;
    };
  }, [youngest]);

  // Draw the chosen stamp at the size it will land, so it stays sharp. Retain the previous bitmap
  // for the same stamp while resizing so fast clicks do not drop stamps, and ignore rasterize errors.
  const stampKey = `${stamp.id}@${stampSize}`;
  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const surface = await rasterizeSvg(emojiUrl(stamp.id), stampSize);
        if (live) setStampBitmap({ id: stamp.id, key: stampKey, surface });
      } catch {
        // Leave the previous bitmap or no bitmap; never reject unhandled.
      }
    })();
    return () => {
      live = false;
    };
  }, [stamp.id, stampSize, stampKey]);

  const hasContent = (): boolean => {
    const saver = saverRef.current;
    return saver !== null && (saver.pictureId !== null || saver.hasUnsavedChanges);
  };

  /**
   * Saves everything, the stroke in progress too, before the studio lets go of the picture.
   * Input waits meanwhile, so nothing new lands after the save. Resolves to whether the picture
   * is safe; on false it stays on screen and the child heard why.
   */
  const keepPicture = useCallback(async (): Promise<boolean> => {
    const saver = saverRef.current;
    if (saver === null) return true;
    const release = acquireLock('leaving');
    let kept = false;
    try {
      const activeEffect = effectPromiseRef.current;
      if (activeEffect !== null) await activeEffect.catch(() => undefined);
      settle();
      const wasFailing = saver.failing;
      kept = await saver.keep();
      if (!kept) repeatNotSaved(wasFailing);
    } finally {
      if (!kept) {
        release();
      } else {
        // The screen closes next. If something stopped that route change, input comes back.
        scope.setTimeout(release, STALLED_LEAVE_MS);
      }
    }
    return kept;
  }, [acquireLock, settle, repeatNotSaved, scope]);

  // Every way out of the studio is a route change: the exit and gallery controls, browser history,
  // the session limit, another feature's link. Each one waits here until the picture is saved,
  // and stays when it could not be.
  useBlocker({
    shouldBlockFn: async ({ current, next }) => {
      const same = current.pathname === next.pathname && JSON.stringify(current.search) === JSON.stringify(next.search);
      if (same) return false;
      return !(await keepPicture());
    },
    enableBeforeUnload: false,
  });

  // Quitting the app finishes the same save first; see src/app/kiosk/closeRequest.ts.
  useEffect(
    () =>
      quitWork.hold({
        pending: () => saverRef.current?.hasUnsavedChanges ?? false,
        finish: keepPicture,
      }),
    [keepPicture],
  );

  const leave = useCallback((to: string) => void navigate({ to }), [navigate]);

  // When the parent's session length is used up, wait for the pen to lift, save, and close calmly.
  useEffect(() => {
    return scope.setInterval(() => {
      if (canvasRef.current?.penDown === true || isLocked() || studioRef.current.stroking) return;
      // A picture that cannot be saved keeps the child here; the screen already says so.
      if (saverRef.current?.failing === true) return;
      if (isLimitReached()) leave(CLOSING_PATH);
    }, SESSION_CHECK_MS);
  }, [scope, isLimitReached, isLocked, leave]);

  const runWholePicture = useCallback(
    async (chosen: PictureEffect) => {
      const runner = runnerRef.current;
      if (runner === null || isLocked()) return;
      settle();
      const target = studioRef.current;
      const version = target.version;
      const hadMask = target.doc.mask !== null;
      const source = hadMask ? flattenDocument(target.doc) : target.doc.paint;
      const release = acquireLock('effect');
      audio.play('sparkle');
      const work = (async () => {
        try {
          const pixels = await runner.run(chosen, source);
          // A result for a picture that changed meanwhile is dropped. On a coloring page, bake the
          // flattened result and clear the mask in one undoable step so undo restores both.
          if (studioRef.current === target && !scope.disposed) {
            if (hadMask) {
              target.replaceFrom(version, wrapSurface(target.doc.width, target.doc.height, pixels), null, null);
            } else {
              target.replacePaintFrom(version, pixels);
            }
          }
        } catch (error) {
          if (!(error instanceof DisposedError)) throw error;
        }
      })();
      effectPromiseRef.current = work;
      try {
        await work;
      } finally {
        if (effectPromiseRef.current === work) effectPromiseRef.current = null;
        release();
      }
    },
    [acquireLock, audio, isLocked, scope, settle],
  );

  // Letters follow the typing as a preview, and land when the child puts them on.
  useEffect(() => {
    if (text === null || font === null) return;
    const target = studioRef.current;
    target.cancel();
    if (text.content.trim() === '') return;
    target.begin(
      toolById('text'),
      {
        color,
        size: sizeChoice?.letters ?? 70,
        tip: toolTipFallback(),
        seed: 0,
        text: { content: text.content, font },
      },
      text.at,
    );
  }, [text, font, color, sizeChoice]);

  // Typing starts at once when the child picks where the letters go.
  const textOpen = text !== null;
  useEffect(() => {
    if (textOpen) textInput.current?.focus();
  }, [textOpen]);

  const placeText = (): void => {
    if (text === null || text.content.trim() === '') return;
    studioRef.current.end();
    setText(null);
    audio.play('put-down');
    canvasRef.current?.focus();
  };

  const cancelText = (): void => {
    studioRef.current.cancel();
    setText(null);
    canvasRef.current?.focus();
  };

  const stampReady = stampBitmap !== null && stampBitmap.id === stamp.id;
  const brushSize = sizeChoice?.brush ?? 32;
  const driver: ToolDriver = useMemo(() => {
    const behavior = penBehavior(tool, effect);
    const makeSettings = (): ToolSettings => {
      const seed = strokeSessionRef.current?.nextSeed() ?? 1;
      const base: ToolSettings = {
        color,
        size: brushSize,
        tip: tip ?? toolTipFallback(),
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
    ): ToolDriver => {
      let versionBefore = 0;
      return {
        behavior,
        coalesce,
        ringSize: tool === 'fill' ? 0 : brushSize,
        begin(at) {
          versionBefore = studioRef.current.version;
          const painter = typeof painterId === 'string' ? toolById(painterId) : painterId;
          studioRef.current.begin(painter, makeSettings(), at);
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
      };
    };

    switch (tool) {
      case 'brush':
        return paintWith('brush', undefined, 'brush');
      case 'eraser':
        return paintWith('eraser', undefined, 'eraser');
      case 'line':
      case 'shapes':
        return paintWith(tool, () => audio.play('snap'), undefined, false);
      case 'fill':
        return paintWith('fill', () => audio.play('fill'));
      case 'stamp':
        return {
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
        };
      case 'text':
        return {
          behavior,
          ringSize: 0,
          begin(at) {
            if (font === null) return;
            setText((current) => {
              if (current !== null) return { ...current, at };
              studioRef.current.end();
              return { at, content: '' };
            });
          },
          move: () => undefined,
          end: () => undefined,
        };
      default:
        if (effect === undefined)
          return { behavior, ringSize: 0, begin: () => undefined, move: () => undefined, end: () => undefined };
        if (effect.group === 'whole-picture') {
          return {
            behavior,
            ringSize: 0,
            begin: () => void runWholePicture(effect),
            move: () => undefined,
            end: () => undefined,
          };
        }
        return paintWith(effect, undefined, 'brush');
    }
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
    font,
    audio,
    runWholePicture,
  ]);

  function chooseTool(next: StudioToolId): void {
    settle();
    setPanel(next === 'stamp' ? 'stamps' : next === 'effects' ? 'effects' : null);
    setTool(next);
    say(TOOL_NAMES[next]);
  }

  function undo(): void {
    if (isLocked()) return;
    settle();
    const target = studioRef.current;
    if (!target.canUndo) return;
    audio.play('page-turn');
    say(strings.undo);
    if (target.undoTurnsPage) void turnPage(() => target.undo());
    else target.undo();
  }

  function redo(): void {
    if (isLocked()) return;
    settle();
    const target = studioRef.current;
    if (!target.canRedo) return;
    audio.play('page-turn');
    say(strings.redo);
    if (target.redoTurnsPage) void turnPage(() => target.redo());
    else target.redo();
  }

  function startOver(): void {
    if (isLocked()) return;
    settle();
    const target = studioRef.current;
    audio.play('whoosh');
    say(strings.startOver);
    // Blank paper has nothing to save or clear, so input never waits for it.
    if (!target.blank) void turnPage(() => target.startOver());
  }

  function newPaper(): void {
    if (isLocked()) return;
    settle();
    say(strings.newPicture);
    audio.play('page-turn');
    if (!hasContent() && studioRef.current.mask === null) return;
    void switchPicture({ studio: new StudioDocument(), id: null, savedVersion: 0 });
  }

  async function openPage(page: ColoringPage): Promise<void> {
    if (isLocked() || scope.disposed) return;
    const release = acquireLock('opening-page');
    setPanel(null);
    settle();
    say(page.title);
    try {
      let mask: Surface;
      try {
        mask = await withDeadline(decodePngUrl(page.mask), DECODE_DEADLINE_MS, realTime, 'Decoding the page');
      } catch {
        // The page could not be read, so the picture on screen stays.
        return;
      }
      if (scope.disposed || locksRef.current.has('leaving')) return;
      const blank = createSurface(DOCUMENT_WIDTH, DOCUMENT_HEIGHT, PAPER);
      audio.play('page-turn');
      // The picture so far stays in the gallery, and the page starts a new one that undo takes off.
      // An untouched page is not a picture yet: it saves once the child paints on it.
      const next = new StudioDocument();
      next.replace(blank, mask, page.id);
      await switchPicture({ studio: next, id: null, savedVersion: next.version });
    } finally {
      release();
    }
  }

  // Undo and redo from the keyboard, except while typing letters. Attached once via refs.
  const undoRef = useRef(undo);
  const redoRef = useRef(redo);
  useLayoutEffect(() => {
    undoRef.current = undo;
    redoRef.current = redo;
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (!(event.ctrlKey || event.metaKey) || event.target instanceof HTMLInputElement) return;
      const key = event.key.toLowerCase();
      if (key === 'z' && !event.shiftKey) {
        event.preventDefault();
        undoRef.current();
      } else if (key === 'y' || (key === 'z' && event.shiftKey)) {
        event.preventDefault();
        redoRef.current();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const tipOptionPreview = useMemo(() => (tip === undefined ? null : tipPreview(tip, color)), [tip, color]);
  const shapeOptionPreview = useMemo(
    () => shapePreview(shape.kind, shape.style, color, 48),
    [shape.kind, shape.style, color],
  );
  const shapeStylePreviews = useMemo(
    () => ({
      filled: shapePreview('ellipse', 'filled', color, 40),
      outline: shapePreview('ellipse', 'outline', color, 40),
    }),
    [color],
  );
  const fillOptionPreviews = useMemo(
    () => new Map(FILL_STYLE_IDS.map((id) => [id, fillPreview(fillStyle(id, color), color, 56, 36)])),
    [color],
  );
  const effectOptionBase = useMemo(() => sampleScene(80, 50), []);
  const effectOptionColor = effect !== undefined && effectUsesColor(effect) ? color : undefined;
  const effectOptionPreview = useMemo(
    () => (effect === undefined ? null : effectPreview(effect, effectOptionBase, effectOptionColor)),
    [effect, effectOptionBase, effectOptionColor],
  );

  if (openState === 'failed') {
    return <TryAgainScreen message={NOT_OPENED} exit={<PictureExit />} onTryAgain={() => setOpenState('opening')} />;
  }
  if (openState === 'opening') {
    return (
      <Screen exit={<PictureExit />}>
        <output className='wk-paint-empty'>{t(strings.loading)}</output>
      </Screen>
    );
  }
  const ready = warm;
  const canUndo = !locked && studio.canUndo;
  const canRedo = !locked && studio.canRedo;

  const sizeControls = (
    <fieldset className='wk-paint-option-group' aria-label={t(strings.size)}>
      {sizes.map((size, index) => (
        <StudioButton
          key={size.id}
          className='wk-paint-size'
          label={t(SIZE_NAMES[size.id])}
          picture={<SizeDot fraction={0.2 + (0.8 * index) / Math.max(1, sizes.length - 1)} />}
          pressed={index === sizeIndex}
          onClick={() => {
            setSizeIndex(index);
            say(SIZE_NAMES[size.id]);
          }}
        />
      ))}
    </fieldset>
  );

  function options() {
    switch (tool) {
      case 'brush':
        return (
          <>
            {!youngest && tipOptionPreview !== null && (
              <StudioButton
                className='wk-paint-wide'
                label={t(strings.tips)}
                picture={<SurfaceImage surface={tipOptionPreview} />}
                aria-expanded={panel === 'tips'}
                onClick={() => {
                  setPanel(panel === 'tips' ? null : 'tips');
                  say(strings.chooseTip);
                }}
              />
            )}
            {sizeControls}
          </>
        );
      case 'eraser':
      case 'line':
        return sizeControls;
      case 'shapes':
        return (
          <>
            <StudioButton
              className='wk-paint-wide'
              label={t(strings.shapes)}
              picture={<SurfaceImage surface={shapeOptionPreview} />}
              aria-expanded={panel === 'shapes'}
              onClick={() => {
                setPanel(panel === 'shapes' ? null : 'shapes');
                say(strings.shapes);
              }}
            />
            <fieldset className='wk-paint-option-group' aria-label={t(strings.shapeStyle)}>
              {(['filled', 'outline'] as const).map((style) => (
                <StudioButton
                  key={style}
                  label={t(strings[style])}
                  picture={<SurfaceImage surface={shapeStylePreviews[style]} />}
                  pressed={shape.style === style}
                  onClick={() => {
                    setShape({ ...shape, style });
                    say(strings[style]);
                  }}
                />
              ))}
            </fieldset>
            {shape.style === 'outline' && sizeControls}
          </>
        );
      case 'fill':
        return youngest ? null : (
          <fieldset className='wk-paint-option-group' aria-label={t(strings.fillStyles)}>
            {FILL_STYLE_IDS.map((id) => {
              const preview = fillOptionPreviews.get(id);
              return (
                <StudioButton
                  key={id}
                  label={t(FILL_STYLE_NAMES[id])}
                  picture={preview === undefined ? null : <SurfaceImage surface={preview} />}
                  pressed={fillStyleId === id}
                  onClick={() => {
                    setFillStyleId(id);
                    say(FILL_STYLE_NAMES[id]);
                  }}
                />
              );
            })}
          </fieldset>
        );
      case 'text':
        return text === null ? (
          <p className='wk-paint-hint'>{t(strings.textHint)}</p>
        ) : (
          <>
            <TextField
              className='wk-paint-text-field'
              label={t(strings.textEntry)}
              value={text.content}
              maxLength={60}
              ref={textInput}
              onChange={(event) => setText({ ...text, content: event.currentTarget.value })}
              onKeyDown={(event) => {
                if (event.key === 'Enter') placeText();
                if (event.key === 'Escape') cancelText();
              }}
            />
            <Button variant='primary' onClick={placeText} disabled={text.content.trim() === ''}>
              {t(strings.placeText)}
            </Button>
            {sizeControls}
          </>
        );
      case 'stamp':
        return (
          <>
            <StudioButton
              className='wk-paint-wide'
              label={t(strings.chooseStamp)}
              picture={<EmojiPicture id={stamp.id} />}
              aria-expanded={panel === 'stamps'}
              onClick={() => {
                setPanel(panel === 'stamps' ? null : 'stamps');
                say(strings.chooseStamp);
              }}
            />
            <fieldset className='wk-paint-option-group' aria-label={t(strings.stampOptions)}>
              <StudioButton
                label={t(strings.smaller)}
                picture={<Glyph name='smaller' />}
                disabled={stamp.size === 0}
                onClick={() => {
                  setStamp({ ...stamp, size: Math.max(0, stamp.size - 1) });
                  say(strings.smaller);
                }}
              />
              <StudioButton
                label={t(strings.bigger)}
                picture={<Glyph name='bigger' />}
                disabled={stamp.size >= sizes.length - 1}
                onClick={() => {
                  setStamp({ ...stamp, size: Math.min(sizes.length - 1, stamp.size + 1) });
                  say(strings.bigger);
                }}
              />
              <StudioButton
                label={t(strings.flip)}
                picture={<Glyph name='flip' />}
                pressed={stamp.flipX}
                onClick={() => {
                  setStamp({ ...stamp, flipX: !stamp.flipX });
                  say(strings.flip);
                }}
              />
              {!youngest && (
                <StudioButton
                  label={t(strings.turn)}
                  picture={<Glyph name='turn' />}
                  onClick={() => {
                    setStamp({ ...stamp, rotation: (stamp.rotation + STAMP_TURN) % 360 });
                    say(strings.turn);
                  }}
                />
              )}
            </fieldset>
          </>
        );
      default:
        return (
          <>
            <StudioButton
              className='wk-paint-wide'
              label={t(strings.chooseEffect)}
              picture={
                effectOptionPreview === null ? (
                  <EmojiPicture id='sparkles' />
                ) : (
                  <SurfaceImage surface={effectOptionPreview} />
                )
              }
              aria-expanded={panel === 'effects'}
              onClick={() => {
                setPanel(panel === 'effects' ? null : 'effects');
                say(strings.chooseEffect);
              }}
            />
            {effect !== undefined && (
              <span className='wk-paint-effect-name wk-reading-text'>{t(effectName(effect.id))}</span>
            )}
            {effect !== undefined && effect.group !== 'whole-picture' && sizeControls}
          </>
        );
    }
  }

  return (
    <div className='wk-paint-screen' data-ready={ready ? 'true' : undefined} data-tool={tool}>
      <Screen
        exit={
          <>
            <IconButton
              label={t(strings.exit)}
              icon={<InterfaceIcon name='exit' />}
              disabled={leaving}
              onClick={() => leave(HOME_PATH)}
            />
            <IconButton
              label={t(strings.gallery)}
              icon={<EmojiPicture id='picture' />}
              disabled={leaving}
              onClick={() => {
                say(strings.gallery);
                leave(PAINT_GALLERY_PATH);
              }}
            />
            <IconButton
              label={t(strings.newPicture)}
              icon={<Glyph name='paper' />}
              disabled={locked}
              onClick={newPaper}
            />
            <IconButton
              label={t(strings.coloringPages)}
              icon={<EmojiPicture id='crayon' />}
              aria-expanded={panel === 'pages'}
              disabled={locked}
              onClick={() => {
                setPanel(panel === 'pages' ? null : 'pages');
                say(strings.coloringPages);
              }}
            />
          </>
        }
        instruction={
          <IconButton
            label={t(strings.replay)}
            icon={<InterfaceIcon name='replay' />}
            onClick={() => say(penIsSticky ? strings.penDown : strings.instruction)}
          />
        }
        end={
          <>
            <IconButton
              label={t(strings.undo)}
              icon={<InterfaceIcon name='undo' />}
              disabled={!canUndo}
              onClick={undo}
            />
            <IconButton
              label={t(strings.redo)}
              icon={<InterfaceIcon name='redo' />}
              disabled={!canRedo}
              onClick={redo}
            />
            <IconButton
              label={t(strings.startOver)}
              icon={<EmojiPicture id='broom' />}
              disabled={locked}
              onClick={startOver}
            />
            <IconButton
              label={t(muted ? strings.soundOff : strings.soundOn)}
              icon={<InterfaceIcon name={muted ? 'sound-off' : 'sound-on'} />}
              pressed={muted}
              onClick={toggleMute}
            />
          </>
        }
      >
        <h1 className='wk-paint-sr-only'>{t(strings.title)}</h1>
        <div className='wk-paint-studio'>
          <div className='wk-paint-tools' role='toolbar' aria-orientation='vertical' aria-label={t(strings.tools)}>
            {tools.map((id) => (
              <StudioButton
                key={id}
                data-tool={id}
                label={t(TOOL_NAMES[id])}
                picture={TOOL_PICTURES[id]}
                pressed={tool === id}
                onClick={() => chooseTool(id)}
              />
            ))}
          </div>
          <div className='wk-paint-center'>
            <div className='wk-paint-stage'>
              <StudioCanvas
                studio={studio}
                driver={driver}
                scope={scope}
                busy={locked || !ready}
                onPenChange={setPenIsDown}
                onStickyChange={handleStickyChange}
                handleRef={canvasRef}
                overlay={
                  <>
                    {text !== null && (
                      <span
                        className='wk-paint-text-caret'
                        aria-hidden='true'
                        style={{
                          left: `${(text.at.x / DOCUMENT_WIDTH) * 100}%`,
                          top: `${(text.at.y / DOCUMENT_HEIGHT) * 100}%`,
                          height: `${((sizeChoice?.letters ?? 70) / DOCUMENT_HEIGHT) * 100}%`,
                        }}
                      />
                    )}
                    {penIsDown && (
                      <output className='wk-paint-pen-badge'>
                        <EmojiPicture id='paintbrush' />
                        <span className='wk-reading-text'>{t(strings.penDown)}</span>
                      </output>
                    )}
                    {busy && (
                      <output className='wk-paint-busy' data-testid='effect-busy'>
                        <EmojiPicture id='sparkles' />
                        <span className='wk-reading-text'>{t(strings.effectWorking)}</span>
                      </output>
                    )}
                  </>
                }
              />
              {panel === 'stamps' && (
                <StampPanel
                  chosen={stamp.id}
                  onPick={(id) => {
                    setStamp({ ...stamp, id });
                    setPanel(null);
                    say(emojiNames[id]);
                  }}
                  onCategory={(category) => say(category.title)}
                  onClose={() => setPanel(null)}
                />
              )}
              {panel === 'effects' && (
                <EffectPanel
                  band={band}
                  effects={effects}
                  doc={studio.doc}
                  version={studio.version}
                  scope={scope}
                  color={color}
                  chosen={effectId}
                  onPick={(chosen) => {
                    setEffectId(chosen.id);
                    setPanel(null);
                    say(effectName(chosen.id));
                    if (chosen.group === 'whole-picture') void runWholePicture(chosen);
                  }}
                  onClose={() => setPanel(null)}
                />
              )}
              {panel === 'pages' && (
                <PagePanel band={band} onPick={(page) => void openPage(page)} onClose={() => setPanel(null)} />
              )}
              {panel === 'tips' && (
                <TipPanel
                  tips={brushTips}
                  color={color}
                  chosen={tipId}
                  onPick={(chosen) => {
                    setTipId(chosen.id);
                    setPanel(null);
                    say(tipName(chosen.id));
                  }}
                  onClose={() => setPanel(null)}
                />
              )}
              {panel === 'shapes' && (
                <ShapePanel
                  color={color}
                  style={shape.style}
                  chosen={shape.kind}
                  onPick={(kind) => {
                    setShape({ ...shape, kind });
                    setPanel(null);
                    say(SHAPE_NAMES[kind]);
                  }}
                  onClose={() => setPanel(null)}
                />
              )}
            </div>
            <div className='wk-paint-options'>
              {options()}
              {saveFailed && <output className='wk-paint-problem'>{t(strings.pictureNotSaved)}</output>}
            </div>
          </div>
          <Palette
            band={band}
            color={color}
            mixing={panel === 'color-mixer'}
            onMixingChange={(open) =>
              setPanel((current) => (open ? 'color-mixer' : current === 'color-mixer' ? null : current))
            }
            onPick={(next, name) => {
              setColor(next);
              if (name !== undefined) say(name);
            }}
          />
        </div>
      </Screen>
    </div>
  );
}

/** Leaving before an open succeeds never starts or saves a painting. */
function PictureExit() {
  const navigate = useNavigate();
  const gallery = useSpokenLabel(strings.gallery);
  const paper = useSpokenLabel(strings.newPicture);
  return (
    <>
      <IconButton
        label={t(strings.gallery)}
        icon={<EmojiPicture id='picture' />}
        onClick={() => void navigate({ to: PAINT_GALLERY_PATH })}
        {...gallery}
      />
      <IconButton
        label={t(strings.newPicture)}
        icon={<Glyph name='paper' />}
        onClick={() => void navigate({ to: PAINT_STUDIO_PATH, search: {} })}
        {...paper}
      />
    </>
  );
}

function toolTipFallback() {
  const first = brushTips[0];
  // Unreachable while the registry test passes: the engine registers twelve tips.
  if (first === undefined) throw new Error('No brush tips are registered.');
  return first;
}
