import { Navigate, useNavigate } from '@tanstack/react-router';
import { Download, Printer } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { HOME_PATH, START_PATH } from '../../../app/paths.ts';
import {
  useActiveProfile,
  useBand,
  usePictures,
  useSessionStatus,
  useSettings,
} from '../../../app/session/sessionHooks.ts';
import type { ProfilePictures } from '../../../app/session/sessionStore.ts';
import { PICTURE_CALL_DEADLINE_MS, useBoundedPictures } from '../boundedPictures.ts';
import { visualBand } from '../../../core/bands.ts';
import { comparePictureSummaries, type PictureSummary } from '../../../core/platform/bridge.ts';
import { newPictureId } from '../../../core/storage/ids.ts';
import { useAudio } from '../../../audio/AudioProvider.tsx';
import { MuteControl } from '../../../activityShell/ShellControls.tsx';
import { IconButton } from '../../../components/ui/IconButton.tsx';
import { InterfaceIcon } from '../../../components/ui/InterfaceIcon.tsx';
import { Screen } from '../../../components/ui/Screen.tsx';
import { t } from '../../../core/strings/defineStrings.ts';
import { getBridge } from '../../../platform/getBridge.ts';
import { useRequestParentGate, type ParentGateReason } from '../parentGate.ts';
import { BookGlyph } from '../book/bookGlyphs.tsx';
import { strings as bookStrings } from '../book/strings.ts';
import { MovieGlyph } from '../moving/movieGlyphs.tsx';
import { strings as movingStrings } from '../moving/strings.ts';
import { PAINT_BOOK_PATH, PAINT_MOVING_PICTURES_PATH, PAINT_STICKERS_PATH, PAINT_STUDIO_PATH } from '../paths.ts';
import { StickerGlyph } from '../stickers/stickerGlyphs.tsx';
import { strings as stickerStrings } from '../stickers/strings.ts';
import { strings } from '../strings.ts';
import { createScope } from '../../../core/activityKit/scope.ts';
import { kitScheduler } from '../../../activityShell/kitTime.ts';
import { strings as lookStrings } from '../look/strings.ts';
import { EmojiPicture } from '../studio/controls.tsx';
import { PictureLookDialog } from './PictureLookDialog.tsx';
import { PictureThumbnail } from './PictureThumbnail.tsx';
import { TrashUndo, type TrashOffer } from './trashUndo.ts';
import '../paintStudio.css';
import { ScreenHeading } from '../../../components/ui/ScreenHeading.tsx';

const UNDO_DELETE_MS = 12_000;

// A failed response can follow a successful move or copy. Check its destination first.
async function findPicture(pictures: ProfilePictures, place: 'gallery' | 'trash', id: string) {
  const result = await pictures.list(place);
  return result.ok ? result.value.find((item) => item.id === id) : undefined;
}

function includePicture(current: readonly PictureSummary[] | null, added: PictureSummary) {
  return [...(current ?? []).filter(({ id }) => id !== added.id), added].toSorted(comparePictureSummaries);
}

/** The active profile's pictures. Pictures belong to a profile, so without one it goes to the start. */
export default function PaintGallery() {
  const status = useSessionStatus();
  const active = useActiveProfile();
  const { settings } = useSettings();
  if (status === 'loading') return null;
  if (status !== 'ready') return <Navigate to={START_PATH} replace />;
  if (settings.hiddenModules.places.includes('paint-studio')) return <Navigate to={HOME_PATH} replace />;
  return <GalleryScreen key={active?.id} />;
}

function SlowProgress() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const scope = createScope(kitScheduler);
    scope.setTimeout(() => setSlow(true), PICTURE_CALL_DEADLINE_MS);
    return () => scope.dispose();
  }, []);
  return slow ? <progress aria-label={t(strings.galleryTitle)} /> : null;
}

