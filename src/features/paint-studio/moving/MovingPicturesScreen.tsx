import { useBlocker, useNavigate } from '@tanstack/react-router';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useCarry } from '../../../activityShell/carry/useCarry.ts';
import { kitScheduler } from '../../../activityShell/kitTime.ts';
import { MuteControl } from '../../../activityShell/ShellControls.tsx';
import { createScopeLifetime } from '../../../activityShell/useScope.ts';
import { quitWork } from '../../../app/kiosk/quitWork.ts';
import { useBand } from '../../../app/session/sessionHooks.ts';
import { useReducedMotion } from '../../../app/theme/ThemeRoot.tsx';
import { useAudio } from '../../../audio/AudioProvider.tsx';
import { IconButton } from '../../../components/ui/IconButton.tsx';
import { InterfaceIcon } from '../../../components/ui/InterfaceIcon.tsx';
import { Screen } from '../../../components/ui/Screen.tsx';
import { ScreenHeading } from '../../../components/ui/ScreenHeading.tsx';
import type { Color } from '../../../core/paint/color.ts';
import { PAPER } from '../../../core/paint/document.ts';
import { newPictureId } from '../../../core/storage/ids.ts';
import { parseWorkData, type MovieSpeed } from '../../../core/storage/works.ts';
import { t, type SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { strings as controls } from '../../../core/strings/shared/controls.ts';
import type { EmojiId } from '../../../core/strings/shared/emoji.ts';
import { brushTips } from '../../../registry/paint.ts';
import { useBoundedPictures, useBoundedWorks } from '../boundedPictures.ts';
import { PAINT_STUDIO_PATH } from '../paths.ts';
import { strings as paintStrings } from '../strings.ts';
import { EmojiPicture, Glyph, StudioButton } from '../studio/controls.tsx';
import { decodePicture, encodePicture } from '../studio/pictureFile.ts';
import { PickerPanel } from '../studio/panels.tsx';
import { StudioCanvas, type StudioCanvasHandle } from '../studio/StudioCanvas.tsx';
import { isYoungest, paletteFor, sizesFor } from '../studio/studioOptions.ts';
import { useCompactPhone } from '../studio/useCompactPhone.ts';
import { useToolDriver } from '../studio/useToolDriver.ts';
import { GalleryPickerDialog } from './GalleryPickerDialog.tsx';
import { MovingLibraryDialog } from './MovingLibraryDialog.tsx';
import { MovieGlyph } from './movieGlyphs.tsx';
import {
  appendBlankFrame,
  clampedSpeed,
  createBlankFrame,
  createFrameFromSurface,
  delayMsForBand,
  duplicateFrameAt,
  maxFramesFor,
  moveFrame,
  removeFrameAt,
  reorderFrameById,
  serializeMovieData,
  speedsFor,
  stepPlaybackIndex,
  surfacePreviewUrl,
  type MovieFrame,
} from './movieModel.ts';
import { strings } from './strings.ts';

type MovieTool = 'brush' | 'eraser' | 'fill';
type Overlay = 'library' | 'gallery' | 'tools' | 'colors' | null;

const TOOL_EMOJI: Readonly<Record<MovieTool, EmojiId>> = {
  brush: 'paintbrush',
  eraser: 'sponge',
  fill: 'bucket',
};

const SPEED_ICONS: Readonly<Record<MovieSpeed, EmojiId>> = {
  slow: 'snail',
  medium: 'turtle',
  fast: 'rabbit',
};

const AUTOSAVE_DELAY_MS = 1500;
const THUMB_W = 192;
const THUMB_H = 120;
const GHOST_W = 640;
const GHOST_H = 400;

export function MovingPicturesScreen({ initialMovieId }: { initialMovieId: string | null }) {
  const band = useBand();
  const youngest = isYoungest(band);
  const compact = useCompactPhone();
  const reducedMotion = useReducedMotion();
  const audio = useAudio();
  const navigate = useNavigate();
  const works = useBoundedWorks();
  const pictures = useBoundedPictures();
  const [scopeLifetime] = useState(() => createScopeLifetime(kitScheduler));
  const scope = scopeLifetime.scope;
  const canvasRef = useRef<StudioCanvasHandle | null>(null);

  const maxFrames = maxFramesFor(band);
  const allowedSpeeds = speedsFor(band);
  const palette = useMemo(() => paletteFor(band), [band]);
  const sizes = sizesFor(band);
  const roundTip = useMemo(() => brushTips.find((tip) => tip.id === 'round') ?? brushTips[0], []);

  const [workId, setWorkId] = useState<string | null>(initialMovieId);
  const [frames, setFrames] = useState<MovieFrame[]>(() => [createBlankFrame(newPictureId())]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [speed, setSpeed] = useState<MovieSpeed>('medium');
  const [tool, setTool] = useState<MovieTool>('brush');
  const [color, setColor] = useState<Color>(() => palette[0]?.color ?? PAPER);
  const [showGhost, setShowGhost] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [playIndex, setPlayIndex] = useState(0);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [opening, setOpening] = useState(initialMovieId !== null);
  const [importing, setImporting] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [, setPaintTick] = useState(0);
  const [thumbUrls, setThumbUrls] = useState<ReadonlyMap<string, string>>(new Map());
  const [carryHolds, setCarryHolds] = useState(0);

  const dirtyFramesRef = useRef<Set<string>>(new Set());
  const savedAssetsRef = useRef<Set<string>>(new Set());
  const dirtyMetaRef = useRef(false);
  const hasContentRef = useRef(initialMovieId !== null);
  const workIdRef = useRef<string | null>(workId);
  const framesRef = useRef<MovieFrame[]>(frames);
  const speedRef = useRef<MovieSpeed>(speed);
  const savingRef = useRef<Promise<boolean> | null>(null);
  const cancelSaveTimerRef = useRef<() => void>(() => undefined);
  const activeDocRef = useRef(frames[0]?.doc ?? createBlankFrame('init').doc);

  const activeFrame = frames[Math.min(activeIndex, frames.length - 1)] ?? frames[0];
  const prevFrame = activeIndex > 0 ? frames[activeIndex - 1] : undefined;

  useLayoutEffect(() => {
    workIdRef.current = workId;
    framesRef.current = frames;
    speedRef.current = speed;
    if (activeFrame !== undefined) activeDocRef.current = activeFrame.doc;
  });

  const say = useCallback((handle: SpokenHandle) => void audio.speak(handle), [audio]);

  const refreshThumbs = useCallback((list: readonly MovieFrame[]) => {
    const next = new Map<string, string>();
    for (const frame of list) {
      next.set(frame.id, surfacePreviewUrl(frame.doc.doc.paint, THUMB_W, THUMB_H));
    }
    setThumbUrls(next);
  }, []);

  const refreshSingleThumb = useCallback((frame: MovieFrame) => {
    const url = surfacePreviewUrl(frame.doc.doc.paint, THUMB_W, THUMB_H);
    setThumbUrls((current) => {
      const next = new Map(current);
      next.set(frame.id, url);
      return next;
    });
  }, []);

  useEffect(() => {
    scopeLifetime.open();
    return () => {
      cancelSaveTimerRef.current();
      scopeLifetime.close();
    };
  }, [scopeLifetime]);

  const saveNow = useCallback(async (): Promise<boolean> => {
    cancelSaveTimerRef.current();
    while (savingRef.current !== null) await savingRef.current;

    const currentFrames = framesRef.current;
    const isDirty = dirtyMetaRef.current || dirtyFramesRef.current.size > 0;
    if (!isDirty) return true;
    const anyPainted = currentFrames.some((frame) => !frame.doc.blank);
    if (!hasContentRef.current && !anyPainted) {
      dirtyMetaRef.current = false;
      dirtyFramesRef.current.clear();
      return true;
    }

    const work = async (): Promise<boolean> => {
      for (const frame of currentFrames) frame.doc.end();
      const targetId = workIdRef.current ?? newPictureId();
      const dirtyIds = [...dirtyFramesRef.current];
      const putAssets: Record<string, Uint8Array> = {};
      try {
        for (const frame of currentFrames) {
          if (dirtyIds.includes(frame.id) || !savedAssetsRef.current.has(frame.id)) {
            const encoded = await encodePicture(frame.doc.doc, null);
            putAssets[frame.id] = encoded.png;
          }
        }
        const first = currentFrames[0];
        if (first === undefined) return true;
        const firstEncoded = await encodePicture(first.doc.doc, null);
        const liveIds = new Set(currentFrames.map((frame) => frame.id));
        const removeAssets = [...savedAssetsRef.current].filter((id) => !liveIds.has(id));
        const data = serializeMovieData(speedRef.current, currentFrames);
        const saved = await works.save('movie', {
          id: targetId,
          data,
          thumbnail: firstEncoded.thumbnail,
          putAssets,
          removeAssets,
        });
        if (!saved.ok) {
          setSaveFailed(true);
          say(strings.saveFailed);
          return false;
        }
        hasContentRef.current = true;
        workIdRef.current = saved.value.id;
        setWorkId(saved.value.id);
        for (const id of Object.keys(putAssets)) savedAssetsRef.current.add(id);
        for (const id of removeAssets) savedAssetsRef.current.delete(id);
        for (const id of Object.keys(putAssets)) dirtyFramesRef.current.delete(id);
        dirtyMetaRef.current = false;
        setSaveFailed(false);
        return true;
      } catch {
        setSaveFailed(true);
        say(strings.saveFailed);
        return false;
      }
    };

    const run = work();
    savingRef.current = run;
    try {
      return await run;
    } finally {
      savingRef.current = null;
    }
  }, [works, say]);

  const scheduleSave = useCallback(() => {
    cancelSaveTimerRef.current();
    if (scope.disposed) return;
    cancelSaveTimerRef.current = scope.setTimeout(() => void saveNow(), AUTOSAVE_DELAY_MS);
  }, [scope, saveNow]);

  // Subscribe to active frame's StudioDocument to mark dirty & update its strip thumbnail.
  useEffect(() => {
    if (activeFrame === undefined) return undefined;
    let lastVersion = activeFrame.doc.version;
    return activeFrame.doc.subscribe(() => {
      setPaintTick((tick) => tick + 1);
      if (activeFrame.doc.version !== lastVersion) {
        lastVersion = activeFrame.doc.version;
        dirtyFramesRef.current.add(activeFrame.id);
        dirtyMetaRef.current = true;
        hasContentRef.current = hasContentRef.current || !activeFrame.doc.blank;
        refreshSingleThumb(activeFrame);
        scheduleSave();
      }
    });
  }, [activeFrame, refreshSingleThumb, scheduleSave]);

  // Open an existing saved movie if requested.
  const openMovie = useCallback(
    async (id: string) => {
      setOpening(true);
      setLoadFailed(false);
      setPlaying(false);
      try {
        const dataRes = await works.readData('movie', id);
        if (!dataRes.ok) throw dataRes.error;
        const parsed = parseWorkData('movie', dataRes.value);
        if (!parsed.ok) throw new Error('Invalid movie data');
        const loadedFrames: MovieFrame[] = [];
        for (const frameId of parsed.value.frames) {
          const assetRes = await works.readAsset('movie', id, frameId);
          if (!assetRes.ok) throw assetRes.error;
          const decoded = await decodePicture(assetRes.value);
          loadedFrames.push(createFrameFromSurface(frameId, decoded.picture));
        }
        if (loadedFrames.length === 0) throw new Error('Empty movie');
        savedAssetsRef.current = new Set(loadedFrames.map((frame) => frame.id));
        dirtyFramesRef.current.clear();
        dirtyMetaRef.current = false;
        hasContentRef.current = true;
        workIdRef.current = id;
        setWorkId(id);
        setFrames(loadedFrames);
        setActiveIndex(0);
        setPlayIndex(0);
        setSpeed(clampedSpeed(band, parsed.value.speed));
        refreshThumbs(loadedFrames);
        setOverlay(null);
      } catch {
        setLoadFailed(true);
        say(strings.loadFailed);
      } finally {
        setOpening(false);
      }
    },
    [works, band, refreshThumbs, say],
  );

  useEffect(() => {
    let cancelled = false;
    if (initialMovieId !== null) {
      void (async () => {
        await Promise.resolve();
        if (!cancelled) await openMovie(initialMovieId);
      })();
      return () => {
        cancelled = true;
      };
    }
    const timer = scope.setTimeout(() => {
      if (cancelled) return;
      refreshThumbs(framesRef.current);
      say(reducedMotion ? strings.instructionReduced : strings.instruction);
    }, 0);
    return () => {
      cancelled = true;
      timer();
    };
  }, [initialMovieId, openMovie, refreshThumbs, reducedMotion, say, scope]);

  // Flush unsaved edits on route change or app quit.
  useBlocker({
    shouldBlockFn: async ({ current, next }) => {
      if (current.pathname === next.pathname) return false;
      return !(await saveNow());
    },
    enableBeforeUnload: false,
  });

  useEffect(
    () =>
      quitWork.hold({
        pending: () => dirtyMetaRef.current || dirtyFramesRef.current.size > 0,
        finish: saveNow,
      }),
    [saveNow],
  );

  // Playback timer — strictly capped at <= 3 fps, and disabled when reduced motion is active.
  useEffect(() => {
    if (!playing || reducedMotion || frames.length <= 1) return undefined;
    const ms = delayMsForBand(band, speed);
    return scope.setInterval(() => {
      setPlayIndex((current) => stepPlaybackIndex(current, frames.length, 1));
    }, ms);
  }, [playing, reducedMotion, frames.length, band, speed, scope]);

  // Arrow keys step frames while playing under reduced motion (or stopped in player).
  useEffect(() => {
    if (!playing) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        setPlayIndex((current) => stepPlaybackIndex(current, frames.length, 1));
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setPlayIndex((current) => stepPlaybackIndex(current, frames.length, -1));
      } else if (event.key === 'Escape') {
        event.preventDefault();
        setPlaying(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [playing, frames.length]);

  const brushSize = (sizes[Math.min(1, sizes.length - 1)] ?? sizes[0])?.brush ?? 48;
  const driver = useToolDriver({
    mirror: false,
    picking: false,
    onPicked: () => undefined,
    tool,
    effect: undefined,
    color,
    brushSize,
    tip: roundTip,
    shape: { kind: 'heart', style: 'filled' },
    fillStyleId: 'solid',
    stamp: { id: 'butterfly', size: 1, flipX: false, rotation: 0 },
    stampSize: 120,
    audio,
    studioRef: activeDocRef,
    onColorUsed: () => undefined,
    startText: () => undefined,
    runWholePicture: () => Promise.resolve(),
  });

  // useCarry adapter so frame reordering works by drag, click, and keyboard.
  const carryKit = useMemo(
    () => ({
      scope,
      play: (name: Parameters<typeof audio.play>[0]) => audio.play(name),
      speak: say,
      speakLabel: (handle: SpokenHandle) => void audio.speakLabel(handle),
      holdCheckpoint: () => {
        setCarryHolds((count) => count + 1);
        let released = false;
        return () => {
          if (released) return;
          released = true;
          setCarryHolds((count) => Math.max(0, count - 1));
        };
      },
      held: carryHolds > 0,
    }),
    [scope, audio, say, carryHolds],
  );

  const carry = useCarry<string, string>(carryKit, {
    kind: 'targets',
    onClick: (frameId) => {
      const idx = framesRef.current.findIndex((frame) => frame.id === frameId);
      if (idx >= 0) {
        canvasRef.current?.lift();
        activeDocRef.current.end();
        setPlaying(false);
        setActiveIndex(idx);
      }
      return true;
    },
    onDrop: (sourceId, targetId) => {
      if (sourceId === targetId) return;
      const reordered = reorderFrameById(framesRef.current, sourceId, targetId);
      const nextIndex = reordered.findIndex((frame) => frame.id === sourceId);
      setFrames(reordered);
      if (nextIndex >= 0) setActiveIndex(nextIndex);
      dirtyMetaRef.current = true;
      audio.play('snap');
      scheduleSave();
    },
  });

  const handleAddBlank = (): void => {
    canvasRef.current?.lift();
    activeDocRef.current.end();
    const added = appendBlankFrame(frames, activeIndex, maxFrames, newPictureId());
    if (added === null) {
      say(strings.frameLimitReached);
      return;
    }
    setPlaying(false);
    setFrames(added.frames);
    setActiveIndex(added.index);
    const created = added.frames[added.index];
    if (created !== undefined) {
      dirtyFramesRef.current.add(created.id);
      refreshSingleThumb(created);
    }
    dirtyMetaRef.current = true;
    audio.play('page-turn');
    say(strings.addBlank);
    scheduleSave();
  };

  const handleCopyFrame = (): void => {
    canvasRef.current?.lift();
    activeDocRef.current.end();
    const added = duplicateFrameAt(frames, activeIndex, maxFrames, newPictureId());
    if (added === null) {
      say(strings.frameLimitReached);
      return;
    }
    setPlaying(false);
    setFrames(added.frames);
    setActiveIndex(added.index);
    const created = added.frames[added.index];
    if (created !== undefined) {
      dirtyFramesRef.current.add(created.id);
      refreshSingleThumb(created);
    }
    dirtyMetaRef.current = true;
    audio.play('snap');
    say(strings.copyFrame);
    scheduleSave();
  };

  const handleRemoveFrame = (): void => {
    canvasRef.current?.lift();
    activeDocRef.current.end();
    const removed = removeFrameAt(frames, activeIndex);
    if (removed === null) return;
    setPlaying(false);
    setFrames(removed.frames);
    setActiveIndex(removed.index);
    dirtyFramesRef.current.delete(removed.removedId);
    dirtyMetaRef.current = true;
    audio.play('whoosh');
    say(strings.removeFrame);
    scheduleSave();
  };

  const handleShiftFrame = (delta: -1 | 1): void => {
    const moved = moveFrame(frames, activeIndex, activeIndex + delta);
    if (moved.index === activeIndex) return;
    setFrames(moved.frames);
    setActiveIndex(moved.index);
    dirtyMetaRef.current = true;
    audio.play('snap');
    say(delta < 0 ? strings.moveLeft : strings.moveRight);
    scheduleSave();
  };

  const handleNewMovie = async (): Promise<void> => {
    canvasRef.current?.lift();
    activeDocRef.current.end();
    if (!(await saveNow())) return;
    const fresh = [createBlankFrame(newPictureId())];
    savedAssetsRef.current.clear();
    dirtyFramesRef.current.clear();
    dirtyMetaRef.current = false;
    hasContentRef.current = false;
    workIdRef.current = null;
    setWorkId(null);
    setFrames(fresh);
    setActiveIndex(0);
    setPlayIndex(0);
    setPlaying(false);
    setSpeed('medium');
    setOverlay(null);
    refreshThumbs(fresh);
    say(strings.instruction);
  };

  const handleImportGallery = async (pictureIds: readonly string[]): Promise<void> => {
    if (importing) return;
    setImporting(true);
    try {
      if (!(await saveNow())) return;
      const imported: MovieFrame[] = [];
      for (const picId of pictureIds.slice(0, maxFrames)) {
        const read = await pictures.read(picId, 'picture');
        if (!read.ok) continue;
        const decoded = await decodePicture(read.value);
        imported.push(createFrameFromSurface(newPictureId(), decoded.picture));
      }
      if (imported.length === 0) {
        say(strings.pickMoreFailed);
        return;
      }
      const nextId = newPictureId();
      savedAssetsRef.current.clear();
      dirtyFramesRef.current = new Set(imported.map((frame) => frame.id));
      dirtyMetaRef.current = true;
      hasContentRef.current = true;
      workIdRef.current = nextId;
      setWorkId(nextId);
      setFrames(imported);
      setActiveIndex(0);
      setPlayIndex(0);
      setPlaying(false);
      setOverlay(null);
      refreshThumbs(imported);
      scheduleSave();
      say(reducedMotion ? strings.stepHint : strings.play);
    } finally {
      setImporting(false);
    }
  };

  const togglePlay = (): void => {
    canvasRef.current?.lift();
    activeDocRef.current.end();
    if (playing) {
      setPlaying(false);
      say(strings.stop);
      return;
    }
    setPlayIndex(0);
    setPlaying(true);
    say(reducedMotion ? strings.stepHint : strings.play);
  };

  const ghostUrl = useMemo(() => {
    if (!showGhost || prevFrame === undefined || playing) return '';
    return surfacePreviewUrl(prevFrame.doc.doc.paint, GHOST_W, GHOST_H);
  }, [showGhost, prevFrame, playing]);

  const currentPlayFrame = frames[playIndex % frames.length] ?? frames[0];
  const playUrl = currentPlayFrame === undefined ? '' : (thumbUrls.get(currentPlayFrame.id) ?? '');
  const fullPlayUrl = useMemo(() => {
    if (!playing || currentPlayFrame === undefined) return '';
    return surfacePreviewUrl(currentPlayFrame.doc.doc.paint, GHOST_W, GHOST_H);
  }, [playing, currentPlayFrame]);

  if (opening || activeFrame === undefined) {
    return (
      <div className='wk-paint-screen wk-moving-screen'>
        <Screen
          exit={
            <IconButton
              label={t(controls.goBack)}
              icon={<InterfaceIcon name='exit' />}
              onClick={() => void navigate({ to: PAINT_STUDIO_PATH })}
            />
          }
        >
          <output className='wk-paint-empty'>{t(paintStrings.loading)}</output>
        </Screen>
      </div>
    );
  }

  const renderToolButtons = (closeOnPick: boolean) => (
    <>
      <StudioButton
        label={t(paintStrings['tool-brush'])}
        picture={<EmojiPicture id='paintbrush' />}
        pressed={tool === 'brush' && !playing}
        onClick={() => {
          setPlaying(false);
          setTool('brush');
          say(paintStrings['tool-brush']);
          if (closeOnPick) setOverlay(null);
        }}
      />
      <StudioButton
        label={t(paintStrings['tool-eraser'])}
        picture={<EmojiPicture id='sponge' />}
        pressed={tool === 'eraser' && !playing}
        onClick={() => {
          setPlaying(false);
          setTool('eraser');
          say(paintStrings['tool-eraser']);
          if (closeOnPick) setOverlay(null);
        }}
      />
      <StudioButton
        label={t(paintStrings['tool-fill'])}
        picture={<EmojiPicture id='bucket' />}
        pressed={tool === 'fill' && !playing}
        onClick={() => {
          setPlaying(false);
          setTool('fill');
          say(paintStrings['tool-fill']);
          if (closeOnPick) setOverlay(null);
        }}
      />
      <StudioButton
        label={t(strings.showLast)}
        picture={<MovieGlyph name='ghost' />}
        pressed={showGhost}
        onClick={() => {
          setShowGhost((on) => !on);
          say(strings.showLast);
          if (closeOnPick) setOverlay(null);
        }}
      />
      <IconButton
        label={t(paintStrings.undo)}
        icon={<InterfaceIcon name='undo' />}
        disabled={playing || !activeFrame.doc.canUndo}
        onClick={() => activeFrame.doc.undo()}
      />
      <IconButton
        label={t(paintStrings.redo)}
        icon={<InterfaceIcon name='redo' />}
        disabled={playing || !activeFrame.doc.canRedo}
        onClick={() => activeFrame.doc.redo()}
      />
    </>
  );

  const renderColorButtons = (closeOnPick: boolean) =>
    palette.map((entry) => {
      const selected = color.r === entry.color.r && color.g === entry.color.g && color.b === entry.color.b;
      return (
        <button
          key={entry.id}
          type='button'
          className='wk-paint-swatch'
          style={{ '--wk-swatch': `rgb(${entry.color.r} ${entry.color.g} ${entry.color.b})` }}
          aria-label={t(entry.name)}
          aria-pressed={selected}
          onClick={() => {
            setColor(entry.color);
            say(entry.name);
            if (closeOnPick) setOverlay(null);
          }}
        />
      );
    });

  const cycleSpeed = (): void => {
    const idx = allowedSpeeds.indexOf(speed);
    const next = allowedSpeeds[(idx + 1) % allowedSpeeds.length] ?? 'medium';
    setSpeed(next);
    dirtyMetaRef.current = true;
    say(strings[`speed-${next}`]);
    scheduleSave();
  };
  const speedButtonLabel = `${t(strings.speed)}: ${t(strings[`speed-${speed}`])}`;

  return (
    <div
      className='wk-paint-screen wk-moving-screen'
      data-ready='true'
      data-compact={compact ? 'true' : undefined}
      data-playing={playing ? 'true' : undefined}
    >
      <Screen
        exit={
          <>
            <IconButton
              label={t(controls.goBack)}
              icon={<InterfaceIcon name='exit' />}
              onClick={() => void navigate({ to: PAINT_STUDIO_PATH })}
            />
            <IconButton
              label={t(strings.library)}
              icon={<MovieGlyph name='film' />}
              aria-expanded={overlay === 'library'}
              onClick={() => setOverlay(overlay === 'library' ? null : 'library')}
            />
            {compact ? (
              <>
                <IconButton
                  label={t(paintStrings.tools)}
                  icon={<EmojiPicture id={TOOL_EMOJI[tool]} />}
                  aria-expanded={overlay === 'tools'}
                  onClick={() => setOverlay(overlay === 'tools' ? null : 'tools')}
                />
                <IconButton
                  label={t(paintStrings.colors)}
                  icon={
                    <span
                      className='wk-moving-color-dot'
                      aria-hidden='true'
                      style={{ '--wk-swatch': `rgb(${color.r} ${color.g} ${color.b})` }}
                    />
                  }
                  aria-expanded={overlay === 'colors'}
                  onClick={() => setOverlay(overlay === 'colors' ? null : 'colors')}
                />
              </>
            ) : (
              <>
                <IconButton
                  label={t(strings.newMovie)}
                  icon={<Glyph name='paper' />}
                  onClick={() => void handleNewMovie()}
                />
                <IconButton
                  label={t(strings.fromGallery)}
                  icon={<EmojiPicture id='picture' />}
                  aria-expanded={overlay === 'gallery'}
                  onClick={() => setOverlay(overlay === 'gallery' ? null : 'gallery')}
                />
              </>
            )}
          </>
        }
        instruction={
          compact ? (
            <>
              <IconButton
                className='wk-moving-play-compact'
                variant='primary'
                label={t(playing ? strings.stop : strings.play)}
                icon={<MovieGlyph name={playing ? 'stop' : 'play'} />}
                onClick={togglePlay}
              />
              {allowedSpeeds.length > 1 && (
                <IconButton
                  label={speedButtonLabel}
                  icon={<EmojiPicture id={SPEED_ICONS[speed]} />}
                  onClick={cycleSpeed}
                />
              )}
              <IconButton
                label={t(controls.replay)}
                icon={<InterfaceIcon name='replay' />}
                onClick={() => say(reducedMotion ? strings.instructionReduced : strings.instruction)}
              />
            </>
          ) : (
            <IconButton
              label={t(controls.replay)}
              icon={<InterfaceIcon name='replay' />}
              onClick={() => say(reducedMotion ? strings.instructionReduced : strings.instruction)}
            />
          )
        }
        end={<MuteControl />}
      >
        <ScreenHeading className='wk-paint-sr-only'>{t(strings.title)}</ScreenHeading>
        <div className='wk-moving-layout'>
          <div className='wk-moving-workspace'>
            {!compact && (
              <div
                className='wk-moving-tools'
                role='toolbar'
                aria-orientation='vertical'
                aria-label={t(paintStrings.tools)}
              >
                {renderToolButtons(false)}
              </div>
            )}

            <div className='wk-moving-stage'>
              {playing ? (
                <div className='wk-moving-player-box'>
                  <img
                    className='wk-moving-player-img'
                    src={fullPlayUrl || playUrl}
                    alt={`${t(strings.frameNumber)} ${String(playIndex + 1)}`}
                    draggable={false}
                  />
                  {reducedMotion && (
                    <div className='wk-moving-step-controls'>
                      <IconButton
                        label={t(strings.previousPicture)}
                        icon={<MovieGlyph name='stepBack' />}
                        onClick={() => setPlayIndex((current) => stepPlaybackIndex(current, frames.length, -1))}
                      />
                      <span className='wk-moving-step-note wk-reading-text'>{t(strings.stepHint)}</span>
                      <IconButton
                        label={t(strings.nextPictureStep)}
                        icon={<MovieGlyph name='stepNext' />}
                        onClick={() => setPlayIndex((current) => stepPlaybackIndex(current, frames.length, 1))}
                      />
                    </div>
                  )}
                </div>
              ) : (
                <StudioCanvas
                  studio={activeFrame.doc}
                  driver={driver}
                  scope={scope}
                  busy={overlay !== null}
                  zoomable={false}
                  moving={false}
                  onPenChange={() => undefined}
                  handleRef={canvasRef}
                  overlay={
                    showGhost && ghostUrl !== '' ? (
                      <img className='wk-moving-ghost' src={ghostUrl} alt='' aria-hidden='true' draggable={false} />
                    ) : null
                  }
                />
              )}
              {saveFailed && <output className='wk-paint-problem wk-moving-notice'>{t(strings.saveFailed)}</output>}
              {loadFailed && <output className='wk-paint-problem wk-moving-notice'>{t(strings.loadFailed)}</output>}

              {overlay === 'library' && (
                <MovingLibraryDialog
                  works={works}
                  currentId={workId}
                  onOpen={(id) => void openMovie(id)}
                  onNew={compact ? () => void handleNewMovie() : undefined}
                  onFromGallery={compact ? () => setOverlay('gallery') : undefined}
                  onClose={() => setOverlay(null)}
                  say={say}
                />
              )}
              {overlay === 'gallery' && (
                <GalleryPickerDialog
                  pictures={pictures}
                  maxFrames={maxFrames}
                  busy={importing}
                  onConfirm={(ids) => void handleImportGallery(ids)}
                  onGoPaint={() => {
                    void (async () => {
                      if (await saveNow()) void navigate({ to: PAINT_STUDIO_PATH });
                    })();
                  }}
                  onClose={() => setOverlay(null)}
                  say={say}
                />
              )}
              {overlay === 'tools' && compact && (
                <PickerPanel title={t(paintStrings.tools)} onClose={() => setOverlay(null)} wide>
                  <div
                    className='wk-moving-tools wk-moving-tools-compact'
                    role='toolbar'
                    aria-label={t(paintStrings.tools)}
                  >
                    {renderToolButtons(true)}
                  </div>
                </PickerPanel>
              )}
              {overlay === 'colors' && compact && (
                <PickerPanel title={t(paintStrings.colors)} onClose={() => setOverlay(null)} wide>
                  <fieldset className='wk-moving-colors wk-moving-colors-compact' aria-label={t(paintStrings.colors)}>
                    {renderColorButtons(true)}
                  </fieldset>
                </PickerPanel>
              )}
            </div>

            {!compact && (
              <fieldset className='wk-moving-colors' aria-label={t(paintStrings.colors)}>
                {renderColorButtons(false)}
              </fieldset>
            )}
          </div>

          <div className='wk-moving-bar'>
            {!compact && (
              <div className='wk-moving-controls'>
                <StudioButton
                  className='wk-moving-play-btn'
                  data-variant='primary'
                  label={t(playing ? strings.stop : strings.play)}
                  picture={<MovieGlyph name={playing ? 'stop' : 'play'} />}
                  onClick={togglePlay}
                />
                {allowedSpeeds.length > 1 && (
                  <fieldset className='wk-moving-speeds' aria-label={t(strings.speed)}>
                    {allowedSpeeds.map((option) => (
                      <StudioButton
                        key={option}
                        className='wk-moving-speed-btn'
                        label={t(strings[`speed-${option}`])}
                        picture={<EmojiPicture id={SPEED_ICONS[option]} />}
                        pressed={speed === option}
                        onClick={() => {
                          setSpeed(option);
                          dirtyMetaRef.current = true;
                          say(strings[`speed-${option}`]);
                          scheduleSave();
                        }}
                      />
                    ))}
                  </fieldset>
                )}
              </div>
            )}

            <fieldset className='wk-moving-strip' aria-label={t(strings.framesLabel)}>
              {frames.map((frame, index) => {
                const selected = index === activeIndex && !playing;
                const url = thumbUrls.get(frame.id) ?? '';
                const itemProps = carry.item(frame.id);
                const targetProps = carry.target(frame.id);
                return (
                  <button
                    key={frame.id}
                    type='button'
                    className='wk-moving-frame-card'
                    data-frame-index={index}
                    data-selected={selected ? 'true' : undefined}
                    data-playing-now={playing && index === playIndex ? 'true' : undefined}
                    aria-label={`${t(strings.frameNumber)} ${String(index + 1)}`}
                    {...itemProps}
                    ref={(el) => {
                      itemProps.ref(el);
                      targetProps.ref(el);
                    }}
                    data-carry-target={targetProps['data-carry-target']}
                    data-carry-valid={targetProps['data-carry-valid']}
                    data-carry-over={targetProps['data-carry-over']}
                    aria-pressed={selected}
                  >
                    {url !== '' ? <img src={url} alt='' draggable={false} /> : null}
                    <span className='wk-moving-frame-num' aria-hidden='true'>
                      {index + 1}
                    </span>
                  </button>
                );
              })}
            </fieldset>

            <div className='wk-moving-frame-actions'>
              {!youngest && (
                <>
                  <IconButton
                    label={t(strings.moveLeft)}
                    icon={<MovieGlyph name='moveLeft' />}
                    disabled={activeIndex <= 0}
                    onClick={() => handleShiftFrame(-1)}
                  />
                  <IconButton
                    label={t(strings.moveRight)}
                    icon={<MovieGlyph name='moveRight' />}
                    disabled={activeIndex >= frames.length - 1}
                    onClick={() => handleShiftFrame(1)}
                  />
                </>
              )}
              <IconButton
                label={t(strings.addBlank)}
                icon={<MovieGlyph name='addFrame' />}
                disabled={frames.length >= maxFrames}
                onClick={handleAddBlank}
              />
              <IconButton
                label={t(strings.copyFrame)}
                icon={<MovieGlyph name='copyFrame' />}
                disabled={frames.length >= maxFrames}
                onClick={handleCopyFrame}
              />
              <IconButton
                label={t(strings.removeFrame)}
                icon={<EmojiPicture id='trash-can' />}
                disabled={frames.length <= 1}
                onClick={handleRemoveFrame}
              />
            </div>
          </div>
        </div>
      </Screen>
    </div>
  );
}
