import { useBlocker, useNavigate } from '@tanstack/react-router';
import { Printer } from 'lucide-react';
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
import {
  MAX_BOOK_AUTHOR_CHARS,
  MAX_BOOK_TEXT_CHARS,
  MAX_BOOK_TITLE_CHARS,
  parseWorkData,
} from '../../../core/storage/works.ts';
import { t, type SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { strings as controls } from '../../../core/strings/shared/controls.ts';
import { getBridge } from '../../../platform/getBridge.ts';
import { useBoundedPictures, useBoundedWorks } from '../boundedPictures.ts';
import { WorkLibraryDialog, type WorkLibraryLabels } from '../gallery/WorkLibraryDialog.tsx';
import { useRequestParentGate } from '../parentGate.ts';
import { PAINT_STUDIO_PATH } from '../paths.ts';
import { strings as paintStrings } from '../strings.ts';
import { EmojiPicture, Glyph, StudioButton } from '../studio/controls.tsx';
import { useCompactPhone } from '../studio/useCompactPhone.ts';
import { BookGlyph } from './bookGlyphs.tsx';
import {
  allowsFullTextPage,
  allowsText,
  appendBlankPage,
  clampAuthor,
  clampPageText,
  clampTitle,
  coverAssetId,
  createEmptyBook,
  duplicatePageAt,
  hasBookContent,
  liveBookAssets,
  maxPagesFor,
  movePage,
  removePageAt,
  reorderPageById,
  serializeBookData,
  type BookDraft,
} from './bookModel.ts';
import { BookPicturePicker } from './BookPicturePicker.tsx';
import { renderBookPrintSheets, renderBookThumbnail } from './bookPrint.ts';
import { strings } from './strings.ts';

type Overlay = 'library' | 'picker' | null;

const AUTOSAVE_DELAY_MS = 1500;
const COVER_INDEX = -1;

const LIBRARY_LABELS: WorkLibraryLabels = {
  title: strings.library,
  empty: strings.noBooks,
  open: strings.openBook,
  copy: strings.copyBook,
  remove: strings.deleteBook,
  gone: strings.bookGone,
  bringBack: strings.bringBack,
  loadFailed: strings.loadFailed,
  actionFailed: strings.actionFailed,
  newItem: strings.newBook,
  printItem: strings.printBook,
};

function makeBlobUrl(bytes: Uint8Array): string {
  return URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'image/png' }));
}

