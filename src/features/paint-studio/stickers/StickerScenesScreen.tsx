import { useBlocker, useNavigate } from '@tanstack/react-router';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useCarry } from '../../../activityShell/carry/useCarry.ts';
import { kitScheduler } from '../../../activityShell/kitTime.ts';
import { MuteControl } from '../../../activityShell/ShellControls.tsx';
import { createScopeLifetime } from '../../../activityShell/useScope.ts';
import { quitWork } from '../../../app/kiosk/quitWork.ts';
import { useBand } from '../../../app/session/sessionHooks.ts';
import { useAudio } from '../../../audio/AudioProvider.tsx';
import { IconButton } from '../../../components/ui/IconButton.tsx';
import { InterfaceIcon } from '../../../components/ui/InterfaceIcon.tsx';
import { Screen } from '../../../components/ui/Screen.tsx';
import { ScreenHeading } from '../../../components/ui/ScreenHeading.tsx';
import { newPictureId } from '../../../core/storage/ids.ts';
import { parseWorkData, type SceneBackgroundPreset } from '../../../core/storage/works.ts';
import { t, type SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { strings as controls } from '../../../core/strings/shared/controls.ts';
import { strings as emojiNames, type EmojiId } from '../../../core/strings/shared/emoji.ts';
import { emojiUrl } from '../../../registry/emoji.ts';
import { useBoundedPictures, useBoundedWorks } from '../boundedPictures.ts';
import { WorkLibraryDialog, type WorkLibraryLabels } from '../gallery/WorkLibraryDialog.tsx';
import { PAINT_STUDIO_PATH } from '../paths.ts';
import { openPaintStudioWith } from '../startingPicture.ts';
import { strings as paintStrings } from '../strings.ts';
import { EmojiPicture, Glyph, StudioButton } from '../studio/controls.tsx';
import { useCompactPhone } from '../studio/useCompactPhone.ts';
import { BackgroundPickerDialog } from './BackgroundPickerDialog.tsx';
import {
  addSticker,
  allowsArrange,
  BASE_STICKER_RATIO,
  bringStickerToFront,
  createEmptyScene,
  duplicateSticker,
  hasSceneContent,
  isEmojiId,
  maxStickersFor,
  moveSticker,
  removeSticker,
  resizeSticker,
  rotateSticker,
  serializeSceneData,
  SIZE_STEP,
  type StickerSceneDraft,
} from './sceneModel.ts';
import { PRESET_BACKGROUND_URLS, renderScenePixels, renderSceneThumbnail } from './sceneRender.ts';
import { StickerGlyph } from './stickerGlyphs.tsx';
import { StickerTrayDialog } from './StickerTrayDialog.tsx';
import { strings } from './strings.ts';

type Overlay = 'library' | 'stickers' | 'backgrounds' | null;

const AUTOSAVE_DELAY_MS = 1500;
const FALLBACK_STAGE_W = 800;
const FALLBACK_STAGE_H = 500;

const LIBRARY_LABELS: WorkLibraryLabels = {
  title: strings.library,
  empty: strings.noScenes,
  open: strings.openScene,
  copy: strings.copyScene,
  remove: strings.deleteScene,
  gone: strings.sceneGone,
  bringBack: strings.bringBack,
  loadFailed: strings.loadFailed,
  actionFailed: strings.actionFailed,
  newItem: strings.newScene,
};

function makeBlobUrl(bytes: Uint8Array): string {
  return URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'image/png' }));
}

function stickerPixelSize(size: number, width: number): number {
  return width * BASE_STICKER_RATIO * size;
}

