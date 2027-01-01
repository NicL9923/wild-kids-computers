import { useNavigate } from '@tanstack/react-router';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useCarry } from '../../../activityShell/carry/useCarry.ts';
import { kitScheduler } from '../../../activityShell/kitTime.ts';
import { MuteControl } from '../../../activityShell/ShellControls.tsx';
import { TryAgainScreen } from '../../../activityShell/TryAgainScreen.tsx';
import { createScopeLifetime } from '../../../activityShell/useScope.ts';
import { useBand } from '../../../app/session/sessionHooks.ts';
import { useAudio } from '../../../audio/AudioProvider.tsx';
import { IconButton } from '../../../components/ui/IconButton.tsx';
import { InterfaceIcon } from '../../../components/ui/InterfaceIcon.tsx';
import { Screen } from '../../../components/ui/Screen.tsx';
import { ScreenHeading } from '../../../components/ui/ScreenHeading.tsx';
import { newPictureId } from '../../../core/storage/ids.ts';
import type { SceneBackgroundPreset } from '../../../core/storage/works.ts';
import { t, type SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { strings as controls } from '../../../core/strings/shared/controls.ts';
import { strings as emojiNames, type EmojiId } from '../../../core/strings/shared/emoji.ts';
import { emojiUrl } from '../../../registry/emoji.ts';
import { useBoundedPictures, useBoundedWorks } from '../boundedPictures.ts';
import { WorkLibraryDialog, type WorkLibraryLabels } from '../gallery/WorkLibraryDialog.tsx';
import { BookGlyph } from '../book/bookGlyphs.tsx';
import { openBookWithPage } from '../book/scenes/pendingBookPage.ts';
import { strings as bookSceneStrings } from '../book/scenes/strings.ts';
import { PAINT_STUDIO_PATH } from '../paths.ts';
import { openPaintStudioWith } from '../startingPicture.ts';
import { strings as paintStrings } from '../strings.ts';
import { EmojiPicture, Glyph, StudioButton } from '../studio/controls.tsx';
import { useCompactPhone } from '../studio/useCompactPhone.ts';
import { useAssetUrls, useWorkDraft } from '../works/useWorkDraft.ts';
import type { WorkDraftAdapter } from '../works/workDraftController.ts';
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

const FALLBACK_STAGE_W = 800;
const FALLBACK_STAGE_H = 500;
const LOAD_FAILED_MESSAGE = [strings.loadFailed] as const;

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

  const say = useCallback((handle: SpokenHandle) => void audio.speak(handle), [audio]);

  const adapter = useMemo<WorkDraftAdapter<'sticker-scene', StickerSceneDraft>>(
    () => ({
      kind: 'sticker-scene',
      createEmpty: createEmptyScene,
      hasContent: hasSceneContent,
      liveAssets: (data) => (data.background.kind === 'picture' ? [data.background.assetId] : []),
      fromLoaded: (parsed, assets) => {
        if (parsed.background.kind === 'picture' && !assets.has(parsed.background.assetId)) {
          throw new Error(`Missing background picture ${parsed.background.assetId}`);
        }
        // Keep all stickers (including size, rotation, count over limit, and unknown emojis) intact.
        return {
          data: {
            background: parsed.background,
            stickers: [...parsed.stickers],
          },
          assets,
        };
      },
      prepareSave: async ({ data, assets, putAssetIds }) => {
        const putAssets: Record<string, Uint8Array> = {};
        for (const assetId of putAssetIds) {
          const bytes = assets.get(assetId);
          if (bytes === undefined) throw new Error(`Missing background picture ${assetId}`);
          putAssets[assetId] = bytes;
        }
        const bgBytes = data.background.kind === 'picture' ? (assets.get(data.background.assetId) ?? null) : null;
        const thumbnail = await renderSceneThumbnail(data, bgBytes);
        return {
          data: serializeSceneData(data),
          thumbnail,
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
    initialId: initialSceneId,
    onSaveFailed: useCallback(() => say(strings.saveFailed), [say]),
  });

  const assetUrls = useAssetUrls(draft.status === 'ready' ? draft.assets : null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [sendingToStudio, setSendingToStudio] = useState(false);
  const [stageSize, setStageSize] = useState<{ width: number; height: number }>({
    width: FALLBACK_STAGE_W,
    height: FALLBACK_STAGE_H,
  });
  const [carryHolds, setCarryHolds] = useState(0);
  const itemElementsRef = useRef(new Map<string, HTMLButtonElement>());

  const sceneRef = useRef<StickerSceneDraft | null>(draft.status === 'ready' ? draft.data : null);
  const readyTokenRef = useRef<number | null>(null);
  const stageSizeRef = useRef(stageSize);
  const lastResetTokenRef = useRef<number | null>(draft.status === 'ready' ? draft.token : null);
  const bgPickSeqRef = useRef(0);
  const mountedRef = useRef(true);

  const changeOverlay = useCallback((next: Overlay) => {
    if (next !== 'backgrounds') bgPickSeqRef.current += 1;
    setOverlay(next);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      bgPickSeqRef.current += 1;
    };
  }, []);

  useLayoutEffect(() => {
    sceneRef.current = draft.status === 'ready' ? draft.data : null;
    readyTokenRef.current = draft.status === 'ready' ? draft.token : null;
    stageSizeRef.current = stageSize;
  });

  useEffect(() => {
    scopeLifetime.open();
    return () => {
      scopeLifetime.close();
    };
  }, [scopeLifetime]);

  // Reset selection whenever a different scene draft becomes ready.
  useEffect(() => {
    if (draft.status !== 'ready' || lastResetTokenRef.current === draft.token) return;
    lastResetTokenRef.current = draft.token;
    setSelectedId(null);
  }, [draft.status, draft.token]);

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

  useEffect(() => {
    if (initialSceneId !== null) return undefined;
    const cancel = scope.setTimeout(() => {
      say(canArrange ? strings.instruction : strings.instructionYoung);
    }, 0);
    return cancel;
  }, [initialSceneId, canArrange, say, scope]);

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
    rejectOutside: true,
    position: (id) => {
      const sticker = sceneRef.current?.stickers.find((item) => item.id === id);
      const { width, height } = stageSizeRef.current;
      if (sticker === undefined) return { x: 0, y: 0 };
      const dim = stickerPixelSize(sticker.size, width);
      const rect = itemElementsRef.current.get(id)?.getBoundingClientRect();
      const boxW = rect !== undefined && rect.width > 0 ? rect.width : dim;
      const boxH = rect !== undefined && rect.height > 0 ? rect.height : dim;
      return { x: sticker.x * width - boxW / 2, y: sticker.y * height - boxH / 2 };
    },
    onPlace: (id, point) => {
      const sticker = sceneRef.current?.stickers.find((item) => item.id === id);
      const { width, height } = stageSizeRef.current;
      if (sticker === undefined || width <= 0 || height <= 0) return;
      const dim = stickerPixelSize(sticker.size, width);
      const rect = itemElementsRef.current.get(id)?.getBoundingClientRect();
      const boxW = rect !== undefined && rect.width > 0 ? rect.width : dim;
      const boxH = rect !== undefined && rect.height > 0 ? rect.height : dim;
      const nx = (point.x + boxW / 2) / width;
      const ny = (point.y + boxH / 2) / height;
      if (controller.edit((current) => ({ ...current, stickers: moveSticker(current.stickers, id, nx, ny) }))) {
        setSelectedId(id);
        audio.play('snap');
      }
    },
  });

  const handleBack = (): void => {
    void controller.leaveDraft(() => navigate({ to: PAINT_STUDIO_PATH }));
  };

  const handleNewScene = async (): Promise<void> => {
    const started = await controller.newWork();
    if (!started) return;
    changeOverlay(null);
    say(canArrange ? strings.instruction : strings.instructionYoung);
  };

  const handleOpenScene = async (id: string): Promise<void> => {
    changeOverlay(null);
    await controller.openWork(id);
  };

  if (draft.status === 'loading') {
    return (
      <div className='wk-paint-screen wk-sticker-screen'>
        <Screen
          exit={<IconButton label={t(controls.goBack)} icon={<InterfaceIcon name='exit' />} onClick={handleBack} />}
        >
          <output className='wk-paint-empty'>{t(paintStrings.loading)}</output>
        </Screen>
      </div>
    );
  }

  if (draft.status === 'failed') {
    return (
      <TryAgainScreen
        message={LOAD_FAILED_MESSAGE}
        onTryAgain={() => void controller.retryLoad()}
        exit={
          <>
            <IconButton label={t(controls.goBack)} icon={<InterfaceIcon name='exit' />} onClick={handleBack} />
            <IconButton
              label={t(strings.newScene)}
              icon={<Glyph name='paper' />}
              onClick={() => void handleNewScene()}
            />
          </>
        }
      />
    );
  }

  const sceneId = draft.id;
  const scene = draft.data;
  const saveFailed = draft.saveFailed;
  const deleting = draft.deleting;
  const bgUrl = scene.background.kind === 'picture' ? (assetUrls.get(scene.background.assetId) ?? '') : '';
  const backgroundUrl = scene.background.kind === 'preset' ? PRESET_BACKGROUND_URLS[scene.background.id] : bgUrl;

  const handleAddSticker = (emoji: EmojiId): void => {
    const added = addSticker(scene.stickers, maxStickers, newPictureId(), emoji);
    if (added === null) {
      say(strings.stickerLimitReached);
      return;
    }
    if (controller.edit((current) => ({ ...current, stickers: added.stickers }))) {
      setSelectedId(added.id);
      setOverlay(null);
      audio.play('pop');
      say(emojiNames[emoji]);
    }
  };

  const handlePickPreset = (preset: SceneBackgroundPreset): void => {
    if (controller.edit((current) => ({ ...current, background: { kind: 'preset', id: preset } }))) {
      setOverlay(null);
      audio.play('snap');
      say(strings[`bg-${preset}`]);
    }
  };

  const handlePickPictureBg = async (pictureId: string): Promise<void> => {
    if (deleting) return;
    const expectedToken = draft.token;
    const myPick = ++bgPickSeqRef.current;
    const read = await pictures.read(pictureId, 'picture');
    if (bgPickSeqRef.current !== myPick || readyTokenRef.current !== expectedToken) return;
    if (!read.ok) {
      say(strings.actionFailed);
      return;
    }
    const assetId = newPictureId();
    const applied = controller.edit((current) => ({ ...current, background: { kind: 'picture', assetId } }), {
      putAssets: { [assetId]: read.value },
      expectedToken,
    });
    if (!applied) return;
    bgPickSeqRef.current += 1;
    setOverlay(null);
    audio.play('snap');
    say(strings['bg-picture']);
  };

  const handleCopySelected = (): void => {
    if (selectedId === null) return;
    const copied = duplicateSticker(scene.stickers, selectedId, maxStickers, newPictureId());
    if (copied === null) {
      say(strings.stickerLimitReached);
      return;
    }
    if (controller.edit((current) => ({ ...current, stickers: copied.stickers }))) {
      setSelectedId(copied.id);
      audio.play('snap');
      say(strings.copySticker);
    }
  };

  const handleTurnSelected = (): void => {
    if (selectedId === null) return;
    const targetId = selectedId;
    if (controller.edit((current) => ({ ...current, stickers: rotateSticker(current.stickers, targetId) }))) {
      audio.play('snap');
      say(strings.turnSticker);
    }
  };

  const handleResizeSelected = (delta: number): void => {
    if (selectedId === null) return;
    const targetId = selectedId;
    if (controller.edit((current) => ({ ...current, stickers: resizeSticker(current.stickers, targetId, delta) }))) {
      audio.play('snap');
      say(delta > 0 ? strings.biggerSticker : strings.smallerSticker);
    }
  };

  const handleBringToFront = (): void => {
    if (selectedId === null) return;
    const targetId = selectedId;
    if (controller.edit((current) => ({ ...current, stickers: bringStickerToFront(current.stickers, targetId) }))) {
      audio.play('snap');
      say(strings.bringToFront);
    }
  };

  const handleRemoveSelected = (): void => {
    if (selectedId === null) return;
    const targetId = selectedId;
    if (controller.edit((current) => ({ ...current, stickers: removeSticker(current.stickers, targetId) }))) {
      setSelectedId(null);
      audio.play('whoosh');
      say(strings.removeSticker);
    }
  };

  const handlePaintIt = async (): Promise<void> => {
    if (sendingToStudio) return;
    const expectedToken = draft.token;
    setSendingToStudio(true);
    try {
      await controller.leaveDraft(async () => {
        const latest = controller.snapshot;
        if (!mountedRef.current || latest.status !== 'ready' || latest.token !== expectedToken) return;
        const bgBytes =
          latest.data.background.kind === 'picture'
            ? (latest.assets.get(latest.data.background.assetId) ?? null)
            : null;
        const pixels = await renderScenePixels(latest.data, bgBytes);
        if (!mountedRef.current) return;
        const afterRender = controller.snapshot;
        if (afterRender.status !== 'ready' || afterRender.token !== expectedToken || controller.hasPendingChanges()) {
          return;
        }
        const target = openPaintStudioWith({ kind: 'pixels', ...pixels });
        await navigate({ to: target });
      });
    } catch {
      if (mountedRef.current) say(strings.paintItFailed);
    } finally {
      if (mountedRef.current) setSendingToStudio(false);
    }
  };

  const handlePutInBook = async (): Promise<void> => {
    if (sendingToStudio) return;
    const expectedToken = draft.token;
    setSendingToStudio(true);
    try {
      await controller.leaveDraft(async () => {
        const latest = controller.snapshot;
        if (!mountedRef.current || latest.status !== 'ready' || latest.token !== expectedToken) return;
        const bgBytes =
          latest.data.background.kind === 'picture'
            ? (latest.assets.get(latest.data.background.assetId) ?? null)
            : null;
        const pixels = await renderScenePixels(latest.data, bgBytes);
        if (!mountedRef.current) return;
        const afterRender = controller.snapshot;
        if (afterRender.status !== 'ready' || afterRender.token !== expectedToken || controller.hasPendingChanges()) {
          return;
        }
        const target = openBookWithPage({ kind: 'pixels', ...pixels });
        await navigate({ to: target });
      });
    } catch {
      if (mountedRef.current) say(bookSceneStrings.bookAddFailed);
    } finally {
      if (mountedRef.current) setSendingToStudio(false);
    }
  };

  const handleGoPaint = async (): Promise<void> => {
    await controller.leaveDraft(() => navigate({ to: PAINT_STUDIO_PATH }));
  };

  return (
    <div className='wk-paint-screen wk-sticker-screen' data-ready='true' data-compact={compact ? 'true' : undefined}>
      <Screen
        exit={
          <>
            <IconButton label={t(controls.goBack)} icon={<InterfaceIcon name='exit' />} onClick={handleBack} />
            <IconButton
              label={t(strings.library)}
              icon={<StickerGlyph name='scene' />}
              aria-expanded={overlay === 'library'}
              onClick={() => changeOverlay(overlay === 'library' ? null : 'library')}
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
              disabled={deleting}
              aria-expanded={overlay === 'stickers'}
              onClick={() => changeOverlay(overlay === 'stickers' ? null : 'stickers')}
            />
            <IconButton
              label={t(strings.backgrounds)}
              icon={<StickerGlyph name='background' />}
              disabled={deleting}
              aria-expanded={overlay === 'backgrounds'}
              onClick={() => changeOverlay(overlay === 'backgrounds' ? null : 'backgrounds')}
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
              <StudioButton
                className='wk-sticker-paint-btn'
                label={t(bookSceneStrings.putInBook)}
                picture={<BookGlyph name='book' />}
                disabled={sendingToStudio}
                onClick={() => void handlePutInBook()}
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
                  disabled={deleting || selectedId === null || scene.stickers.length >= maxStickers}
                  onClick={handleCopySelected}
                />
                <IconButton
                  label={t(strings.turnSticker)}
                  icon={<StickerGlyph name='turn' />}
                  disabled={deleting || selectedId === null}
                  onClick={handleTurnSelected}
                />
                <IconButton
                  label={t(strings.biggerSticker)}
                  icon={<StickerGlyph name='bigger' />}
                  disabled={deleting || selectedId === null}
                  onClick={() => handleResizeSelected(SIZE_STEP)}
                />
                <IconButton
                  label={t(strings.smallerSticker)}
                  icon={<StickerGlyph name='smaller' />}
                  disabled={deleting || selectedId === null}
                  onClick={() => handleResizeSelected(-SIZE_STEP)}
                />
                <IconButton
                  label={t(strings.bringToFront)}
                  icon={<StickerGlyph name='front' />}
                  disabled={deleting || selectedId === null}
                  onClick={handleBringToFront}
                />
              </>
            )}
            <IconButton
              label={t(strings.removeSticker)}
              icon={<EmojiPicture id='trash-can' />}
              disabled={deleting || selectedId === null}
              onClick={handleRemoveSelected}
            />
            {compact && (
              <IconButton
                label={t(bookSceneStrings.putInBook)}
                icon={<BookGlyph name='book' />}
                disabled={deleting || sendingToStudio}
                onClick={() => void handlePutInBook()}
              />
            )}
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
                  disabled={deleting}
                  onClick={() => changeOverlay('stickers')}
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
                const centerX = sticker.x * stageSize.width;
                const centerY = sticker.y * stageSize.height;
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
                    ref={(el) => {
                      if (el === null) itemElementsRef.current.delete(sticker.id);
                      else itemElementsRef.current.set(sticker.id, el);
                      itemProps.ref(el);
                    }}
                    disabled={deleting}
                    aria-pressed={selected || itemProps['aria-pressed']}
                    style={{
                      ...itemProps.style,
                      left: `${centerX}px`,
                      top: `${centerY}px`,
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
                      style={{
                        width: `${dim}px`,
                        height: `${dim}px`,
                        transform: `translate(-50%, -50%) rotate(${sticker.rotation}deg)`,
                      }}
                    />
                  </button>
                );
              })}
            </div>

            {deleting && (
              <output className='wk-paint-problem wk-sticker-notice'>{t(paintStrings.movingToTrash)}</output>
            )}
            {!deleting && saveFailed && (
              <output className='wk-paint-problem wk-sticker-notice'>{t(strings.saveFailed)}</output>
            )}

            {overlay === 'library' && (
              <WorkLibraryDialog
                kind='sticker-scene'
                works={works}
                currentId={sceneId}
                labels={LIBRARY_LABELS}
                onOpen={(id) => void handleOpenScene(id)}
                onCopy={(id, destId) => controller.copyWork(id, destId)}
                onTrash={(id, deletionId) => controller.trashWork(id, deletionId)}
                onRestore={(id) => controller.restoreWork(id)}
                onNew={compact ? () => void handleNewScene() : undefined}
                onClose={() => changeOverlay(null)}
                say={say}
              />
            )}
            {overlay === 'stickers' && (
              <StickerTrayDialog band={band} onPick={handleAddSticker} onClose={() => changeOverlay(null)} say={say} />
            )}
            {overlay === 'backgrounds' && (
              <BackgroundPickerDialog
                pictures={pictures}
                current={scene.background}
                onPickPreset={handlePickPreset}
                onPickPicture={(pictureId) => void handlePickPictureBg(pictureId)}
                onGoPaint={() => void handleGoPaint()}
                onClose={() => changeOverlay(null)}
                say={say}
              />
            )}
          </div>
        </div>
      </Screen>
    </div>
  );
}