export function MakeBookScreen({ initialBookId }: { initialBookId: string | null }) {
  const band = useBand();
  const withText = allowsText(band);
  const withFullText = allowsFullTextPage(band);
  const maxPages = maxPagesFor(band);
  const compact = useCompactPhone();
  const audio = useAudio();
  const navigate = useNavigate();
  const works = useBoundedWorks();
  const pictures = useBoundedPictures();
  const requestParentGate = useRequestParentGate();
  const [scopeLifetime] = useState(() => createScopeLifetime(kitScheduler));
  const scope = scopeLifetime.scope;

  const [bookId, setBookId] = useState<string | null>(initialBookId);
  const [book, setBook] = useState<BookDraft>(() => createEmptyBook(newPictureId()));
  // Cover is -1 for bands 6-12; ages 3-5 start straight on page 0 (pictures only).
  const [pageIndex, setPageIndex] = useState<number>(withText ? COVER_INDEX : 0);
  const [reading, setReading] = useState(false);
  const [fullTextPages, setFullTextPages] = useState<ReadonlySet<string>>(new Set());
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [opening, setOpening] = useState(initialBookId !== null);
  const [printing, setPrinting] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [printStatus, setPrintStatus] = useState<'idle' | 'printed' | 'failed'>('idle');
  const [assetUrls, setAssetUrls] = useState<ReadonlyMap<string, string>>(new Map());
  const [carryHolds, setCarryHolds] = useState(0);

  const assetBytesRef = useRef<Map<string, Uint8Array>>(new Map());
  const assetUrlsRef = useRef<Map<string, string>>(new Map());
  const dirtyAssetsRef = useRef<Set<string>>(new Set());
  const savedAssetsRef = useRef<Set<string>>(new Set());
  const dirtyMetaRef = useRef(false);
  const hasSavedRef = useRef(initialBookId !== null);
  const bookIdRef = useRef<string | null>(bookId);
  const bookRef = useRef<BookDraft>(book);
  const savingRef = useRef<Promise<boolean> | null>(null);
  const cancelSaveTimerRef = useRef<() => void>(() => undefined);

  useLayoutEffect(() => {
    bookIdRef.current = bookId;
    bookRef.current = book;
  });

  const say = useCallback((handle: SpokenHandle) => void audio.speak(handle), [audio]);

  const setAssetBytes = useCallback((id: string, bytes: Uint8Array) => {
    assetBytesRef.current.set(id, bytes);
    const oldUrl = assetUrlsRef.current.get(id);
    if (oldUrl !== undefined) URL.revokeObjectURL(oldUrl);
    const nextUrl = makeBlobUrl(bytes);
    assetUrlsRef.current.set(id, nextUrl);
    setAssetUrls(new Map(assetUrlsRef.current));
  }, []);

  const clearAssets = useCallback(() => {
    for (const url of assetUrlsRef.current.values()) URL.revokeObjectURL(url);
    assetUrlsRef.current.clear();
    assetBytesRef.current.clear();
    setAssetUrls(new Map());
  }, []);

  useEffect(() => {
    const urls = assetUrlsRef.current;
    scopeLifetime.open();
    return () => {
      cancelSaveTimerRef.current();
      scopeLifetime.close();
      for (const url of urls.values()) URL.revokeObjectURL(url);
      urls.clear();
    };
  }, [scopeLifetime]);

  const saveNow = useCallback(async (): Promise<boolean> => {
    cancelSaveTimerRef.current();
    while (savingRef.current !== null) await savingRef.current;

    const current = bookRef.current;
    const isDirty = dirtyMetaRef.current || dirtyAssetsRef.current.size > 0;
    if (!isDirty) return true;
    if (!hasSavedRef.current && !hasBookContent(current)) {
      dirtyMetaRef.current = false;
      dirtyAssetsRef.current.clear();
      return true;
    }

    const run = (async (): Promise<boolean> => {
      const targetId = bookIdRef.current ?? newPictureId();
      try {
        const live = liveBookAssets(current);
        const putAssets: Record<string, Uint8Array> = {};
        for (const assetId of live) {
          const bytes = assetBytesRef.current.get(assetId);
          if (bytes !== undefined && (dirtyAssetsRef.current.has(assetId) || !savedAssetsRef.current.has(assetId))) {
            putAssets[assetId] = bytes;
          }
        }
        const removeAssets = [...savedAssetsRef.current].filter((id) => !live.has(id));
        const thumbnail = await renderBookThumbnail(current, assetBytesRef.current, withText);
        const data = serializeBookData(current, withText);
        const saved = await works.save('book', {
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
        bookIdRef.current = saved.value.id;
        setBookId(saved.value.id);
        for (const id of Object.keys(putAssets)) {
          savedAssetsRef.current.add(id);
          dirtyAssetsRef.current.delete(id);
        }
        for (const id of removeAssets) savedAssetsRef.current.delete(id);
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
  }, [works, withText, say]);

  const scheduleSave = useCallback(() => {
    cancelSaveTimerRef.current();
    if (scope.disposed) return;
    cancelSaveTimerRef.current = scope.setTimeout(() => void saveNow(), AUTOSAVE_DELAY_MS);
  }, [scope, saveNow]);

  const openBook = useCallback(
    async (id: string) => {
      setOpening(true);
      setLoadFailed(false);
      setReading(false);
      setPrintStatus('idle');
      try {
        const dataRes = await works.readData('book', id);
        if (!dataRes.ok) throw dataRes.error;
        const parsed = parseWorkData('book', dataRes.value);
        if (!parsed.ok) throw new Error('Invalid book data');
        const nextBytes = new Map<string, Uint8Array>();
        for (const page of parsed.value.pages) {
          if (page.pictureAsset === null) continue;
          const assetRes = await works.readAsset('book', id, page.pictureAsset);
          if (assetRes.ok) nextBytes.set(page.pictureAsset, assetRes.value);
        }
        clearAssets();
        for (const [assetId, bytes] of nextBytes) setAssetBytes(assetId, bytes);
        savedAssetsRef.current = new Set(nextBytes.keys());
        dirtyAssetsRef.current.clear();
        dirtyMetaRef.current = false;
        hasSavedRef.current = true;
        bookIdRef.current = id;
        setBookId(id);
        setBook({
          title: withText ? parsed.value.title : '',
          author: withText ? parsed.value.author : '',
          pages: parsed.value.pages.map((page) => ({
            id: page.id,
            pictureAsset: page.pictureAsset !== null && nextBytes.has(page.pictureAsset) ? page.pictureAsset : null,
            text: withText ? page.text : '',
          })),
        });
        setPageIndex(withText ? COVER_INDEX : 0);
        setFullTextPages(new Set());
        setOverlay(null);
      } catch {
        setLoadFailed(true);
        say(strings.loadFailed);
      } finally {
        setOpening(false);
      }
    },
    [works, withText, clearAssets, setAssetBytes, say],
  );

  useEffect(() => {
    let cancelled = false;
    if (initialBookId !== null) {
      void (async () => {
        await Promise.resolve();
        if (!cancelled) await openBook(initialBookId);
      })();
      return () => {
        cancelled = true;
      };
    }
    const cancel = scope.setTimeout(() => {
      if (!cancelled) say(withText ? strings.instruction : strings.instructionYoung);
    }, 0);
    return () => {
      cancelled = true;
      cancel();
    };
  }, [initialBookId, openBook, withText, say, scope]);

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
        pending: () => dirtyMetaRef.current || dirtyAssetsRef.current.size > 0,
        finish: saveNow,
      }),
    [saveNow],
  );

  // Arrow keys turn pages in Read mode.
  const minIndex = withText ? COVER_INDEX : 0;
  const maxIndex = book.pages.length - 1;
  useEffect(() => {
    if (!reading) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        setPageIndex((curr) => Math.min(maxIndex, curr + 1));
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setPageIndex((curr) => Math.max(minIndex, curr - 1));
      } else if (event.key === 'Escape') {
        event.preventDefault();
        setReading(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [reading, minIndex, maxIndex]);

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
    onClick: (pageId) => {
      const idx = bookRef.current.pages.findIndex((page) => page.id === pageId);
      if (idx >= 0) {
        setPageIndex(idx);
        audio.play('page-turn');
      }
      return true;
    },
    onDrop: (sourceId, targetId) => {
      if (sourceId === targetId) return;
      const reordered = reorderPageById(bookRef.current.pages, sourceId, targetId);
      const nextIndex = reordered.findIndex((page) => page.id === sourceId);
      setBook((current) => ({ ...current, pages: reordered }));
      if (nextIndex >= 0) setPageIndex(nextIndex);
      dirtyMetaRef.current = true;
      audio.play('snap');
      scheduleSave();
    },
  });

  const activePage = pageIndex >= 0 ? book.pages[Math.min(pageIndex, book.pages.length - 1)] : undefined;
  const activePictureUrl =
    activePage?.pictureAsset === null || activePage === undefined ? '' : (assetUrls.get(activePage.pictureAsset) ?? '');
  const coverPic = coverAssetId(book);
  const coverUrl = coverPic === null ? '' : (assetUrls.get(coverPic) ?? '');
  const isFullText = activePage !== undefined && withFullText && fullTextPages.has(activePage.id);

  const updateTitle = (value: string): void => {
    setBook((current) => ({ ...current, title: clampTitle(value) }));
    dirtyMetaRef.current = true;
    scheduleSave();
  };

  const updateAuthor = (value: string): void => {
    setBook((current) => ({ ...current, author: clampAuthor(value) }));
    dirtyMetaRef.current = true;
    scheduleSave();
  };

  const updatePageText = (value: string): void => {
    if (activePage === undefined) return;
    const clamped = clampPageText(value);
    setBook((current) => ({
      ...current,
      pages: current.pages.map((page) => (page.id === activePage.id ? { ...page, text: clamped } : page)),
    }));
    dirtyMetaRef.current = true;
    scheduleSave();
  };

  const handlePickPicture = async (pictureId: string): Promise<void> => {
    const targetPage = activePage ?? book.pages[0];
    if (targetPage === undefined) return;
    const read = await pictures.read(pictureId, 'picture');
    if (!read.ok) {
      say(strings.actionFailed);
      return;
    }
    const newAssetId = newPictureId();
    setAssetBytes(newAssetId, read.value);
    dirtyAssetsRef.current.add(newAssetId);
    setBook((current) => ({
      ...current,
      pages: current.pages.map((page) => (page.id === targetPage.id ? { ...page, pictureAsset: newAssetId } : page)),
    }));
    dirtyMetaRef.current = true;
    setOverlay(null);
    audio.play('snap');
    scheduleSave();
  };

  const handleGoPaint = async (): Promise<void> => {
    if (await saveNow()) void navigate({ to: PAINT_STUDIO_PATH });
  };

  const handleClearPicture = (): void => {
    if (activePage === undefined || activePage.pictureAsset === null) return;
    setBook((current) => ({
      ...current,
      pages: current.pages.map((page) => (page.id === activePage.id ? { ...page, pictureAsset: null } : page)),
    }));
    dirtyMetaRef.current = true;
    audio.play('whoosh');
    scheduleSave();
  };

  const handleAddPage = (): void => {
    const after = pageIndex < 0 ? -1 : pageIndex;
    const added = appendBlankPage(book.pages, after, maxPages, newPictureId());
    if (added === null) {
      say(strings.pageLimitReached);
      return;
    }
    setBook((current) => ({ ...current, pages: added.pages }));
    setPageIndex(added.index);
    dirtyMetaRef.current = true;
    audio.play('page-turn');
    say(strings.addPage);
    scheduleSave();
  };

  const handleCopyPage = (): void => {
    if (activePage === undefined) return;
    const sourceBytes =
      activePage.pictureAsset === null ? undefined : assetBytesRef.current.get(activePage.pictureAsset);
    const copiedAssetId = sourceBytes === undefined ? null : newPictureId();
    const copied = duplicatePageAt(book.pages, pageIndex, maxPages, newPictureId(), copiedAssetId);
    if (copied === null) {
      say(strings.pageLimitReached);
      return;
    }
    if (copiedAssetId !== null && sourceBytes !== undefined) {
      setAssetBytes(copiedAssetId, sourceBytes);
      dirtyAssetsRef.current.add(copiedAssetId);
    }
    setBook((current) => ({ ...current, pages: copied.pages }));
    setPageIndex(copied.index);
    dirtyMetaRef.current = true;
    audio.play('snap');
    say(strings.copyPage);
    scheduleSave();
  };

  const handleRemovePage = (): void => {
    if (activePage === undefined) return;
    const removed = removePageAt(book.pages, pageIndex);
    if (removed === null) return;
    setBook((current) => ({ ...current, pages: removed.pages }));
    setPageIndex(removed.index);
    dirtyMetaRef.current = true;
    audio.play('whoosh');
    say(strings.removePage);
    scheduleSave();
  };

  const handleShiftPage = (delta: -1 | 1): void => {
    if (pageIndex < 0) return;
    const moved = movePage(book.pages, pageIndex, pageIndex + delta);
    if (moved.index === pageIndex) return;
    setBook((current) => ({ ...current, pages: moved.pages }));
    setPageIndex(moved.index);
    dirtyMetaRef.current = true;
    audio.play('snap');
    say(delta < 0 ? strings.moveLeft : strings.moveRight);
    scheduleSave();
  };

  const handleNewBook = async (): Promise<void> => {
    if (!(await saveNow())) return;
    clearAssets();
    savedAssetsRef.current.clear();
    dirtyAssetsRef.current.clear();
    dirtyMetaRef.current = false;
    hasSavedRef.current = false;
    bookIdRef.current = null;
    setBookId(null);
    setBook(createEmptyBook(newPictureId()));
    setPageIndex(withText ? COVER_INDEX : 0);
    setFullTextPages(new Set());
    setReading(false);
    setPrintStatus('idle');
    setOverlay(null);
    say(withText ? strings.instruction : strings.instructionYoung);
  };

  const handlePrint = async (): Promise<void> => {
    if (printing) return;
    setPrinting(true);
    setPrintStatus('idle');
    try {
      await saveNow();
      if (!(await requestParentGate('print'))) return;
      const sheets = await renderBookPrintSheets(
        bookRef.current,
        assetBytesRef.current,
        withText,
        t(strings.authorLabel),
      );
      const bridge = getBridge();
      for (const sheet of sheets) {
        const result = await bridge.output.printPicture(sheet);
        if (result === 'cancelled') return;
      }
      setPrintStatus('printed');
      say(strings.printed);
    } catch {
      setPrintStatus('failed');
      say(strings.printFailed);
    } finally {
      setPrinting(false);
    }
  };

  const turnPage = (delta: -1 | 1): void => {
    setPageIndex((curr) => {
      const next = Math.max(minIndex, Math.min(maxIndex, curr + delta));
      if (next !== curr) audio.play('page-turn');
      return next;
    });
  };

  const toggleFullText = (): void => {
    if (activePage === undefined) return;
    setFullTextPages((current) => {
      const next = new Set(current);
      if (next.has(activePage.id)) next.delete(activePage.id);
      else next.add(activePage.id);
      return next;
    });
  };

  if (opening) {
    return (
      <div className='wk-paint-screen wk-book-screen'>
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
    <div
      className='wk-paint-screen wk-book-screen'
      data-ready='true'
      data-compact={compact ? 'true' : undefined}
      data-reading={reading ? 'true' : undefined}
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
              icon={<BookGlyph name='book' />}
              aria-expanded={overlay === 'library'}
              onClick={() => setOverlay(overlay === 'library' ? null : 'library')}
            />
            {!compact && (
              <>
                <IconButton
                  label={t(strings.newBook)}
                  icon={<Glyph name='paper' />}
                  onClick={() => void handleNewBook()}
                />
                <IconButton
                  label={t(strings.printBook)}
                  icon={<Printer aria-hidden='true' className='wk-lucide' />}
                  disabled={printing}
                  onClick={() => void handlePrint()}
                />
              </>
            )}
          </>
        }
        instruction={
          compact ? (
            <>
              <IconButton
                label={t(strings.previousPage)}
                icon={<BookGlyph name='turnBack' />}
                disabled={pageIndex <= minIndex}
                onClick={() => turnPage(-1)}
              />
              <IconButton
                variant='primary'
                className='wk-book-primary-icon'
                label={t(reading ? strings.editBook : strings.readBook)}
                icon={<BookGlyph name={reading ? 'cover' : 'openBook'} />}
                onClick={() => setReading((on) => !on)}
              />
              <IconButton
                label={t(strings.nextPage)}
                icon={<BookGlyph name='turnNext' />}
                disabled={pageIndex >= maxIndex}
                onClick={() => turnPage(1)}
              />
              <IconButton
                label={t(controls.replay)}
                icon={<InterfaceIcon name='replay' />}
                onClick={() => say(withText ? strings.instruction : strings.instructionYoung)}
              />
            </>
          ) : (
            <>
              <StudioButton
                className='wk-book-mode-btn'
                data-variant={reading ? undefined : 'primary'}
                label={t(reading ? strings.editBook : strings.readBook)}
                picture={<BookGlyph name={reading ? 'cover' : 'openBook'} />}
                onClick={() => setReading((on) => !on)}
              />
              <IconButton
                label={t(controls.replay)}
                icon={<InterfaceIcon name='replay' />}
                onClick={() => say(withText ? strings.instruction : strings.instructionYoung)}
              />
            </>
          )
        }
        end={<MuteControl />}
      >
        <ScreenHeading className='wk-paint-sr-only'>{t(strings.title)}</ScreenHeading>
        <div className='wk-book-layout'>
          <div className='wk-book-stage'>
            {!compact && (
              <IconButton
                className='wk-book-turn-btn'
                label={t(strings.previousPage)}
                icon={<BookGlyph name='turnBack' />}
                disabled={pageIndex <= minIndex}
                onClick={() => turnPage(-1)}
              />
            )}

            <article
              className='wk-book-sheet'
              data-kind={pageIndex === COVER_INDEX ? 'cover' : 'page'}
              data-full-text={isFullText ? 'true' : undefined}
            >
              {pageIndex === COVER_INDEX && withText ? (
                <div className='wk-book-cover'>
                  <div className='wk-book-cover-art' data-empty={coverUrl === '' && !reading ? 'true' : undefined}>
                    {coverUrl !== '' ? (
                      <img src={coverUrl} alt={book.title || t(strings.coverPage)} draggable={false} />
                    ) : !reading ? (
                      <button
                        type='button'
                        className='wk-book-pick-empty'
                        aria-label={t(strings.pickPicture)}
                        onClick={() => setOverlay('picker')}
                      >
                        <span className='wk-book-add-badge' aria-hidden='true'>
                          <EmojiPicture id='picture' />
                          <span className='wk-book-add-plus'>
                            <svg className='wk-paint-glyph' viewBox='0 0 24 24' aria-hidden='true' focusable='false'>
                              <path
                                d='M12 5v14M5 12h14'
                                stroke='currentColor'
                                strokeWidth='3.2'
                                strokeLinecap='round'
                              />
                            </svg>
                          </span>
                        </span>
                        <span className='wk-reading-text'>{t(strings.pickPicture)}</span>
                      </button>
                    ) : (
                      <div className='wk-book-cover-empty'>
                        <EmojiPicture id='books' />
                      </div>
                    )}
                  </div>
                  <div className='wk-book-cover-fields'>
                    {reading ? (
                      <>
                        <h2 className='wk-book-cover-title wk-reading-text'>
                          {book.title || t(strings.bookTitlePlaceholder)}
                        </h2>
                        {book.author.trim() !== '' && (
                          <p className='wk-book-cover-author wk-reading-text'>
                            {t(strings.authorLabel)} {book.author}
                          </p>
                        )}
                      </>
                    ) : (
                      <>
                        <label className='wk-book-field'>
                          <span className='wk-book-field-label'>{t(strings.bookTitleLabel)}</span>
                          <input
                            type='text'
                            className='wk-input'
                            value={book.title}
                            maxLength={MAX_BOOK_TITLE_CHARS}
                            placeholder={t(strings.bookTitlePlaceholder)}
                            onChange={(event) => updateTitle(event.target.value)}
                          />
                        </label>
                        <label className='wk-book-field'>
                          <span className='wk-book-field-label'>{t(strings.authorLabel)}</span>
                          <input
                            type='text'
                            className='wk-input'
                            value={book.author}
                            maxLength={MAX_BOOK_AUTHOR_CHARS}
                            placeholder={t(strings.authorPlaceholder)}
                            onChange={(event) => updateAuthor(event.target.value)}
                          />
                        </label>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                activePage !== undefined && (
                  <div className='wk-book-page-inner'>
                    {!isFullText && (
                      <div
                        className='wk-book-picture-slot'
                        data-empty={activePictureUrl === '' && !reading ? 'true' : undefined}
                      >
                        {activePictureUrl !== '' ? (
                          <img
                            src={activePictureUrl}
                            alt={`${t(strings.pageNumber)} ${String(pageIndex + 1)}`}
                            draggable={false}
                          />
                        ) : !reading ? (
                          <button
                            type='button'
                            className='wk-book-pick-empty'
                            aria-label={t(strings.pickPicture)}
                            onClick={() => setOverlay('picker')}
                          >
                            <span className='wk-book-add-badge' aria-hidden='true'>
                              <EmojiPicture id='picture' />
                              <span className='wk-book-add-plus'>
                                <svg
                                  className='wk-paint-glyph'
                                  viewBox='0 0 24 24'
                                  aria-hidden='true'
                                  focusable='false'
                                >
                                  <path
                                    d='M12 5v14M5 12h14'
                                    stroke='currentColor'
                                    strokeWidth='3.2'
                                    strokeLinecap='round'
                                  />
                                </svg>
                              </span>
                            </span>
                            {withText && <span className='wk-reading-text'>{t(strings.pickPicture)}</span>}
                          </button>
                        ) : (
                          <div className='wk-book-cover-empty'>
                            <EmojiPicture id='picture' />
                          </div>
                        )}
                        {!reading && activePictureUrl !== '' && (
                          <div className='wk-book-picture-overlay-actions'>
                            <IconButton
                              label={t(strings.changePicture)}
                              icon={<EmojiPicture id='picture' />}
                              onClick={() => setOverlay('picker')}
                            />
                            <IconButton
                              label={t(strings.removePicture)}
                              icon={<EmojiPicture id='trash-can' />}
                              onClick={handleClearPicture}
                            />
                          </div>
                        )}
                      </div>
                    )}

                    {withText && (
                      <div className='wk-book-text-slot'>
                        {reading ? (
                          activePage.text.trim() !== '' && (
                            <p className='wk-book-read-text wk-reading-text'>{activePage.text}</p>
                          )
                        ) : (
                          <>
                            <div className='wk-book-text-row'>
                              <label className='wk-book-field wk-book-text-field'>
                                <span className='wk-paint-sr-only'>{t(strings.pageWordsLabel)}</span>
                                {withFullText ? (
                                  <textarea
                                    className='wk-input wk-book-textarea'
                                    value={activePage.text}
                                    maxLength={MAX_BOOK_TEXT_CHARS}
                                    rows={isFullText ? 8 : 2}
                                    placeholder={t(strings.pageWordsPlaceholder)}
                                    onChange={(event) => updatePageText(event.target.value)}
                                  />
                                ) : (
                                  <input
                                    type='text'
                                    className='wk-input'
                                    value={activePage.text}
                                    maxLength={MAX_BOOK_TEXT_CHARS}
                                    placeholder={t(strings.pageWordsPlaceholder)}
                                    onChange={(event) => updatePageText(event.target.value)}
                                  />
                                )}
                              </label>
                              {withFullText && (
                                <IconButton
                                  label={t(isFullText ? strings.pictureAndTextToggle : strings.fullTextToggle)}
                                  icon={<BookGlyph name={isFullText ? 'pictureAndText' : 'fullText'} />}
                                  aria-pressed={isFullText}
                                  onClick={toggleFullText}
                                />
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    )}
                    <span className='wk-book-page-badge' aria-hidden='true'>
                      {pageIndex + 1}
                    </span>
                  </div>
                )
              )}
            </article>

            {!compact && (
              <IconButton
                className='wk-book-turn-btn'
                label={t(strings.nextPage)}
                icon={<BookGlyph name='turnNext' />}
                disabled={pageIndex >= maxIndex}
                onClick={() => turnPage(1)}
              />
            )}

            {saveFailed && <output className='wk-paint-problem wk-book-notice'>{t(strings.saveFailed)}</output>}
            {loadFailed && <output className='wk-paint-problem wk-book-notice'>{t(strings.loadFailed)}</output>}
            {printStatus === 'failed' && (
              <output className='wk-paint-problem wk-book-notice'>{t(strings.printFailed)}</output>
            )}
            {printStatus === 'printed' && <output className='wk-book-toast'>{t(strings.printed)}</output>}

            {overlay === 'library' && (
              <WorkLibraryDialog
                kind='book'
                works={works}
                currentId={bookId}
                labels={LIBRARY_LABELS}
                onOpen={(id) => void openBook(id)}
                onNew={compact ? () => void handleNewBook() : undefined}
                onPrint={compact ? () => void handlePrint() : undefined}
                onClose={() => setOverlay(null)}
                say={say}
              />
            )}
            {overlay === 'picker' && (
              <BookPicturePicker
                pictures={pictures}
                title={t(strings.pickPicture)}
                onPick={(pictureId) => void handlePickPicture(pictureId)}
                onGoPaint={() => void handleGoPaint()}
                onClose={() => setOverlay(null)}
                say={say}
              />
            )}
          </div>

          <div className='wk-book-bar'>
            <fieldset className='wk-book-strip' aria-label={t(strings.pagesLabel)}>
              {withText && (
                <button
                  type='button'
                  className='wk-book-page-card'
                  data-selected={pageIndex === COVER_INDEX ? 'true' : undefined}
                  aria-label={t(strings.coverPage)}
                  aria-pressed={pageIndex === COVER_INDEX}
                  onClick={() => setPageIndex(COVER_INDEX)}
                >
                  <BookGlyph name='cover' />
                </button>
              )}
              {book.pages.map((page, index) => {
                const selected = index === pageIndex;
                const url = page.pictureAsset === null ? '' : (assetUrls.get(page.pictureAsset) ?? '');
                const itemProps = carry.item(page.id);
                const targetProps = carry.target(page.id);
                return (
                  <button
                    key={page.id}
                    type='button'
                    className='wk-book-page-card'
                    data-page-index={index}
                    data-selected={selected ? 'true' : undefined}
                    aria-label={`${t(strings.pageNumber)} ${String(index + 1)}`}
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
                    <span className='wk-book-page-card-num' aria-hidden='true'>
                      {index + 1}
                    </span>
                  </button>
                );
              })}
            </fieldset>

            <div className='wk-book-actions'>
              {withText && (
                <>
                  <IconButton
                    label={t(strings.moveLeft)}
                    icon={<BookGlyph name='moveLeft' />}
                    disabled={pageIndex <= 0}
                    onClick={() => handleShiftPage(-1)}
                  />
                  <IconButton
                    label={t(strings.moveRight)}
                    icon={<BookGlyph name='moveRight' />}
                    disabled={pageIndex < 0 || pageIndex >= book.pages.length - 1}
                    onClick={() => handleShiftPage(1)}
                  />
                </>
              )}
              <IconButton
                label={t(strings.addPage)}
                icon={<BookGlyph name='addPage' />}
                disabled={book.pages.length >= maxPages}
                onClick={handleAddPage}
              />
              <IconButton
                label={t(strings.copyPage)}
                icon={<BookGlyph name='copyPage' />}
                disabled={pageIndex < 0 || book.pages.length >= maxPages}
                onClick={handleCopyPage}
              />
              <IconButton
                label={t(strings.removePage)}
                icon={<EmojiPicture id='trash-can' />}
                disabled={pageIndex < 0 || book.pages.length <= 1}
                onClick={handleRemovePage}
              />
            </div>
          </div>
        </div>
      </Screen>
    </div>
  );
}