function GalleryScreen() {
  const { list } = usePictures();
  const pictures = useBoundedPictures();
  const band = useBand();
  const audio = useAudio();
  const navigate = useNavigate();
  const requestParentGate = useRequestParentGate();
  const [items, setItems] = useState<readonly PictureSummary[] | null>(null);
  /**
   * Pictures put in the trash on this visit. Each keeps its place as an empty slot, so the grid
   * never moves under a child's pointer and the second click of a double-click hits nothing.
   */
  const [trashed, setTrashed] = useState<ReadonlySet<string>>(new Set());
  const [loadFailed, setLoadFailed] = useState(false);
  const [offer, setOffer] = useState<TrashOffer | null>(null);
  const [outputFailed, setOutputFailed] = useState(false);
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const pending = useRef(new Set<string>());
  const destinations = useRef(new Map<string, string>());
  const undo = useRef<TrashUndo | null>(null);
  const undoButton = useRef<HTMLButtonElement>(null);
  const mounted = useRef(true);
  const outputBusyRef = useRef(false);
  const [outputBusy, setOutputBusy] = useState(false);
  const [lookingAt, setLookingAt] = useState<PictureSummary | null>(null);

  // Give slow writes feedback without abandoning their eventual answer.
  const waiting = items === null || busy.size > 0 || offer?.restoring === true;

  useEffect(() => {
    mounted.current = true;
    const scope = createScope(kitScheduler);
    const trashUndo = new TrashUndo({
      scope,
      undoMs: UNDO_DELETE_MS,
      purge: (id, deletionId) => void pictures.purge(id, deletionId),
      onChange: setOffer,
      restore: async (id) => {
        setOutputFailed(false);
        const result = await pictures.restore(id);
        if (scope.disposed) return false;
        const restored = result.ok ? result.value : await findPicture(pictures, 'gallery', id);
        if (scope.disposed) return false;
        if (!restored) {
          setOutputFailed(true);
          void audio.speak(strings.outputFailed);
          return false;
        }
        setItems((current) => includePicture(current, restored));
        setTrashed((current) => new Set([...current].filter((item) => item !== id)));
        audio.play('pop');
        void audio.speak(strings.bringBack);
        return true;
      },
    });
    undo.current = trashUndo;
    void (async () => {
      // Session reads wait for this profile's writes before starting their deadline. A
      // previous visit's late delete must land before we check for unacknowledged trash.
      const [gallery, trash] = await Promise.all([list('gallery'), list('trash')]);
      if (scope.disposed) return;
      const failed = !gallery.ok || !trash.ok;
      setLoadFailed(failed);
      setItems(gallery.ok ? gallery.value : []);
      if (failed) void audio.speak(strings.galleryLoadFailed);
      else if (gallery.ok && gallery.value.length === 0) void audio.speak(strings.noPictures);
      if (trash.ok) for (const entry of trash.value) trashUndo.trashed(entry.id, false, entry.deletionId);
    })();
    return () => {
      mounted.current = false;
      trashUndo.close();
      scope.dispose();
    };
  }, [list, pictures, audio]);

  useEffect(() => {
    const button = undoButton.current;
    if (!offer || offer.restoring || !button) return undefined;
    const scope = createScope(kitScheduler);
    // A committed button may still be outside the viewport, under the parent gate, or in
    // a background tab. Until it can actually be used, closing must leave the picture alone.
    let onScreen = typeof IntersectionObserver === 'undefined';
    const acknowledge = () => {
      if (!onScreen || scope.disposed || document.hidden) return;
      const covered = button.closest('[aria-hidden="true"], [inert]');
      if (covered) {
        const observer = new MutationObserver(() => {
          observer.disconnect();
          acknowledge();
        });
        observer.observe(covered, { attributes: true, attributeFilter: ['aria-hidden', 'inert'] });
        scope.own(() => observer.disconnect());
        return;
      }
      undo.current?.visible(offer);
      if (offer.focus) button.focus();
      void audio.speak(strings.pictureGone);
      scope.dispose();
    };
    scope.listen(document, 'visibilitychange', acknowledge);
    if (onScreen) acknowledge();
    else {
      const observer = new IntersectionObserver(([entry]) => {
        onScreen = entry?.isIntersecting === true;
        acknowledge();
      });
      observer.observe(button);
      scope.own(() => observer.disconnect());
    }
    return () => scope.dispose();
  }, [offer, audio]);

  const open = (id: string): void => {
    audio.play('open');
    void navigate({ to: PAINT_STUDIO_PATH, search: { picture: id } });
  };

  const change = async (id: string, action: 'copy' | 'trash', focus = false): Promise<void> => {
    if (pending.current.has(id)) return;
    pending.current.add(id);
    setBusy(new Set(pending.current));
    setOutputFailed(false);
    try {
      if (action === 'copy') {
        const destination = destinations.current.get(id) ?? newPictureId();
        destinations.current.set(id, destination);
        const result = await pictures.copy(id, destination);
        if (!mounted.current) return;
        const added = result.ok ? result.value : await findPicture(pictures, 'gallery', destination);
        if (!mounted.current) return;
        if (added) {
          destinations.current.delete(id);
          setItems((current) => includePicture(current, added));
          audio.play('snap');
          void audio.speak(strings.copyPicture);
          return;
        }
      } else {
        const deletionId = newPictureId();
        const result = await pictures.trash(id, deletionId);
        if (!mounted.current) return;
        const deleted = result.ok ? { deletionId } : await findPicture(pictures, 'trash', id);
        if (!mounted.current) return;
        if (deleted && (deleted.deletionId === undefined || deleted.deletionId === deletionId)) {
          audio.play('whoosh');
          undo.current?.trashed(id, focus, deleted.deletionId);
          setTrashed((current) => new Set(current).add(id));
          return;
        }
      }
      setOutputFailed(true);
      void audio.speak(strings.outputFailed);
    } finally {
      pending.current.delete(id);
      if (mounted.current) setBusy(new Set(pending.current));
    }
  };

  const output = async (id: string, reason: ParentGateReason): Promise<void> => {
    if (outputBusyRef.current || pending.current.has(id)) return;
    outputBusyRef.current = true;
    setOutputBusy(true);
    setOutputFailed(false);
    try {
      if (!(await requestParentGate(reason))) return;
      if (!mounted.current) return;
      const read = await pictures.read(id, 'picture');
      if (!mounted.current) return;
      if (!read.ok) {
        setOutputFailed(true);
        return;
      }
      const bridge = getBridge();
      if (reason === 'export') await bridge.output.exportPicture(read.value, `Wild Kids picture ${id.slice(0, 8)}`);
      else await bridge.output.printPicture(read.value);
    } catch {
      if (mounted.current) setOutputFailed(true);
    } finally {
      outputBusyRef.current = false;
      if (mounted.current) setOutputBusy(false);
    }
  };

  // The empty gallery waits for the offer to end, so its big button never appears under a click.
  const empty = items !== null && items.every((item) => trashed.has(item.id)) && (offer === null || items.length === 0);

  return (
    <div className='wk-paint-screen' data-ready={items === null ? undefined : 'true'}>
      <Screen
        exit={
          <IconButton
            label={t(strings.backToPainting)}
            icon={<InterfaceIcon name='exit' />}
            onClick={() => void navigate({ to: PAINT_STUDIO_PATH })}
          />
        }
        instruction={
          <ScreenHeading className='wk-paint-gallery-title'>
            <EmojiPicture id='picture' />
            <span className='wk-reading-text'>{t(strings.galleryTitle)}</span>
          </ScreenHeading>
        }
        end={
          <>
            <IconButton
              label={t(movingStrings.title)}
              icon={<MovieGlyph name='film' />}
              onClick={() => void navigate({ to: PAINT_MOVING_PICTURES_PATH })}
            />
            <IconButton
              label={t(bookStrings.title)}
              icon={<BookGlyph name='book' />}
              onClick={() => void navigate({ to: PAINT_BOOK_PATH })}
            />
            <IconButton
              label={t(stickerStrings.title)}
              icon={<StickerGlyph name='scene' />}
              onClick={() => void navigate({ to: PAINT_STICKERS_PATH })}
            />
            <MuteControl />
          </>
        }
      >
        <div className='wk-paint-gallery' data-band={visualBand(band)} data-age-band={band}>
          {/* Notices lie over the top of the screen, so none of them moves a picture. */}
          <div className='wk-paint-notices'>
            {offer !== null && (
              <output className='wk-paint-undo-delete'>
                <span className='wk-reading-text'>{t(strings.pictureGone)}</span>
                <button
                  type='button'
                  className='wk-button'
                  data-variant='primary'
                  ref={undoButton}
                  disabled={offer.restoring}
                  onClick={() => void undo.current?.bringBack(offer)}
                >
                  <InterfaceIcon name='undo' />
                  <span className='wk-reading-text'>{t(strings.bringBack)}</span>
                </button>
              </output>
            )}
            {waiting && <SlowProgress />}
            {outputFailed && <output className='wk-paint-problem'>{t(strings.outputFailed)}</output>}
          </div>
          {loadFailed && <output className='wk-paint-problem'>{t(strings.galleryLoadFailed)}</output>}
          {!loadFailed && empty && (
            <div className='wk-paint-empty'>
              <EmojiPicture id='paint-palette' />
              <p className='wk-reading-text'>{t(strings.noPictures)}</p>
              <button
                type='button'
                className='wk-button'
                data-variant='primary'
                aria-label={t(strings.backToPainting)}
                onClick={() => void navigate({ to: PAINT_STUDIO_PATH })}
              >
                <EmojiPicture id='paintbrush' />
              </button>
            </div>
          )}
          {items !== null && !empty && (
            <ul className='wk-paint-gallery-grid' aria-label={t(strings.galleryTitle)}>
              {items.map((item, index) => {
                const openLabel = `${t(strings.openPicture)} ${String(index + 1)}`;
                if (trashed.has(item.id)) return <li key={item.id} className='wk-paint-gap' aria-hidden='true' />;
                return (
                  <li key={item.id} className='wk-paint-card' data-picture={item.id}>
                    <button
                      type='button'
                      className='wk-paint-card-open'
                      aria-label={openLabel}
                      disabled={busy.has(item.id)}
                      onClick={() => open(item.id)}
                    >
                      <PictureThumbnail pictures={pictures} summary={item} />
                    </button>
                    <div className='wk-paint-card-actions'>
                      <IconButton
                        label={t(lookStrings.buttonLabel)}
                        icon={<EmojiPicture id='eye' />}
                        disabled={busy.has(item.id)}
                        onClick={() => setLookingAt(item)}
                      />
                      <IconButton
                        label={t(strings.copyPicture)}
                        icon={<EmojiPicture id='clipboard' />}
                        disabled={busy.has(item.id)}
                        onClick={() => void change(item.id, 'copy')}
                      />
                      <IconButton
                        label={t(strings.deletePicture)}
                        icon={<EmojiPicture id='trash-can' />}
                        disabled={busy.has(item.id)}
                        onClick={(event) => void change(item.id, 'trash', event.detail === 0)}
                      />
                      <span className='wk-paint-card-adult'>
                        <IconButton
                          label={t(strings.exportPicture)}
                          icon={<Download aria-hidden='true' className='wk-lucide' />}
                          disabled={busy.has(item.id) || outputBusy}
                          onClick={() => void output(item.id, 'export')}
                        />
                        <IconButton
                          label={t(strings.printPicture)}
                          icon={<Printer aria-hidden='true' className='wk-lucide' />}
                          disabled={busy.has(item.id) || outputBusy}
                          onClick={() => void output(item.id, 'print')}
                        />
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {lookingAt !== null && (
            <PictureLookDialog
              band={band}
              pictures={pictures}
              summary={lookingAt}
              onOpenPaint={(id) => {
                setLookingAt(null);
                open(id);
              }}
              onClose={() => setLookingAt(null)}
              say={(handle) => void audio.speak(handle)}
            />
          )}
        </div>
      </Screen>
    </div>
  );
}