export function StickerScenesScreen({ initialSceneId }: { initialSceneId: string | null }) {
  const band = useBand();
  const canArrange = allowsArrange(band);
  const maxStickers = maxStickersFor(band);
  const compact = useCompactPhone();
  const audio = useAudio();
  const navigate = useNavigate();
  const works = useBoundedWorks();
  const pictures = useBoundedPictures();
  const [scopeLifetime] = useState(() => createScopeLifetime(kitScheduler));
  const scope = scopeLifetime.scope;
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stageNode, setStageNode] = useState<HTMLDivElement | null>(null);
  const setStageElement = useCallback((el: HTMLDivElement | null) => {
    stageRef.current = el;
    setStageNode(el);
  }, []);

  const [sceneId, setSceneId] = useState<string | null>(initialSceneId);
  const [scene, setScene] = useState<StickerSceneDraft>(() => createEmptyScene());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [opening, setOpening] = useState(initialSceneId !== null);
  const [sendingToStudio, setSendingToStudio] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [bgUrl, setBgUrl] = useState<string>('');
  const [stageSize, setStageSize] = useState<{ width: number; height: number }>({
    width: FALLBACK_STAGE_W,
    height: FALLBACK_STAGE_H,
  });
  const [carryHolds, setCarryHolds] = useState(0);

  const bgBytesRef = useRef<Uint8Array | null>(null);
  const bgUrlRef = useRef<string | null>(null);
  const dirtyBgAssetRef = useRef(false);
  const savedAssetsRef = useRef<Set<string>>(new Set());
  const dirtyMetaRef = useRef(false);
  const hasSavedRef = useRef(initialSceneId !== null);
  const sceneIdRef = useRef<string | null>(sceneId);
  const sceneRef = useRef<StickerSceneDraft>(scene);
  const stageSizeRef = useRef(stageSize);
  const savingRef = useRef<Promise<boolean> | null>(null);
  const cancelSaveTimerRef = useRef<() => void>(() => undefined);

  useLayoutEffect(() => {
    sceneIdRef.current = sceneId;
    sceneRef.current = scene;
    stageSizeRef.current = stageSize;
  });

  const say = useCallback((handle: SpokenHandle) => void audio.speak(handle), [audio]);

  const setPictureBg = useCallback((bytes: Uint8Array | null) => {
    if (bgUrlRef.current !== null) {
      URL.revokeObjectURL(bgUrlRef.current);
      bgUrlRef.current = null;
    }
    bgBytesRef.current = bytes;
    if (bytes !== null) {
      const next = makeBlobUrl(bytes);
      bgUrlRef.current = next;
      setBgUrl(next);
    } else {
      setBgUrl('');
    }
  }, []);

  useEffect(() => {
    scopeLifetime.open();
    return () => {
      cancelSaveTimerRef.current();
      scopeLifetime.close();
      if (bgUrlRef.current !== null) {
        URL.revokeObjectURL(bgUrlRef.current);
        bgUrlRef.current = null;
      }
    };
  }, [scopeLifetime]);

  // Measure the 16:10 stage so normalized sticker coordinates map accurately to CSS px for useCarry.
  useEffect(() => {
    if (stageNode === null) return undefined;
    const measure = () => {
      const rect = stageNode.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) setStageSize({ width: rect.width, height: rect.height });
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(stageNode);
    return () => observer.disconnect();
  }, [stageNode]);

  const saveNow = useCallback(async (): Promise<boolean> => {
    cancelSaveTimerRef.current();
    while (savingRef.current !== null) await savingRef.current;

    const current = sceneRef.current;
    if (!dirtyMetaRef.current && !dirtyBgAssetRef.current) return true;
    if (!hasSavedRef.current && !hasSceneContent(current)) {
      dirtyMetaRef.current = false;
      dirtyBgAssetRef.current = false;
      return true;
    }

    const run = (async (): Promise<boolean> => {
      const targetId = sceneIdRef.current ?? newPictureId();
      try {
        const putAssets: Record<string, Uint8Array> = {};
        const liveAsset = current.background.kind === 'picture' ? current.background.assetId : null;
        if (
          liveAsset !== null &&
          bgBytesRef.current !== null &&
          (dirtyBgAssetRef.current || !savedAssetsRef.current.has(liveAsset))
        ) {
          putAssets[liveAsset] = bgBytesRef.current;
        }
        const removeAssets = [...savedAssetsRef.current].filter((id) => id !== liveAsset);
        const thumbnail = await renderSceneThumbnail(current, bgBytesRef.current);
        const data = serializeSceneData(current);
        const saved = await works.save('sticker-scene', {
          id: targetId,
          data,
          thumbnail,
          putAssets,
          removeAssets,
        });
        if (!saved.ok) {
          setSaveFailed(true);
          say(strings.saveFailed);
          return false;
        }
        hasSavedRef.current = true;
        sceneIdRef.current = saved.value.id;
        setSceneId(saved.value.id);
        for (const id of Object.keys(putAssets)) savedAssetsRef.current.add(id);
        for (const id of removeAssets) savedAssetsRef.current.delete(id);
        dirtyBgAssetRef.current = false;
        dirtyMetaRef.current = false;
        setSaveFailed(false);
        return true;
      } catch {
        setSaveFailed(true);
        say(strings.saveFailed);
        return false;
      }
    })();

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

  const openScene = useCallback(
    async (id: string) => {
      setOpening(true);
      setLoadFailed(false);
      try {
        const dataRes = await works.readData('sticker-scene', id);
        if (!dataRes.ok) throw dataRes.error;
        const parsed = parseWorkData('sticker-scene', dataRes.value);
        if (!parsed.ok) throw new Error('Invalid scene data');
        let loadedBytes: Uint8Array | null = null;
        let nextBg = parsed.value.background;
        if (nextBg.kind === 'picture') {
          const assetRes = await works.readAsset('sticker-scene', id, nextBg.assetId);
          if (assetRes.ok) {
            loadedBytes = assetRes.value;
          } else {
            nextBg = { kind: 'preset', id: 'meadow' };
          }
        }
        setPictureBg(loadedBytes);
        savedAssetsRef.current =
          nextBg.kind === 'picture' && loadedBytes !== null ? new Set([nextBg.assetId]) : new Set();
        dirtyBgAssetRef.current = false;
        dirtyMetaRef.current = false;
        hasSavedRef.current = true;
        sceneIdRef.current = id;
        setSceneId(id);
        setScene({
          background: nextBg,
          stickers: parsed.value.stickers.filter((sticker) => isEmojiId(sticker.emoji)),
        });
        setSelectedId(null);
        setOverlay(null);
      } catch {
        setLoadFailed(true);
        say(strings.loadFailed);
      } finally {
        setOpening(false);
      }
    },
    [works, setPictureBg, say],
  );

  useEffect(() => {
    let cancelled = false;
    if (initialSceneId !== null) {
      void (async () => {
        await Promise.resolve();
        if (!cancelled) await openScene(initialSceneId);
      })();
      return () => {
        cancelled = true;
      };
    }
    const cancel = scope.setTimeout(() => {
      if (!cancelled) say(canArrange ? strings.instruction : strings.instructionYoung);
    }, 0);
    return () => {
      cancelled = true;
      cancel();
    };
  }, [initialSceneId, openScene, canArrange, say, scope]);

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
        pending: () => dirtyMetaRef.current || dirtyBgAssetRef.current,
        finish: saveNow,
      }),
    [saveNow],
  );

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
    kind: 'free',
    area: stageRef,
    keyStep: 20,
    position: (id) => {
      const sticker = sceneRef.current.stickers.find((item) => item.id === id);
      const { width, height } = stageSizeRef.current;
      if (sticker === undefined) return { x: 0, y: 0 };
      const dim = stickerPixelSize(sticker.size, width);
      return { x: sticker.x * width - dim / 2, y: sticker.y * height - dim / 2 };
    },
    onPlace: (id, point) => {
      const sticker = sceneRef.current.stickers.find((item) => item.id === id);
      const { width, height } = stageSizeRef.current;
      if (sticker === undefined || width <= 0 || height <= 0) return;
      const dim = stickerPixelSize(sticker.size, width);
      const nx = (point.x + dim / 2) / width;
      const ny = (point.y + dim / 2) / height;
      setSelectedId(id);
      setScene((current) => ({ ...current, stickers: moveSticker(current.stickers, id, nx, ny) }));
      dirtyMetaRef.current = true;
      audio.play('snap');
      scheduleSave();
    },
  });

  const handleAddSticker = (emoji: EmojiId): void => {
    const added = addSticker(scene.stickers, maxStickers, newPictureId(), emoji);
    if (added === null) {
      say(strings.stickerLimitReached);
      return;
    }
    setScene((current) => ({ ...current, stickers: added.stickers }));
    setSelectedId(added.id);
    setOverlay(null);
    dirtyMetaRef.current = true;
    audio.play('pop');
    say(emojiNames[emoji]);
    scheduleSave();
  };

  const handlePickPreset = (preset: SceneBackgroundPreset): void => {
    setPictureBg(null);
    dirtyBgAssetRef.current = false;
    setScene((current) => ({ ...current, background: { kind: 'preset', id: preset } }));
    dirtyMetaRef.current = true;
    setOverlay(null);
    audio.play('snap');
    say(strings[`bg-${preset}`]);
    scheduleSave();
  };

  const handlePickPictureBg = async (pictureId: string): Promise<void> => {
    const read = await pictures.read(pictureId, 'picture');
    if (!read.ok) {
      say(strings.actionFailed);
      return;
    }
    const assetId = newPictureId();
    setPictureBg(read.value);
    dirtyBgAssetRef.current = true;
    setScene((current) => ({ ...current, background: { kind: 'picture', assetId } }));
    dirtyMetaRef.current = true;
    setOverlay(null);
    audio.play('snap');
    say(strings['bg-picture']);
    scheduleSave();
  };

  const handleCopySelected = (): void => {
    if (selectedId === null) return;
    const copied = duplicateSticker(scene.stickers, selectedId, maxStickers, newPictureId());
    if (copied === null) {
      say(strings.stickerLimitReached);
      return;
    }
    setScene((current) => ({ ...current, stickers: copied.stickers }));
    setSelectedId(copied.id);
    dirtyMetaRef.current = true;
    audio.play('snap');
    say(strings.copySticker);
    scheduleSave();
  };

  const handleTurnSelected = (): void => {
    if (selectedId === null) return;
    setScene((current) => ({ ...current, stickers: rotateSticker(current.stickers, selectedId) }));
    dirtyMetaRef.current = true;
    audio.play('snap');
    say(strings.turnSticker);
    scheduleSave();
  };

  const handleResizeSelected = (delta: number): void => {
    if (selectedId === null) return;
    setScene((current) => ({ ...current, stickers: resizeSticker(current.stickers, selectedId, delta) }));
    dirtyMetaRef.current = true;
    audio.play('snap');
    say(delta > 0 ? strings.biggerSticker : strings.smallerSticker);
    scheduleSave();
  };

  const handleBringToFront = (): void => {
    if (selectedId === null) return;
    setScene((current) => ({ ...current, stickers: bringStickerToFront(current.stickers, selectedId) }));
    dirtyMetaRef.current = true;
    audio.play('snap');
    say(strings.bringToFront);
    scheduleSave();
  };

  const handleRemoveSelected = (): void => {
    if (selectedId === null) return;
    setScene((current) => ({ ...current, stickers: removeSticker(current.stickers, selectedId) }));
    setSelectedId(null);
    dirtyMetaRef.current = true;
    audio.play('whoosh');
    say(strings.removeSticker);
    scheduleSave();
  };

  const handleNewScene = async (): Promise<void> => {
    if (!(await saveNow())) return;
    setPictureBg(null);
    savedAssetsRef.current.clear();
    dirtyBgAssetRef.current = false;
    dirtyMetaRef.current = false;
    hasSavedRef.current = false;
    sceneIdRef.current = null;
    setSceneId(null);
    setScene(createEmptyScene());
    setSelectedId(null);
    setOverlay(null);
    say(canArrange ? strings.instruction : strings.instructionYoung);
  };

  const handlePaintIt = async (): Promise<void> => {
    if (sendingToStudio) return;
    setSendingToStudio(true);
    try {
      await saveNow();
      const pixels = await renderScenePixels(sceneRef.current, bgBytesRef.current);
      const target = openPaintStudioWith({ kind: 'pixels', ...pixels });
      await navigate({ to: target });
    } catch {
      say(strings.paintItFailed);
    } finally {
      setSendingToStudio(false);
    }
  };

  const handleGoPaint = async (): Promise<void> => {
    if (await saveNow()) void navigate({ to: PAINT_STUDIO_PATH });
  };

  const backgroundUrl = scene.background.kind === 'preset' ? PRESET_BACKGROUND_URLS[scene.background.id] : bgUrl;

  if (opening) {
    return (
      <div className='wk-paint-screen wk-sticker-screen'>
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

  return (
    <div className='wk-paint-screen wk-sticker-screen' data-ready='true' data-compact={compact ? 'true' : undefined}>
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
              icon={<StickerGlyph name='scene' />}
              aria-expanded={overlay === 'library'}
              onClick={() => setOverlay(overlay === 'library' ? null : 'library')}
            />
            {!compact && (
              <IconButton
                label={t(strings.newScene)}
                icon={<Glyph name='paper' />}
                onClick={() => void handleNewScene()}
              />
            )}
            <IconButton
              label={t(strings.stickers)}
              icon={<StickerGlyph name='stickers' />}
              aria-expanded={overlay === 'stickers'}
              onClick={() => setOverlay(overlay === 'stickers' ? null : 'stickers')}
            />
            <IconButton
              label={t(strings.backgrounds)}
              icon={<StickerGlyph name='background' />}
              aria-expanded={overlay === 'backgrounds'}
              onClick={() => setOverlay(overlay === 'backgrounds' ? null : 'backgrounds')}
            />
          </>
        }
        instruction={
          compact ? (
            <>
              <IconButton
                variant='primary'
                className='wk-sticker-primary-icon'
                label={t(strings.paintIt)}
                icon={<EmojiPicture id='paintbrush' />}
                disabled={sendingToStudio}
                onClick={() => void handlePaintIt()}
              />
              <IconButton
                label={t(controls.replay)}
                icon={<InterfaceIcon name='replay' />}
                onClick={() => say(canArrange ? strings.instruction : strings.instructionYoung)}
              />
            </>
          ) : (
            <>
              <StudioButton
                className='wk-sticker-paint-btn'
                data-variant='primary'
                label={t(strings.paintIt)}
                picture={<EmojiPicture id='paintbrush' />}
                disabled={sendingToStudio}
                onClick={() => void handlePaintIt()}
              />
              <IconButton
                label={t(controls.replay)}
                icon={<InterfaceIcon name='replay' />}
                onClick={() => say(canArrange ? strings.instruction : strings.instructionYoung)}
              />
            </>
          )
        }
        end={<MuteControl />}
      >
        <ScreenHeading className='wk-paint-sr-only'>{t(strings.title)}</ScreenHeading>
        <div className='wk-sticker-layout'>
          <div className='wk-sticker-actions' role='toolbar' aria-label={t(strings.stickers)}>
            {canArrange && (
              <>
                <IconButton
                  label={t(strings.copySticker)}
                  icon={<StickerGlyph name='copy' />}
                  disabled={selectedId === null || scene.stickers.length >= maxStickers}
                  onClick={handleCopySelected}
                />
                <IconButton
                  label={t(strings.turnSticker)}
                  icon={<StickerGlyph name='turn' />}
                  disabled={selectedId === null}
                  onClick={handleTurnSelected}
                />
                <IconButton
                  label={t(strings.biggerSticker)}
                  icon={<StickerGlyph name='bigger' />}
                  disabled={selectedId === null}
                  onClick={() => handleResizeSelected(SIZE_STEP)}
                />
                <IconButton
                  label={t(strings.smallerSticker)}
                  icon={<StickerGlyph name='smaller' />}
                  disabled={selectedId === null}
                  onClick={() => handleResizeSelected(-SIZE_STEP)}
                />
                <IconButton
                  label={t(strings.bringToFront)}
                  icon={<StickerGlyph name='front' />}
                  disabled={selectedId === null}
                  onClick={handleBringToFront}
                />
              </>
            )}
            <IconButton
              label={t(strings.removeSticker)}
              icon={<EmojiPicture id='trash-can' />}
              disabled={selectedId === null}
              onClick={handleRemoveSelected}
            />
          </div>

          <div className='wk-sticker-stage-wrap'>
            <div
              ref={setStageElement}
              className='wk-sticker-stage'
              data-scene-bg={scene.background.kind === 'preset' ? scene.background.id : 'picture'}
              onPointerDown={(event) => {
                if (event.target === event.currentTarget) setSelectedId(null);
              }}
            >
              {backgroundUrl !== '' && (
                <img className='wk-sticker-bg-img' src={backgroundUrl} alt='' aria-hidden='true' draggable={false} />
              )}
              {!canArrange && scene.stickers.length === 0 && overlay === null && (
                <button
                  type='button'
                  className='wk-button wk-sticker-start-btn'
                  data-variant='primary'
                  aria-label={t(strings.stickers)}
                  onClick={() => setOverlay('stickers')}
                >
                  <span className='wk-sticker-start-badge' aria-hidden='true'>
                    <StickerGlyph name='stickers' />
                    <span className='wk-sticker-start-plus'>
                      <svg className='wk-paint-glyph' viewBox='0 0 24 24' aria-hidden='true' focusable='false'>
                        <path d='M12 5v14M5 12h14' stroke='currentColor' strokeWidth='3.2' strokeLinecap='round' />
                      </svg>
                    </span>
                  </span>
                </button>
              )}
              {scene.stickers.map((sticker, index) => {
                if (!isEmojiId(sticker.emoji)) return null;
                const dim = stickerPixelSize(sticker.size, stageSize.width);
                const left = sticker.x * stageSize.width - dim / 2;
                const top = sticker.y * stageSize.height - dim / 2;
                const selected = sticker.id === selectedId;
                const itemProps = carry.item(sticker.id);
                return (
                  <button
                    key={sticker.id}
                    type='button'
                    className='wk-sticker-item'
                    data-sticker-id={sticker.id}
                    data-selected={selected ? 'true' : undefined}
                    aria-label={t(emojiNames[sticker.emoji])}
                    {...itemProps}
                    aria-pressed={selected || itemProps['aria-pressed']}
                    style={{
                      ...itemProps.style,
                      left: `${left}px`,
                      top: `${top}px`,
                      width: `${dim}px`,
                      height: `${dim}px`,
                      zIndex: selected ? scene.stickers.length + 2 : index + 1,
                    }}
                    onFocus={() => setSelectedId(sticker.id)}
                    onPointerDown={(event) => {
                      setSelectedId(sticker.id);
                      itemProps.onPointerDown(event);
                    }}
                  >
                    <img
                      src={emojiUrl(sticker.emoji)}
                      alt=''
                      draggable={false}
                      style={{ transform: `rotate(${sticker.rotation}deg)` }}
                    />
                  </button>
                );
              })}
            </div>

            {saveFailed && <output className='wk-paint-problem wk-sticker-notice'>{t(strings.saveFailed)}</output>}
            {loadFailed && <output className='wk-paint-problem wk-sticker-notice'>{t(strings.loadFailed)}</output>}

            {overlay === 'library' && (
              <WorkLibraryDialog
                kind='sticker-scene'
                works={works}
                currentId={sceneId}
                labels={LIBRARY_LABELS}
                onOpen={(id) => void openScene(id)}
                onNew={compact ? () => void handleNewScene() : undefined}
                onClose={() => setOverlay(null)}
                say={say}
              />
            )}
            {overlay === 'stickers' && (
              <StickerTrayDialog band={band} onPick={handleAddSticker} onClose={() => setOverlay(null)} say={say} />
            )}
            {overlay === 'backgrounds' && (
              <BackgroundPickerDialog
                pictures={pictures}
                current={scene.background}
                onPickPreset={handlePickPreset}
                onPickPicture={(pictureId) => void handlePickPictureBg(pictureId)}
                onGoPaint={() => void handleGoPaint()}
                onClose={() => setOverlay(null)}
                say={say}
              />
            )}
          </div>
        </div>
      </Screen>
    </div>
  );
}
