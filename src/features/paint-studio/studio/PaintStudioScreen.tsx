import { useNavigate } from '@tanstack/react-router';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { TryAgainScreen } from '../../../activityShell/TryAgainScreen.tsx';
import { useSpokenLabel } from '../../../activityShell/useSpokenLabel.ts';
import { kitScheduler } from '../../../activityShell/kitTime.ts';
import { createScopeLifetime } from '../../../activityShell/useScope.ts';
import { strings as startStrings } from '../../../app/start/strings.ts';
import { HOME_PATH } from '../../../app/paths.ts';
import { useBand } from '../../../app/session/sessionHooks.ts';
import { useAudio } from '../../../audio/AudioProvider.tsx';
import { MuteControl } from '../../../activityShell/ShellControls.tsx';
import { IconButton } from '../../../components/ui/IconButton.tsx';
import { InterfaceIcon } from '../../../components/ui/InterfaceIcon.tsx';
import { Screen } from '../../../components/ui/Screen.tsx';
import type { Color } from '../../../core/paint/color.ts';
import { DOCUMENT_HEIGHT, DOCUMENT_WIDTH, PAPER } from '../../../core/paint/document.ts';
import { createSurface, type Surface } from '../../../core/paint/surface.ts';
import type { ShapeSettings } from '../../../core/paint/types.ts';
import { t, type SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { strings as emojiNames } from '../../../core/strings/shared/emoji.ts';
import { brushTips } from '../../../registry/paint.ts';
import type { ColoringPage } from '../coloringPage.ts';
import { PAINT_GALLERY_PATH, PAINT_STUDIO_PATH } from '../paths.ts';
import { strings } from '../strings.ts';
import { EmojiPicture, Glyph, StudioButton } from './controls.tsx';
import { Palette, sameColor } from './Palette.tsx';
import { EffectPanel, PagePanel, ShapePanel, StampPanel, TipPanel } from './panels.tsx';
import { StudioCanvas, type StudioCanvasHandle } from './StudioCanvas.tsx';
import { StudioDocument } from './studioDocument.ts';
import {
  SHAPE_NAMES,
  TOOL_NAMES,
  defaultSizeIndex,
  effectName,
  effectsFor,
  isYoungest,
  paletteFor,
  sizesFor,
  tipName,
  toolsFor,
  type FillStyleId,
  type StudioToolId,
} from './studioOptions.ts';
import { StudioOptions, type Panel } from './StudioOptions.tsx';
import { decodePageMask, useKeptPicture } from './useKeptPicture.ts';
import { useLocks } from './useLocks.ts';
import { useRoomAboveKeyboard } from './useRoomAboveKeyboard.ts';
import { useTextTool } from './useTextTool.ts';
import { useToolDriver, type StampChoice } from './useToolDriver.ts';
import { useSmallScreen } from './useSmallScreen.ts';
import { useWholePicture } from './useWholePicture.ts';
import { ZoomControls } from './ZoomControls.tsx';
import { ScreenHeading } from '../../../components/ui/ScreenHeading.tsx';
import { strings as controls } from '../../../core/strings/shared/controls.ts';

const NOT_OPENED = [startStrings.unavailable] as const;
/** How many used colors the mixer offers again. */
const RECENT_COLORS = 4;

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

export function PaintStudioScreen({ pictureId }: { pictureId: string | null }) {
  const band = useBand();
  const audio = useAudio();
  const youngest = isYoungest(band);

  const [scopeLifetime] = useState(() => createScopeLifetime(kitScheduler));
  const scope = scopeLifetime.scope;
  const canvasRef = useRef<StudioCanvasHandle | null>(null);

  const [tool, setTool] = useState<StudioToolId>('brush');
  const [color, setColor] = useState<Color>(() => paletteFor(band)[0]?.color ?? PAPER);
  const [mirror, setMirror] = useState(false);
  const [zoomScale, setZoomScale] = useState(1);
  const [wantsToMove, setWantsToMove] = useState(false);
  const smallScreen = useSmallScreen();
  const zoomable = band === 'band-9-12' || smallScreen;
  // Moving around means nothing with all of the paper showing.
  const moving = wantsToMove && zoomable && zoomScale > 1;
  /** The next press on the picture takes its color. */
  const [picking, setPicking] = useState(false);
  /** Colors painted with that have no swatch, to take again. They last as long as the screen. */
  const [recentColors, setRecentColors] = useState<readonly Color[]>([]);
  const [sizeIndex, setSizeIndex] = useState(() => defaultSizeIndex(band));
  const [tipId, setTipId] = useState('round');
  const [shape, setShape] = useState<ShapeSettings>({ kind: 'heart', style: 'filled' });
  const [fillStyleId, setFillStyleId] = useState<FillStyleId>('solid');
  const [stamp, setStamp] = useState<StampChoice>({
    id: 'butterfly',
    size: defaultSizeIndex(band),
    flipX: false,
    rotation: 0,
  });
  const [effectId, setEffectId] = useState<string>(() => effectsFor(band)[0]?.id ?? 'confetti');
  const [panel, setPanel] = useState<Panel | null>(null);
  const [penIsDown, setPenIsDown] = useState(false);
  const [penIsSticky, setPenIsSticky] = useState(false);
  /** Lets the studio forget typed letters before the text tool exists; see `useKeptPicture`. */
  const closeTextRef = useRef<() => void>(() => undefined);

  const tools = toolsFor(band);
  const sizes = sizesFor(band);
  const effects = effectsFor(band);

  const say = useCallback((handle: SpokenHandle) => void audio.speak(handle), [audio]);
  const rememberColor = useCallback(
    (used: Color) => {
      if (paletteFor(band).some((entry) => sameColor(entry.color, used))) return;
      setRecentColors((colors) => [used, ...colors.filter((other) => !sameColor(other, used))].slice(0, RECENT_COLORS));
    },
    [band],
  );
  const handleStickyChange = useCallback(
    (sticky: boolean) => {
      setPenIsSticky(sticky);
      if (sticky) say(strings.penDown);
    },
    [say],
  );
  const effect = effects.find((item) => item.id === effectId);
  const tip = brushTips.find((item) => item.id === tipId) ?? brushTips[0];
  const sizeChoice = sizes[Math.min(sizeIndex, sizes.length - 1)] ?? sizes[0];
  const stampSize = (sizes[Math.min(stamp.size, sizes.length - 1)] ?? sizes[0])?.stamp ?? 170;

  const locks = useLocks(scope);
  const { acquireLock, isLocked, isHeld } = locks;
  const closeText = useCallback(() => closeTextRef.current(), []);
  const kept = useKeptPicture({ pictureId, scopeLifetime, locks, canvasRef, closeText, say });
  const { studio, studioRef, ready, openState, settle, switchPicture, turnPage, leave } = kept;
  const wholePicture = useWholePicture({
    scope,
    audio,
    locks,
    runnerRef: kept.runnerRef,
    studioRef,
    settle,
    trackWork: kept.trackWork,
    say,
  });
  const textTool = useTextTool({
    enabled: !youngest,
    color,
    size: sizeChoice?.letters ?? 70,
    studioRef,
    canvasRef,
    audio,
  });
  useLayoutEffect(() => {
    closeTextRef.current = textTool.close;
  }, [textTool.close]);
  const centerRef = useRef<HTMLDivElement>(null);
  useRoomAboveKeyboard(textTool.text !== null, centerRef);
  const takeColor = useCallback(
    (taken: Color) => {
      setPicking(false);
      setColor(taken);
      audio.play('snap');
      const known = paletteFor(band).find((entry) => sameColor(entry.color, taken));
      if (known !== undefined) say(known.name);
    },
    [audio, band, say],
  );
  const driver = useToolDriver({
    mirror,
    picking,
    onPicked: takeColor,
    tool,
    effect,
    color,
    brushSize: sizeChoice?.brush ?? 32,
    tip,
    shape,
    fillStyleId,
    stamp,
    stampSize,
    audio,
    studioRef,
    onColorUsed: rememberColor,
    startText: textTool.startAt,
    runWholePicture: wholePicture.run,
  });

  const busy = locks.locks.has('effect');
  /** The studio is saving the picture before it lets go of it. Input waits. */
  const leaving = locks.locks.has('leaving');
  const locked = locks.locks.size > 0;
  /** Mirror drawing shows its line only while the tool in hand mirrors. */
  const mirroring =
    mirror && (tool === 'brush' || tool === 'eraser' || (tool === 'effects' && effect?.group !== 'whole-picture'));

  function chooseTool(next: StudioToolId): void {
    settle();
    wholePicture.clearFailed();
    setPicking(false);
    setWantsToMove(false);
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
    if (!kept.hasContent() && studioRef.current.mask === null) return;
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
        mask = await decodePageMask(page.mask);
      } catch {
        // The page could not be read, so the picture on screen stays.
        return;
      }
      if (scope.disposed || isHeld('leaving')) return;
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

  if (openState === 'failed') {
    return <TryAgainScreen message={NOT_OPENED} exit={<PictureExit />} onTryAgain={kept.retryOpen} />;
  }
  if (openState === 'opening') {
    return (
      <Screen exit={<PictureExit />}>
        <output className='wk-paint-empty'>{t(strings.loading)}</output>
      </Screen>
    );
  }
  const canUndo = !locked && studio.canUndo;
  const canRedo = !locked && studio.canRedo;

  return (
    <div className='wk-paint-screen' data-ready={ready ? 'true' : undefined} data-tool={tool}>
      <Screen
        exit={
          <>
            <IconButton
              label={t(controls.backToMeadow)}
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
            label={t(controls.replay)}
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
            <MuteControl />
          </>
        }
      >
        <ScreenHeading className='wk-paint-sr-only'>{t(strings.title)}</ScreenHeading>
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
          <div className='wk-paint-center' ref={centerRef}>
            <div className='wk-paint-stage'>
              <StudioCanvas
                studio={studio}
                driver={driver}
                scope={scope}
                busy={locked || !ready}
                zoomable={zoomable}
                moving={moving}
                onZoomChange={setZoomScale}
                onPenChange={setPenIsDown}
                onStickyChange={handleStickyChange}
                handleRef={canvasRef}
                badges={
                  <>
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
                overlay={
                  <>
                    {mirroring && <span className='wk-paint-mirror-line' aria-hidden='true' />}
                    {textTool.text !== null && (
                      <span
                        className='wk-paint-text-caret'
                        aria-hidden='true'
                        style={{
                          left: `${(textTool.text.at.x / DOCUMENT_WIDTH) * 100}%`,
                          top: `${(textTool.text.at.y / DOCUMENT_HEIGHT) * 100}%`,
                          height: `${((sizeChoice?.letters ?? 70) / DOCUMENT_HEIGHT) * 100}%`,
                        }}
                      />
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
                    if (chosen.group === 'whole-picture') void wholePicture.run(chosen);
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
              <StudioOptions
                tool={tool}
                youngest={youngest}
                color={color}
                panel={panel}
                onPanelChange={setPanel}
                say={say}
                sizes={sizes}
                sizeIndex={sizeIndex}
                onSizeChange={setSizeIndex}
                tip={tip}
                shape={shape}
                onShapeChange={setShape}
                fillStyleId={fillStyleId}
                onFillStyleChange={setFillStyleId}
                stamp={stamp}
                onStampChange={setStamp}
                effect={effect}
                textTool={textTool}
                mirror={mirror}
                onMirrorChange={setMirror}
              />
              {zoomable && (
                <ZoomControls
                  scale={zoomScale}
                  moving={moving}
                  onZoom={(direction) => canvasRef.current?.zoom(direction)}
                  onMovingChange={(next) => {
                    settle();
                    setWantsToMove(next);
                  }}
                  say={say}
                />
              )}
              {kept.saveFailed && <output className='wk-paint-problem'>{t(strings.pictureNotSaved)}</output>}
              {wholePicture.failed && <output className='wk-paint-problem'>{t(strings.effectFailed)}</output>}
            </div>
          </div>
          <Palette
            band={band}
            color={color}
            recent={recentColors}
            open={panel === 'color-mixer' || panel === 'skin-colors' ? panel : null}
            onOpenChange={(open) =>
              setPanel((current) => open ?? (current === 'color-mixer' || current === 'skin-colors' ? null : current))
            }
            picking={picking}
            onPickingChange={(next) => {
              settle();
              setPicking(next);
              if (next) say(strings.pickColor);
            }}
            onPick={(next, name) => {
              setPicking(false);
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
