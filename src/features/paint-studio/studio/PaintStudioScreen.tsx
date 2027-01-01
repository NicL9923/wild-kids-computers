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
import { isBandAtLeast } from '../../../core/bands.ts';
import type { Color } from '../../../core/paint/color.ts';
import { DOCUMENT_HEIGHT, DOCUMENT_WIDTH, PAPER } from '../../../core/paint/document.ts';
import { createSurface, type Surface } from '../../../core/paint/surface.ts';
import type { ShapeSettings } from '../../../core/paint/types.ts';
import { t, type SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { strings as emojiNames } from '../../../core/strings/shared/emoji.ts';
import { brushTips } from '../../../registry/paint.ts';
import type { ColoringPage } from '../coloringPage.ts';
import { ideaCardsFor, type IdeaCard } from '../ideas/ideaCards.ts';
import type { ShapeGuide } from '../ideas/shapeGuides.ts';
import { strings as ideaStrings } from '../ideas/strings.ts';
import {
  PAINT_BOOK_PATH,
  PAINT_GALLERY_PATH,
  PAINT_MOVING_PICTURES_PATH,
  PAINT_STICKERS_PATH,
  PAINT_STUDIO_PATH,
} from '../paths.ts';
import { strings as bookStrings } from '../book/strings.ts';
import { MovieGlyph } from '../moving/movieGlyphs.tsx';
import { PaintMixPanel } from '../mixing/PaintMixPanel.tsx';
import { strings as mixStrings } from '../mixing/strings.ts';
import { strings as movingStrings } from '../moving/strings.ts';
import { strings as stickerStrings } from '../stickers/strings.ts';
import { strings } from '../strings.ts';
import { EmojiPicture, Glyph, StudioButton } from './controls.tsx';
import { IdeaPanel } from './IdeaPanel.tsx';
import { Palette, sameColor } from './Palette.tsx';
import { EffectPanel, PagePanel, ShapePanel, StampPanel, TipPanel } from './panels.tsx';
import { ShapeGuideBar, ShapeGuideOverlay } from './ShapeGuideLayer.tsx';
import { ScrollStrip, useHorizontalWheel } from './ScrollStrip.tsx';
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
  toolInstruction,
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
  const toolsRef = useRef<HTMLDivElement | null>(null);
  useHorizontalWheel(toolsRef);

  const [tool, setTool] = useState<StudioToolId>('brush');
  const [color, setColor] = useState<Color>(() => paletteFor(band)[0]?.color ?? PAPER);
  const [mirror, setMirror] = useState(false);
  const [zoomScale, setZoomScale] = useState(1);
  const [wantsToMove, setWantsToMove] = useState(false);
  const smallScreen = useSmallScreen();
  const zoomable = isBandAtLeast(band, 'band-9-12') || smallScreen;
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
  const [ideaIndex, setIdeaIndex] = useState(0);
  const [guide, setGuide] = useState<ShapeGuide | null>(null);
  const [guideStep, setGuideStep] = useState(0);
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
    [audio, band, say, setColor, setPicking],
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
    if (next === 'text') void audio.speakSequence([TOOL_NAMES[next], strings.textHint]);
    else say(TOOL_NAMES[next]);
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
    setPicking(false);
    setWantsToMove(false);
    wholePicture.clearFailed();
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
      setGuide(null);
      await switchPicture({ studio: next, id: null, savedVersion: next.version });
    } finally {
      release();
    }
  }

  function tryIdea(card: IdeaCard): void {
    settle();
    wholePicture.clearFailed();
    setPicking(false);
    setWantsToMove(false);
    const action = card.action;
    switch (action.kind) {
      case 'tool': {
        const nextTool = tools.includes(action.tool) ? action.tool : 'brush';
        setTool(nextTool);
        if (action.tipId !== undefined) setTipId(action.tipId);
        if (action.mirror !== undefined && !youngest) setMirror(action.mirror);
        if (action.fillStyleId !== undefined && !youngest) setFillStyleId(action.fillStyleId);
        setPanel(null);
        say(TOOL_NAMES[nextTool]);
        break;
      }
      case 'stamp':
        setStamp((current) => ({ ...current, id: action.stampId }));
        setTool('stamp');
        setPanel(null);
        say(emojiNames[action.stampId]);
        break;
      case 'effect': {
        const chosen = effects.find((item) => item.id === action.effectId);
        if (chosen !== undefined) {
          setEffectId(chosen.id);
          setTool('effects');
          setPanel(null);
          say(effectName(chosen.id));
          if (chosen.group === 'whole-picture') void wholePicture.run(chosen);
        }
        break;
      }
      case 'pages':
        setPanel('pages');
        say(strings.coloringPages);
        break;
      case 'pickColor':
        setPanel(null);
        setPicking(true);
        say(strings.pickColor);
        break;
      case 'mixColor':
        setPanel('color-mixer');
        say(strings.mixColor);
        break;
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
  const caret = textTool.getCaretPosition(sizeChoice?.letters ?? 70);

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
              className='wk-paint-bar-wide'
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
            <IconButton
              className='wk-paint-bar-wide'
              label={t(ideaStrings.openButton)}
              icon={<EmojiPicture id='light-bulb' />}
              aria-expanded={panel === 'ideas'}
              disabled={locked}
              onClick={() => {
                const opening = panel !== 'ideas';
                setPanel(opening ? 'ideas' : null);
                const card = ideaCardsFor(band)[ideaIndex % ideaCardsFor(band).length];
                say(opening && card !== undefined ? card.text : ideaStrings.openButton);
              }}
            />
            <IconButton
              className='wk-paint-bar-wide'
              label={t(movingStrings.title)}
              icon={<MovieGlyph name='film' />}
              disabled={leaving}
              onClick={() => {
                say(movingStrings.title);
                leave(PAINT_MOVING_PICTURES_PATH);
              }}
            />
          </>
        }
        instruction={
          <IconButton
            label={t(controls.replay)}
            icon={<InterfaceIcon name='replay' />}
            onClick={() => say(penIsSticky ? strings.penDown : toolInstruction(tool, effect))}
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
          <div
            ref={toolsRef}
            className='wk-paint-tools'
            role='toolbar'
            aria-orientation='vertical'
            aria-label={t(strings.tools)}
          >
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
          <div
            className='wk-paint-center'
            ref={centerRef}
            data-has-guide={guide !== null && panel === null ? 'true' : undefined}
          >
            {guide !== null && panel === null && (
              <ShapeGuideBar
                guide={guide}
                stepIndex={guideStep}
                onStepChange={setGuideStep}
                onDone={() => setGuide(null)}
                say={say}
              />
            )}
            <div className='wk-paint-paper-row'>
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
                      {guide !== null && <ShapeGuideOverlay guide={guide} stepIndex={guideStep} />}
                      {mirroring && <span className='wk-paint-mirror-line' aria-hidden='true' />}
                      {caret !== null && (
                        <span
                          className='wk-paint-text-caret'
                          aria-hidden='true'
                          style={{
                            left: `${(caret.x / DOCUMENT_WIDTH) * 100}%`,
                            top: `${(caret.y / DOCUMENT_HEIGHT) * 100}%`,
                            height: `${(caret.height / DOCUMENT_HEIGHT) * 100}%`,
                          }}
                        />
                      )}
                    </>
                  }
                />
                {panel === 'ideas' && (
                  <IdeaPanel
                    band={band}
                    ideaIndex={ideaIndex}
                    onIdeaIndexChange={setIdeaIndex}
                    onTryIdea={tryIdea}
                    activeGuideId={guide?.id ?? null}
                    onPickGuide={(picked) => {
                      setPicking(false);
                      setWantsToMove(false);
                      setGuide(picked);
                      setGuideStep(0);
                      setPanel(null);
                      const firstStep = picked.steps[0];
                      if (firstStep !== undefined) say(firstStep.prompt);
                    }}
                    onClose={() => setPanel(null)}
                    say={say}
                  />
                )}
                {panel === 'paint-lab' && (
                  <PaintMixPanel
                    band={band}
                    onUseColor={(next, name) => {
                      setPicking(false);
                      setColor(next);
                      rememberColor(next);
                      audio.play('snap');
                      say(name);
                    }}
                    onClose={() => setPanel(null)}
                    say={say}
                    play={(name) => audio.play(name)}
                  />
                )}
                {panel === 'stamps' && (
                  <StampPanel
                    band={band}
                    chosen={stamp.id}
                    onPick={(id) => {
                      setStamp({ ...stamp, id });
                      setPanel(null);
                      say(emojiNames[id]);
                    }}
                    onCategory={(category) => say(category.title)}
                    onClose={() => setPanel(null)}
                    say={say}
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
                  <PagePanel
                    band={band}
                    onPick={(page) => void openPage(page)}
                    onClose={() => setPanel(null)}
                    onNewPaper={newPaper}
                    onOpenIdeas={() => {
                      setPanel('ideas');
                      const card = ideaCardsFor(band)[ideaIndex % ideaCardsFor(band).length];
                      if (card !== undefined) say(card.text);
                    }}
                    onOpenMoving={() => {
                      say(movingStrings.title);
                      leave(PAINT_MOVING_PICTURES_PATH);
                    }}
                    onOpenBook={() => {
                      say(bookStrings.title);
                      leave(PAINT_BOOK_PATH);
                    }}
                    onOpenStickers={() => {
                      say(stickerStrings.title);
                      leave(PAINT_STICKERS_PATH);
                    }}
                    say={say}
                  />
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
            </div>
            <div className='wk-paint-options'>
              <ScrollStrip>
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
                  onTipChange={setTipId}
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
              </ScrollStrip>
              {kept.saveFailed && <output className='wk-paint-problem'>{t(strings.pictureNotSaved)}</output>}
              {wholePicture.failed && <output className='wk-paint-problem'>{t(strings.effectFailed)}</output>}
            </div>
          </div>
          <Palette
            band={band}
            color={color}
            recent={recentColors}
            open={panel === 'color-mixer' || panel === 'skin-colors' ? panel : null}
            mixLabOpen={panel === 'paint-lab'}
            onOpenMixLab={() => {
              const opening = panel !== 'paint-lab';
              setPanel(opening ? 'paint-lab' : null);
              if (!opening) say(mixStrings.mixPaints);
            }}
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
