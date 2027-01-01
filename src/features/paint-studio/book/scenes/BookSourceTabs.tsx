import { useNavigate } from '@tanstack/react-router';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ACTIVITY_PATH } from '../../../../activityShell/paths.ts';
import { useActivityState, useBand } from '../../../../app/session/sessionHooks.ts';
import type { ProfileWorks } from '../../../../app/session/sessionStore.ts';
import type { WorkSummary } from '../../../../core/platform/bridge.ts';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { BookGlyph } from '../bookGlyphs.tsx';
import { WorkThumbnail } from '../../gallery/WorkThumbnail.tsx';
import { PAINT_STICKERS_PATH } from '../../paths.ts';
import { StickerGlyph } from '../../stickers/stickerGlyphs.tsx';
import { EmojiPicture, StudioButton } from '../../studio/controls.tsx';
import { cssColor } from '../../studio/studioOptions.ts';
import { encodeStartingPicturePng } from './pendingBookPage.ts';
import { extractRobotDrawing, renderSavedSceneToPng, robotFreeDrawDocument } from './sceneToBookPng.ts';
import { strings } from './strings.ts';
import './bookScenes.css';

type SourceTab = 'paintings' | 'scenes' | 'robot';

/**
 * Adds "Sticker scenes" and "Robot drawing" tabs beside Paintings inside Make a book's picture
 * picker so a child can place a scene or robot drawing straight onto a book page.
 */
export function BookSourceTabs({
  works,
  onPickBytes,
  onBeforeLeave,
  say,
  paintingsContent,
}: {
  readonly works: ProfileWorks;
  readonly onPickBytes: (png: Uint8Array) => void;
  readonly onBeforeLeave?: (() => Promise<void>) | undefined;
  readonly say: (handle: SpokenHandle) => void;
  readonly paintingsContent: ReactNode;
}) {
  const band = useBand();
  const navigate = useNavigate();
  const [tab, setTab] = useState<SourceTab>('paintings');
  const [scenes, setScenes] = useState<readonly WorkSummary[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const { state: robotWork, loaded: robotLoaded } = useActivityState('robot-free-draw', robotFreeDrawDocument);

  const robotPicture = useMemo(
    () => (robotLoaded ? extractRobotDrawing(robotWork, band) : null),
    [robotLoaded, robotWork, band],
  );

  useEffect(() => {
    if (tab !== 'scenes') return undefined;
    let live = true;
    void (async () => {
      const result = await works.list('sticker-scene', 'saved');
      if (!live) return;
      if (!result.ok) {
        setFailed(true);
        setScenes([]);
        say(strings.bookAddFailed);
        return;
      }
      setScenes(result.value.items);
      if (result.value.items.length === 0) say(strings.noScenesYet);
    })();
    return () => {
      live = false;
    };
  }, [tab, works, say]);

  const switchTab = (next: SourceTab) => {
    setTab(next);
    setFailed(false);
    if (next === 'scenes') say(strings.pickScene);
    else if (next === 'robot') say(robotPicture !== null ? strings.addRobotDrawing : strings.noRobotYet);
  };

  const handlePickScene = async (sceneId: string) => {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const png = await renderSavedSceneToPng(works, sceneId);
      if (png === null) {
        setFailed(true);
        say(strings.bookAddFailed);
        return;
      }
      onPickBytes(png);
    } catch {
      setFailed(true);
      say(strings.bookAddFailed);
    } finally {
      setBusy(false);
    }
  };

  const handlePickRobot = async () => {
    if (busy || robotPicture === null) return;
    setBusy(true);
    setFailed(false);
    try {
      const png = await encodeStartingPicturePng(robotPicture);
      onPickBytes(png);
    } catch {
      setFailed(true);
      say(strings.bookAddFailed);
    } finally {
      setBusy(false);
    }
  };

  const goTo = async (to: string) => {
    await onBeforeLeave?.();
    await navigate({ to });
  };

  return (
    <div className='wk-book-source-shell' data-book-source={tab}>
      <fieldset className='wk-book-source-tabs' aria-label={t(strings.sourceTabsLabel)}>
        <StudioButton
          className='wk-paint-idea-toggle'
          label={t(strings.paintingsTab)}
          picture={<EmojiPicture id='picture' />}
          pressed={tab === 'paintings'}
          onClick={() => switchTab('paintings')}
        />
        <StudioButton
          className='wk-paint-idea-toggle'
          label={t(strings.scenesTab)}
          picture={<StickerGlyph name='scene' />}
          pressed={tab === 'scenes'}
          onClick={() => switchTab('scenes')}
        />
        <StudioButton
          className='wk-paint-idea-toggle'
          label={t(strings.robotTab)}
          picture={<EmojiPicture id='gear' />}
          pressed={tab === 'robot'}
          onClick={() => switchTab('robot')}
        />
      </fieldset>

      {failed && <output className='wk-paint-problem'>{t(strings.bookAddFailed)}</output>}

      {tab === 'paintings' && paintingsContent}

      {tab === 'scenes' && scenes !== null && scenes.length === 0 && (
        <div className='wk-paint-empty'>
          <StickerGlyph name='scene' />
          <p className='wk-reading-text'>{t(strings.noScenesYet)}</p>
          <StudioButton
            className='wk-book-inline-btn'
            data-variant='primary'
            label={t(strings.goStickers)}
            picture={<StickerGlyph name='scene' />}
            onClick={() => void goTo(PAINT_STICKERS_PATH)}
          />
        </div>
      )}

      {tab === 'scenes' && scenes !== null && scenes.length > 0 && (
        <ul className='wk-book-gallery-grid' aria-label={t(strings.scenesTab)}>
          {scenes.map((item, index) => (
            <li key={item.id}>
              <button
                type='button'
                className='wk-book-gallery-choice'
                data-scene-choice={item.id}
                disabled={busy}
                aria-label={`${t(strings.pickScene)} ${String(index + 1)}`}
                onClick={() => void handlePickScene(item.id)}
              >
                <WorkThumbnail works={works} summary={item} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {tab === 'robot' && robotLoaded && robotPicture === null && (
        <div className='wk-paint-empty'>
          <EmojiPicture id='gear' />
          <p className='wk-reading-text'>{t(strings.noRobotYet)}</p>
          <StudioButton
            className='wk-book-inline-btn'
            data-variant='primary'
            label={t(strings.goRobot)}
            picture={<EmojiPicture id='gear' />}
            onClick={() => void goTo(ACTIVITY_PATH('robot-free-draw'))}
          />
        </div>
      )}

      {tab === 'robot' && robotPicture !== null && (
        <div className='wk-book-robot-card'>
          <svg
            className='wk-book-robot-preview'
            viewBox={`0 0 ${String(robotPicture.width)} ${String(robotPicture.height)}`}
            aria-hidden='true'
          >
            <rect width={robotPicture.width} height={robotPicture.height} fill='white' />
            {robotPicture.lines.map((line, index) => (
              <line
                key={index}
                x1={line.from.x}
                y1={line.from.y}
                x2={line.to.x}
                y2={line.to.y}
                stroke={cssColor(line.color)}
                strokeWidth={line.width}
                strokeLinecap='round'
              />
            ))}
          </svg>
          <StudioButton
            className='wk-book-inline-btn'
            data-variant='primary'
            label={t(strings.addRobotDrawing)}
            picture={<BookGlyph name='addPage' />}
            disabled={busy}
            onClick={() => void handlePickRobot()}
          />
        </div>
      )}
    </div>
  );
}
