import { useNavigate } from '@tanstack/react-router';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { kitScheduler } from '../../../activityShell/kitTime.ts';
import { MuteControl } from '../../../activityShell/ShellControls.tsx';
import { TryAgainScreen } from '../../../activityShell/TryAgainScreen.tsx';
import { createScopeLifetime } from '../../../activityShell/useScope.ts';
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
import type { MovieSpeed } from '../../../core/storage/works.ts';
import { t, type SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { strings as controls } from '../../../core/strings/shared/controls.ts';
import type { EmojiId } from '../../../core/strings/shared/emoji.ts';
import { brushTips } from '../../../registry/paint.ts';
import { useBoundedPictures, useBoundedWorks } from '../boundedPictures.ts';
import { OrderMoveButton, OrderStrip, useOrderStrip } from '../OrderStrip.tsx';
import { PAINT_STUDIO_PATH } from '../paths.ts';
import { strings as paintStrings } from '../strings.ts';
import { EmojiPicture, Glyph, StudioButton } from '../studio/controls.tsx';
import { PickerPanel } from '../studio/panels.tsx';
import { decodePicture, encodePicture } from '../studio/pictureFile.ts';
import { StudioCanvas, type StudioCanvasHandle } from '../studio/StudioCanvas.tsx';
import { paletteFor, sizesFor } from '../studio/studioOptions.ts';
import { useCompactPhone } from '../studio/useCompactPhone.ts';
import { useToolDriver } from '../studio/useToolDriver.ts';
import { useWorkDraft } from '../works/useWorkDraft.ts';
import type { WorkDraftAdapter } from '../works/workDraftController.ts';
import { GalleryPickerDialog } from './GalleryPickerDialog.tsx';
import { MovingLibraryDialog } from './MovingLibraryDialog.tsx';
import { MovieGlyph } from './movieGlyphs.tsx';
import {
  appendBlankFrame,
  createBlankFrame,
  createFrameFromSurface,
  delayMsForBand,
  duplicateFrameAt,
  maxFramesFor,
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

interface MovieDraft {
  readonly speed: MovieSpeed;
  readonly frames: readonly MovieFrame[];
}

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

const THUMB_W = 192;
const THUMB_H = 120;
const GHOST_W = 640;
const GHOST_H = 400;
const LOAD_FAILED_MESSAGE = [strings.loadFailed] as const;

export function MovingPicturesScreen({ initialMovieId }: { initialMovieId: string | null }) {
  const band = useBand();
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

  const say = useCallback((handle: SpokenHandle) => void audio.speak(handle), [audio]);

  const adapter = useMemo<WorkDraftAdapter<'movie', MovieDraft>>(
    () => ({
      kind: 'movie',
      createEmpty: () => ({ speed: 'medium', frames: [createBlankFrame(newPictureId())] }),
      hasContent: (data) => data.frames.some((frame) => !frame.doc.blank),
      liveAssets: (data) => data.frames.map((frame) => frame.id),
      fromLoaded: async (parsed, assets) => {
        const loadedFrames: MovieFrame[] = [];
        for (const frameId of parsed.frames) {
          const bytes = assets.get(frameId);
          if (bytes === undefined) throw new Error(`Missing frame ${frameId}`);
          const decoded = await decodePicture(bytes);
          loadedFrames.push(createFrameFromSurface(frameId, decoded.picture));
        }
        if (loadedFrames.length === 0) throw new Error('Empty movie');
        // Keep the saved speed and all frames even if another band created them.
        return { data: { speed: parsed.speed, frames: loadedFrames }, assets: new Map() };
      },
      beforeSnapshot: (data) => {
        for (const frame of data.frames) frame.doc.end();
      },
      prepareSave: async ({ data, putAssetIds }) => {
        const first = data.frames[0];
        if (first === undefined) throw new Error('Empty movie');
        const toPut = new Set(putAssetIds);
        const putAssets: Record<string, Uint8Array> = {};
        let firstThumbnail: Uint8Array | null = null;
        for (const frame of data.frames) {
          if (toPut.has(frame.id) || frame.id === first.id) {
            const encoded = await encodePicture(frame.doc.doc, null);
            if (toPut.has(frame.id)) putAssets[frame.id] = encoded.png;
            if (frame.id === first.id) firstThumbnail = encoded.thumbnail;
          }
        }
        if (firstThumbnail === null) throw new Error('Missing thumbnail');
        return {
          data: serializeMovieData(data.speed, data.frames),
          thumbnail: firstThumbnail,
          putAssets,
        };
      },
    }),
    [],
  );

  const { controller, draft } = useWorkDraft({
    works,
    adapter,
    scope,
    initialId: initialMovieId,
    onSaveFailed: useCallback(() => say(strings.saveFailed), [say]),
  });

  const [activeIndex, setActiveIndex] = useState(0);
  const [tool, setTool] = useState<MovieTool>('brush');
  const [color, setColor] = useState<Color>(() => palette[0]?.color ?? PAPER);
  const [showGhost, setShowGhost] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [playIndex, setPlayIndex] = useState(0);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [importing, setImporting] = useState(false);
  const [, setPaintTick] = useState(0);
  const [thumbUrls, setThumbUrls] = useState<ReadonlyMap<string, string>>(new Map());
  const [carryHolds, setCarryHolds] = useState(0);
  const importSeqRef = useRef(0);
  const readyTokenRef = useRef<number | null>(null);

  const changeOverlay = useCallback((next: Overlay) => {
    if (next !== 'gallery') {
      importSeqRef.current += 1;
      setImporting(false);
    }
    setOverlay(next);
  }, []);

  const readyData = draft.status === 'ready' ? draft.data : null;
  const readyToken = draft.status === 'ready' ? draft.token : null;
  const frames = readyData?.frames ?? [];
  const activeFrame = frames[Math.min(activeIndex, Math.max(0, frames.length - 1))] ?? frames[0];
  const prevFrame = activeIndex > 0 ? frames[activeIndex - 1] : undefined;

  const [fallbackDoc] = useState(() => createBlankFrame('init').doc);
  const framesRef = useRef<readonly MovieFrame[]>(frames);
  const activeDocRef = useRef(activeFrame?.doc ?? fallbackDoc);
  const settledVersionsRef = useRef(new WeakMap<typeof fallbackDoc, number>());
  const lastResetTokenRef = useRef<number | null>(null);
  const playingRef = useRef(playing);
  const playIndexRef = useRef(playIndex);
  const carryActiveRef = useRef(false);

  useLayoutEffect(() => {
    framesRef.current = frames;
    readyTokenRef.current = readyToken;
    playingRef.current = playing;
    playIndexRef.current = playIndex;
    if (activeFrame !== undefined) activeDocRef.current = activeFrame.doc;
  });

  useEffect(() => {
    return () => {
      importSeqRef.current += 1;
    };
  }, []);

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
      scopeLifetime.close();
    };
  }, [scopeLifetime]);

  // Reset playback and strip thumbnails whenever a different movie draft becomes ready.
  useEffect(() => {
    if (draft.status !== 'ready' || lastResetTokenRef.current === draft.token) return;
    lastResetTokenRef.current = draft.token;
    setActiveIndex(0);
    setPlayIndex(0);
    setPlaying(false);
    refreshThumbs(draft.data.frames);
  }, [draft, refreshThumbs]);

  useEffect(() => {
    if (initialMovieId !== null) return undefined;
    const timer = scope.setTimeout(() => {
      say(reducedMotion ? strings.instructionReduced : strings.instruction);
    }, 0);
    return timer;
  }, [initialMovieId, reducedMotion, say, scope]);

  // Ends any in-progress stroke and marks its frame dirty synchronously before switching frames, reordering, or leaving.
  const settleStroke = useCallback((): void => {
    canvasRef.current?.lift();
    const doc = activeDocRef.current;
    doc.end();
    const frame = framesRef.current.find((item) => item.doc === doc);
    const token = readyTokenRef.current;
    if (frame === undefined || token === null) return;
    const settled = settledVersionsRef.current.get(doc);
    if (settled === doc.version) return;
    settledVersionsRef.current.set(doc, doc.version);
    controller.edit((curr) => curr, { dirtyAssetIds: [frame.id], expectedToken: token });
    refreshSingleThumb(frame);
  }, [controller, refreshSingleThumb]);

  // Subscribe to active frame's StudioDocument to record asset revision changes and refresh its thumbnail.
  useEffect(() => {
    if (activeFrame === undefined || readyToken === null) return undefined;
    const doc = activeFrame.doc;
    if (!settledVersionsRef.current.has(doc)) settledVersionsRef.current.set(doc, doc.version);
    return doc.subscribe(() => {
      setPaintTick((tick) => tick + 1);
      if (doc.version !== settledVersionsRef.current.get(doc)) {
        settledVersionsRef.current.set(doc, doc.version);
        controller.edit((curr) => curr, { dirtyAssetIds: [activeFrame.id], expectedToken: readyToken });
        refreshSingleThumb(activeFrame);
      }
    });
  }, [activeFrame, readyToken, controller, refreshSingleThumb]);

  // Playback timer — strictly capped at <= 3 fps, and disabled when reduced motion is active.
  const playbackSpeed: MovieSpeed = readyData?.speed ?? 'medium';
  useEffect(() => {
    if (!playing || reducedMotion || frames.length <= 1) return undefined;
    const ms = delayMsForBand(band, playbackSpeed);
    return scope.setInterval(() => {
      setPlayIndex((current) => stepPlaybackIndex(current, frames.length, 1));
    }, ms);
  }, [playing, reducedMotion, frames.length, band, playbackSpeed, scope]);

  // Arrow keys step frames while playing under reduced motion (or stopped in player).
  useEffect(() => {
    if (!playing) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || carryActiveRef.current) return;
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

  const orderStrip = useOrderStrip({
    kit: carryKit,
    onSelect: (id) => {
      const index = framesRef.current.findIndex((frame) => frame.id === id);
      if (index < 0) return;
      settleStroke();
      setPlaying(false);
      setActiveIndex(index);
    },
    onReorder: (sourceId, targetId) => {
      settleStroke();
      const reordered = reorderFrameById(framesRef.current, sourceId, targetId);
      const nextIndex = reordered.findIndex((frame) => frame.id === sourceId);
      if (controller.edit((curr) => ({ ...curr, frames: reorderFrameById(curr.frames, sourceId, targetId) }))) {
        if (nextIndex >= 0) setActiveIndex(nextIndex);
        audio.play('snap');
      }
    },
    say,
  });

  useLayoutEffect(() => {
    carryActiveRef.current = orderStrip.carry.carried !== null;
  }, [orderStrip.carry.carried]);

  const handleMoveStart = (): string | null => {
    settleStroke();
    const list = framesRef.current;
    if (list.length === 0) return null;
    if (playingRef.current) {
      const shownIndex = playIndexRef.current % list.length;
      setPlaying(false);
      setActiveIndex(shownIndex);
      return list[shownIndex]?.id ?? null;
    }
    return list[Math.min(activeIndex, list.length - 1)]?.id ?? null;
  };

  const handleBack = (): void => {
    settleStroke();
    void controller.leaveDraft(() => navigate({ to: PAINT_STUDIO_PATH }));
  };

  const handleNewMovie = async (): Promise<void> => {
    settleStroke();
    const started = await controller.newWork();
    if (!started) return;
    setOverlay(null);
    importSeqRef.current += 1;
    setImporting(false);
    say(strings.instruction);
  };

  const handleOpenMovie = async (id: string): Promise<void> => {
    settleStroke();
    changeOverlay(null);
    await controller.openWork(id);
  };

  const ghostUrl = useMemo(() => {
    if (!showGhost || prevFrame === undefined || playing) return '';
    return surfacePreviewUrl(prevFrame.doc.doc.paint, GHOST_W, GHOST_H);
  }, [showGhost, prevFrame, playing]);

  const currentPlayFrame = frames[playIndex % Math.max(1, frames.length)] ?? frames[0];
  const playUrl = currentPlayFrame === undefined ? '' : (thumbUrls.get(currentPlayFrame.id) ?? '');
  const fullPlayUrl = useMemo(() => {
    if (!playing || currentPlayFrame === undefined) return '';
    return surfacePreviewUrl(currentPlayFrame.doc.doc.paint, GHOST_W, GHOST_H);
  }, [playing, currentPlayFrame]);

  if (draft.status === 'loading') {
    return (
      <div className='wk-paint-screen wk-moving-screen'>
        <Screen
          exit={<IconButton label={t(controls.goBack)} icon={<InterfaceIcon name='exit' />} onClick={handleBack} />}
        >
          <output className='wk-paint-empty'>{t(paintStrings.loading)}</output>
        </Screen>
      </div>
    );
  }

  if (draft.status === 'failed' || activeFrame === undefined) {
    return (
      <TryAgainScreen
        message={LOAD_FAILED_MESSAGE}
        onTryAgain={() => void controller.retryLoad()}
        exit={
          <>
            <IconButton label={t(controls.goBack)} icon={<InterfaceIcon name='exit' />} onClick={handleBack} />
            <IconButton
              label={t(strings.newMovie)}
              icon={<Glyph name='paper' />}
              onClick={() => void handleNewMovie()}
            />
          </>
        }
      />
    );
  }

  const workId = draft.id;
  const speed = draft.data.speed;
  const saveFailed = draft.saveFailed;
  const deleting = draft.deleting;

  const currentFrameIndex = (): number => {
    if (frames.length === 0) return 0;
    if (playingRef.current) {
      return playIndexRef.current % frames.length;
    }
    return Math.min(activeIndex, frames.length - 1);
  };

  const handleAddBlank = (): void => {
    settleStroke();
    const targetIndex = currentFrameIndex();
    const added = appendBlankFrame(frames, targetIndex, maxFrames, newPictureId());
    if (added === null) {
      say(strings.frameLimitReached);
      return;
    }
    const created = added.frames[added.index];
    if (
      controller.edit((curr) => ({ ...curr, frames: added.frames }), {
        dirtyAssetIds: created === undefined ? undefined : [created.id],
      })
    ) {
      setPlaying(false);
      setActiveIndex(added.index);
      if (created !== undefined) refreshSingleThumb(created);
      audio.play('page-turn');
      say(strings.addBlank);
    }
  };

  const handleCopyFrame = (): void => {
    settleStroke();
    const targetIndex = currentFrameIndex();
    const added = duplicateFrameAt(frames, targetIndex, maxFrames, newPictureId());
    if (added === null) {
      say(strings.frameLimitReached);
      return;
    }
    const created = added.frames[added.index];
    if (
      controller.edit((curr) => ({ ...curr, frames: added.frames }), {
        dirtyAssetIds: created === undefined ? undefined : [created.id],
      })
    ) {
      setPlaying(false);
      setActiveIndex(added.index);
      if (created !== undefined) refreshSingleThumb(created);
      audio.play('snap');
      say(strings.copyFrame);
    }
  };

  const handleRemoveFrame = (): void => {
    settleStroke();
    const targetIndex = currentFrameIndex();
    const removed = removeFrameAt(frames, targetIndex);
    if (removed === null) return;
    if (controller.edit((curr) => ({ ...curr, frames: removed.frames }))) {
      setPlaying(false);
      setActiveIndex(removed.index);
      audio.play('whoosh');
      say(strings.removeFrame);
    }
  };

  const handleImportGallery = async (pictureIds: readonly string[]): Promise<void> => {
    if (importing) return;
    const expectedToken = draft.token;
    const myImport = ++importSeqRef.current;
    setImporting(true);
    try {
      const imported: MovieFrame[] = [];
      for (const picId of pictureIds.slice(0, maxFrames)) {
        const read = await pictures.read(picId, 'picture');
        if (importSeqRef.current !== myImport || readyTokenRef.current !== expectedToken) return;
        if (!read.ok) continue;
        const decoded = await decodePicture(read.value);
        if (importSeqRef.current !== myImport || readyTokenRef.current !== expectedToken) return;
        imported.push(createFrameFromSurface(newPictureId(), decoded.picture));
      }
      if (imported.length === 0) {
        if (importSeqRef.current === myImport) say(strings.pickMoreFailed);
        return;
      }
      // Flush after decoding and immediately before replacing the draft so late edits are never lost.
      for (;;) {
        if (importSeqRef.current !== myImport || readyTokenRef.current !== expectedToken) return;
        const flushed = await controller.flush();
        if (!flushed || importSeqRef.current !== myImport) return;
        const after = controller.snapshot;
        if (after.status !== 'ready' || after.token !== expectedToken || after.deleting) return;
        if (!controller.hasPendingChanges()) break;
      }
      const replaced = controller.startDraftWith(
        { speed: 'medium', frames: imported },
        { dirtyAssetIds: imported.map((frame) => frame.id), expectedToken, requireClean: true },
      );
      if (!replaced) return;
      changeOverlay(null);
      say(reducedMotion ? strings.stepHint : strings.play);
    } finally {
      if (importSeqRef.current === myImport) setImporting(false);
    }
  };

  const togglePlay = (): void => {
    settleStroke();
    if (playing) {
      setPlaying(false);
      say(strings.stop);
      return;
    }
    setPlayIndex(0);
    setPlaying(true);
    say(reducedMotion ? strings.stepHint : strings.play);
  };

  const setMovieSpeed = (next: MovieSpeed): void => {
    if (controller.edit((curr) => ({ ...curr, speed: next }))) {
      say(strings[`speed-${next}`]);
    }
  };

  const cycleSpeed = (): void => {
    const idx = allowedSpeeds.indexOf(speed);
    const next = allowedSpeeds[(idx + 1) % allowedSpeeds.length] ?? 'medium';
    setMovieSpeed(next);
  };
  const speedButtonLabel = `${t(strings.speed)}: ${t(strings[`speed-${speed}`])}`;

  const renderToolButtons = (closeOnPick: boolean) => (
    <>
      <StudioButton
        label={t(paintStrings['tool-brush'])}
        picture={<EmojiPicture id='paintbrush' />}
        pressed={tool === 'brush' && !playing}
        disabled={deleting}
        onClick={() => {
          if (playingRef.current) setActiveIndex(currentFrameIndex());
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
        disabled={deleting}
        onClick={() => {
          if (playingRef.current) setActiveIndex(currentFrameIndex());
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
        disabled={deleting}
        onClick={() => {
          if (playingRef.current) setActiveIndex(currentFrameIndex());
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
        disabled={deleting}
        onClick={() => {
          setShowGhost((on) => !on);
          say(strings.showLast);
          if (closeOnPick) setOverlay(null);
        }}
      />
      <IconButton
        label={t(paintStrings.undo)}
        icon={<InterfaceIcon name='undo' />}
        disabled={deleting || playing || !activeFrame.doc.canUndo}
        onClick={() => activeFrame.doc.undo()}
      />
      <IconButton
        label={t(paintStrings.redo)}
        icon={<InterfaceIcon name='redo' />}
        disabled={deleting || playing || !activeFrame.doc.canRedo}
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
          disabled={deleting}
          onClick={() => {
            setColor(entry.color);
            say(entry.name);
            if (closeOnPick) setOverlay(null);
          }}
        />
      );
    });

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
            <IconButton label={t(controls.goBack)} icon={<InterfaceIcon name='exit' />} onClick={handleBack} />
            <IconButton
              label={t(strings.library)}
              icon={<MovieGlyph name='film' />}
              aria-expanded={overlay === 'library'}
              onClick={() => changeOverlay(overlay === 'library' ? null : 'library')}
            />
            {compact ? (
              <>
                <IconButton
                  label={t(paintStrings.tools)}
                  icon={<EmojiPicture id={TOOL_EMOJI[tool]} />}
                  disabled={deleting}
                  aria-expanded={overlay === 'tools'}
                  onClick={() => changeOverlay(overlay === 'tools' ? null : 'tools')}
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
                  disabled={deleting}
                  aria-expanded={overlay === 'colors'}
                  onClick={() => changeOverlay(overlay === 'colors' ? null : 'colors')}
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
                  disabled={deleting}
                  aria-expanded={overlay === 'gallery'}
                  onClick={() => changeOverlay(overlay === 'gallery' ? null : 'gallery')}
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
                  disabled={deleting}
                  onClick={cycleSpeed}
                />
              )}
              <IconButton
                data-paint-replay='true'
                label={t(controls.replay)}
                icon={<InterfaceIcon name='replay' />}
                onMouseDown={(event) => {
                  if (orderStrip.isCarryingRef.current) event.preventDefault();
                }}
                onClick={() => {
                  if (orderStrip.isCarryingRef.current) {
                    say(paintStrings.moveCardHint);
                    orderStrip.focusCarried();
                    return;
                  }
                  say(reducedMotion ? strings.instructionReduced : strings.instruction);
                }}
              />
            </>
          ) : (
            <IconButton
              data-paint-replay='true'
              label={t(controls.replay)}
              icon={<InterfaceIcon name='replay' />}
              onMouseDown={(event) => {
                if (orderStrip.isCarryingRef.current) event.preventDefault();
              }}
              onClick={() => {
                if (orderStrip.isCarryingRef.current) {
                  say(paintStrings.moveCardHint);
                  orderStrip.focusCarried();
                  return;
                }
                say(reducedMotion ? strings.instructionReduced : strings.instruction);
              }}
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
                  busy={overlay !== null || deleting}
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
              {deleting && (
                <output className='wk-paint-problem wk-moving-notice'>{t(paintStrings.movingToTrash)}</output>
              )}
              {!deleting && saveFailed && (
                <output className='wk-paint-problem wk-moving-notice'>{t(strings.saveFailed)}</output>
              )}

              {overlay === 'library' && (
                <MovingLibraryDialog
                  works={works}
                  currentId={workId}
                  onOpen={(id) => void handleOpenMovie(id)}
                  onCopy={(id, destId) => controller.copyWork(id, destId)}
                  onTrash={(id, deletionId) => controller.trashWork(id, deletionId)}
                  onRestore={(id) => controller.restoreWork(id)}
                  onNew={compact ? () => void handleNewMovie() : undefined}
                  onFromGallery={compact && !deleting ? () => changeOverlay('gallery') : undefined}
                  onClose={() => changeOverlay(null)}
                  say={say}
                />
              )}
              {overlay === 'gallery' && (
                <GalleryPickerDialog
                  pictures={pictures}
                  maxFrames={maxFrames}
                  busy={importing}
                  onConfirm={(ids) => void handleImportGallery(ids)}
                  onGoPaint={handleBack}
                  onClose={() => changeOverlay(null)}
                  say={say}
                />
              )}
              {overlay === 'tools' && compact && (
                <PickerPanel title={t(paintStrings.tools)} onClose={() => changeOverlay(null)} wide>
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
                <PickerPanel title={t(paintStrings.colors)} onClose={() => changeOverlay(null)} wide>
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
                        disabled={deleting}
                        onClick={() => setMovieSpeed(option)}
                      />
                    ))}
                  </fieldset>
                )}
              </div>
            )}

            <OrderStrip
              className='wk-moving-strip'
              cardClassName='wk-moving-frame-card'
              cardDataAttr='data-frame-index'
              ariaLabel={t(strings.framesLabel)}
              controller={orderStrip}
              items={frames.map((frame, index) => {
                const url = thumbUrls.get(frame.id) ?? '';
                return {
                  id: frame.id,
                  label: `${t(strings.frameNumber)} ${String(index + 1)}`,
                  selected: index === activeIndex && !playing,
                  playing: playing && index === playIndex,
                  content: (
                    <>
                      {url !== '' ? <img src={url} alt='' draggable={false} /> : null}
                      <span className='wk-moving-frame-num' aria-hidden='true'>
                        {index + 1}
                      </span>
                    </>
                  ),
                };
              })}
            />

            <div className='wk-moving-frame-actions'>
              <IconButton
                label={t(strings.addBlank)}
                icon={<MovieGlyph name='addFrame' />}
                disabled={deleting || frames.length >= maxFrames}
                onClick={handleAddBlank}
              />
              <OrderMoveButton
                activeId={activeFrame.id}
                disabled={deleting || frames.length <= 1}
                controller={orderStrip}
                onBeforePickUp={handleMoveStart}
              />
              <IconButton
                label={t(strings.copyFrame)}
                icon={<MovieGlyph name='copyFrame' />}
                disabled={deleting || frames.length >= maxFrames}
                onClick={handleCopyFrame}
              />
              <IconButton
                label={t(strings.removeFrame)}
                icon={<EmojiPicture id='trash-can' />}
                disabled={deleting || frames.length <= 1}
                onClick={handleRemoveFrame}
              />
            </div>
          </div>
        </div>
      </Screen>
    </div>
  );
}
