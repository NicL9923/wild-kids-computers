import { useNavigate } from '@tanstack/react-router';
import { Printer } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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
import { MAX_BOOK_AUTHOR_CHARS, MAX_BOOK_TEXT_CHARS, MAX_BOOK_TITLE_CHARS } from '../../../core/storage/works.ts';
import { t, type SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { strings as controls } from '../../../core/strings/shared/controls.ts';
import { getBridge } from '../../../platform/getBridge.ts';
import { useBoundedPictures, useBoundedWorks } from '../boundedPictures.ts';
import { WorkLibraryDialog, type WorkLibraryLabels } from '../gallery/WorkLibraryDialog.tsx';
import { OrderMoveButton, OrderStrip, useOrderStrip } from '../OrderStrip.tsx';
import { useRequestParentGate } from '../parentGate.ts';
import { PAINT_STUDIO_PATH } from '../paths.ts';
import { strings as paintStrings } from '../strings.ts';
import { EmojiPicture, Glyph, StudioButton } from '../studio/controls.tsx';
import { useCompactPhone } from '../studio/useCompactPhone.ts';
import { useAssetUrls, useWorkDraft } from '../works/useWorkDraft.ts';
import type { WorkDraftAdapter } from '../works/workDraftController.ts';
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
  defaultPromptIndexForPage,
  duplicatePageAt,
  hasBookContent,
  maxPagesFor,
  nextPromptIndex,
  removePageAt,
  reorderPageById,
  serializeBookData,
  type BookDraft,
} from './bookModel.ts';
import { BookPicturePicker } from './BookPicturePicker.tsx';
import { renderBookPrintSheets, renderBookThumbnail } from './bookPrint.ts';
import { usePendingBookPage } from './scenes/usePendingBookPage.ts';
import { strings } from './strings.ts';

type Overlay = 'library' | 'picker' | null;

const COVER_INDEX = -1;
const LOAD_FAILED_MESSAGE = [strings.loadFailed] as const;
const STORY_PROMPT_HANDLES = [
  strings.storyPromptWho,
  strings.storyPromptWhere,
  strings.storyPromptProblem,
  strings.storyPromptNextStep,
  strings.storyPromptEnding,
] as const;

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

  const say = useCallback((handle: SpokenHandle) => void audio.speak(handle), [audio]);

  const adapter = useMemo<WorkDraftAdapter<'book', BookDraft>>(
    () => ({
      kind: 'book',
      createEmpty: () => createEmptyBook(newPictureId()),
      hasContent: hasBookContent,
      liveAssets: (data) => data.pages.flatMap((page) => (page.pictureAsset === null ? [] : [page.pictureAsset])),
      fromLoaded: (parsed, assets) => {
        if (parsed.pages.length === 0) throw new Error('Empty book');
        // Keep hidden band fields (title, author, page text, pages over limit) intact.
        return {
          data: {
            title: parsed.title,
            author: parsed.author,
            pages: parsed.pages.map((page) => ({
              id: page.id,
              pictureAsset: page.pictureAsset,
              text: page.text,
            })),
          },
          assets,
        };
      },
      prepareSave: async ({ data, assets, putAssetIds }) => {
        const putAssets: Record<string, Uint8Array> = {};
        for (const assetId of putAssetIds) {
          const bytes = assets.get(assetId);
          if (bytes === undefined) throw new Error(`Missing book picture ${assetId}`);
          putAssets[assetId] = bytes;
        }
        const thumbnail = await renderBookThumbnail(data, assets, withText);
        const manifest = serializeBookData(data);
        return { data: manifest, thumbnail, putAssets };
      },
    }),
    [withText],
  );

  const { controller, draft } = useWorkDraft({
    works,
    adapter,
    scope,
    initialId: initialBookId,
    onSaveFailed: useCallback(() => say(strings.saveFailed), [say]),
  });

  const assetUrls = useAssetUrls(draft.status === 'ready' ? draft.assets : null);
  // Cover is -1 for bands 6-12; ages 3-5 start straight on page 0 (pictures only).
  const [pageIndex, setPageIndex] = useState<number>(withText ? COVER_INDEX : 0);
  const [reading, setReading] = useState(false);
  const [fullTextPages, setFullTextPages] = useState<ReadonlySet<string>>(new Set());
  const [promptOpen, setPromptOpen] = useState(false);
  const [promptOffset, setPromptOffset] = useState(0);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [printing, setPrinting] = useState(false);
  const [printStatus, setPrintStatus] = useState<'idle' | 'printed' | 'failed'>('idle');
  const [carryHolds, setCarryHolds] = useState(0);

  const bookRef = useRef<BookDraft | null>(draft.status === 'ready' ? draft.data : null);
  const readyTokenRef = useRef<number | null>(null);
  const lastResetTokenRef = useRef<number | null>(draft.status === 'ready' ? draft.token : null);
  const pickerSeqRef = useRef(0);
  const mountedRef = useRef(true);

  const changeOverlay = useCallback((next: Overlay) => {
    if (next !== 'picker') pickerSeqRef.current += 1;
    setOverlay(next);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      pickerSeqRef.current += 1;
    };
  }, []);

  useLayoutEffect(() => {
    bookRef.current = draft.status === 'ready' ? draft.data : null;
    readyTokenRef.current = draft.status === 'ready' ? draft.token : null;
  });

  useEffect(() => {
    scopeLifetime.open();
    return () => {
      scopeLifetime.close();
    };
  }, [scopeLifetime]);

  // Reset per-book view state whenever a different draft becomes ready.
  useEffect(() => {
    if (draft.status !== 'ready' || lastResetTokenRef.current === draft.token) return;
    lastResetTokenRef.current = draft.token;
    setPageIndex(withText ? COVER_INDEX : 0);
    setReading(false);
    setFullTextPages(new Set());
    setPromptOpen(false);
    setPromptOffset(0);
    setPrintStatus('idle');
  }, [draft.status, draft.token, withText]);

  // Speak instructions once on initial new-book entry.
  useEffect(() => {
    if (initialBookId !== null) return undefined;
    const cancel = scope.setTimeout(() => {
      say(withText ? strings.instruction : strings.instructionYoung);
    }, 0);
    return cancel;
  }, [initialBookId, withText, say, scope]);

  const minIndex = withText ? COVER_INDEX : 0;
  const maxIndex = draft.status === 'ready' ? draft.data.pages.length - 1 : 0;
  const carryActiveRef = useRef(false);
  useEffect(() => {
    if (!reading) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || carryActiveRef.current) return;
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

  const orderStrip = useOrderStrip({
    kit: carryKit,
    onSelect: (id) => {
      const current = bookRef.current;
      if (current === null) return;
      const index = current.pages.findIndex((page) => page.id === id);
      if (index >= 0) setPageIndex(index);
    },
    onReorder: (sourceId, targetId) => {
      const current = bookRef.current;
      if (current === null) return;
      const reordered = reorderPageById(current.pages, sourceId, targetId);
      const nextIndex = reordered.findIndex((page) => page.id === sourceId);
      if (controller.edit((book) => ({ ...book, pages: reorderPageById(book.pages, sourceId, targetId) }))) {
        if (nextIndex >= 0) setPageIndex(nextIndex);
        audio.play('snap');
      }
    },
    say,
  });

  useLayoutEffect(() => {
    carryActiveRef.current = orderStrip.carry.carried !== null;
  }, [orderStrip.carry.carried]);

  const onPendingSnap = useCallback(() => audio.play('snap'), [audio]);
  usePendingBookPage({ draft, controller, maxPages, setPageIndex, say, onSnap: onPendingSnap });

  const handleBack = (): void => {
    void controller.leaveDraft(() => navigate({ to: PAINT_STUDIO_PATH }));
  };

  const handleNewBook = async (): Promise<void> => {
    const started = await controller.newWork();
    if (!started) return;
    changeOverlay(null);
    say(withText ? strings.instruction : strings.instructionYoung);
  };

  const handleOpenBook = async (id: string): Promise<void> => {
    changeOverlay(null);
    await controller.openWork(id);
  };

  if (draft.status === 'loading') {
    return (
      <div className='wk-paint-screen wk-book-screen'>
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
            <IconButton label={t(strings.newBook)} icon={<Glyph name='paper' />} onClick={() => void handleNewBook()} />
          </>
        }
      />
    );
  }

  const bookId = draft.id;
  const book = draft.data;
  const saveFailed = draft.saveFailed;
  const deleting = draft.deleting;
  const activePage = pageIndex >= 0 ? book.pages[Math.min(pageIndex, book.pages.length - 1)] : undefined;
  const activePictureUrl =
    activePage?.pictureAsset === null || activePage === undefined ? '' : (assetUrls.get(activePage.pictureAsset) ?? '');
  const coverPic = coverAssetId(book);
  const coverUrl = coverPic === null ? '' : (assetUrls.get(coverPic) ?? '');
  const isFullText = activePage !== undefined && withFullText && fullTextPages.has(activePage.id);

  const updateTitle = (value: string): void => {
    controller.edit((current) => ({ ...current, title: clampTitle(value) }));
  };

  const updateAuthor = (value: string): void => {
    controller.edit((current) => ({ ...current, author: clampAuthor(value) }));
  };

  const updatePageText = (value: string): void => {
    if (activePage === undefined) return;
    const clamped = clampPageText(value);
    const targetId = activePage.id;
    controller.edit((current) => ({
      ...current,
      pages: current.pages.map((page) => (page.id === targetId ? { ...page, text: clamped } : page)),
    }));
  };

  const handlePickPicture = async (pictureId: string): Promise<void> => {
    const targetPage = activePage ?? book.pages[0];
    if (targetPage === undefined || deleting) return;
    const expectedToken = draft.token;
    const myPick = ++pickerSeqRef.current;
    const read = await pictures.read(pictureId, 'picture');
    if (pickerSeqRef.current !== myPick || readyTokenRef.current !== expectedToken) return;
    if (!read.ok) {
      say(strings.actionFailed);
      return;
    }
    const newAssetId = newPictureId();
    const applied = controller.edit(
      (current) => ({
        ...current,
        pages: current.pages.map((page) => (page.id === targetPage.id ? { ...page, pictureAsset: newAssetId } : page)),
      }),
      { putAssets: { [newAssetId]: read.value }, expectedToken },
    );
    if (!applied) return;
    pickerSeqRef.current += 1;
    setOverlay(null);
    audio.play('snap');
  };

  const handlePickBytes = (png: Uint8Array): void => {
    const targetPage = activePage ?? book.pages[0];
    if (targetPage === undefined || deleting) return;
    const newAssetId = newPictureId();
    const applied = controller.edit(
      (current) => ({
        ...current,
        pages: current.pages.map((page) => (page.id === targetPage.id ? { ...page, pictureAsset: newAssetId } : page)),
      }),
      { putAssets: { [newAssetId]: png }, expectedToken: draft.token },
    );
    if (!applied) return;
    pickerSeqRef.current += 1;
    setOverlay(null);
    audio.play('snap');
  };

  const handleGoPaint = async (): Promise<void> => {
    await controller.leaveDraft(() => navigate({ to: PAINT_STUDIO_PATH }));
  };

  const handleClearPicture = (): void => {
    if (activePage === undefined || activePage.pictureAsset === null) return;
    const targetId = activePage.id;
    if (
      controller.edit((current) => ({
        ...current,
        pages: current.pages.map((page) => (page.id === targetId ? { ...page, pictureAsset: null } : page)),
      }))
    ) {
      audio.play('whoosh');
    }
  };

  const handleAddPage = (): void => {
    const after = pageIndex < 0 ? -1 : pageIndex;
    const added = appendBlankPage(book.pages, after, maxPages, newPictureId());
    if (added === null) {
      say(strings.pageLimitReached);
      return;
    }
    if (controller.edit((current) => ({ ...current, pages: added.pages }))) {
      setPageIndex(added.index);
      audio.play('page-turn');
      say(strings.addPage);
    }
  };

  const handleCopyPage = (): void => {
    if (activePage === undefined) return;
    const sourceBytes = activePage.pictureAsset === null ? undefined : draft.assets.get(activePage.pictureAsset);
    const copiedAssetId = sourceBytes === undefined ? null : newPictureId();
    const copied = duplicatePageAt(book.pages, pageIndex, maxPages, newPictureId(), copiedAssetId);
    if (copied === null) {
      say(strings.pageLimitReached);
      return;
    }
    const putAssets =
      copiedAssetId !== null && sourceBytes !== undefined ? { [copiedAssetId]: sourceBytes } : undefined;
    if (controller.edit((current) => ({ ...current, pages: copied.pages }), { putAssets })) {
      setPageIndex(copied.index);
      audio.play('snap');
      say(strings.copyPage);
    }
  };

  const handleRemovePage = (): void => {
    if (activePage === undefined) return;
    const removed = removePageAt(book.pages, pageIndex);
    if (removed === null) return;
    if (controller.edit((current) => ({ ...current, pages: removed.pages }))) {
      setPageIndex(removed.index);
      audio.play('whoosh');
      say(strings.removePage);
    }
  };

  const handlePrint = async (): Promise<void> => {
    if (printing) return;
    const expectedToken = draft.token;
    const printFullText = withFullText ? new Set(fullTextPages) : undefined;
    setPrinting(true);
    setPrintStatus('idle');
    try {
      const saved = await controller.leaveDraft(async () => {
        if (!(await requestParentGate('print'))) return;
        const latest = controller.snapshot;
        if (!mountedRef.current || latest.status !== 'ready' || latest.token !== expectedToken) return;
        const sheets = await renderBookPrintSheets(
          latest.data,
          latest.assets,
          withText,
          t(strings.authorLabel),
          printFullText,
          withText,
        );
        if (!mountedRef.current) return;
        const bridge = getBridge();
        for (const sheet of sheets) {
          const result = await bridge.output.printPicture(sheet);
          if (result === 'cancelled' || !mountedRef.current) return;
        }
        setPrintStatus('printed');
        say(strings.printed);
      });
      if (!saved) return;
    } catch {
      if (mountedRef.current) {
        setPrintStatus('failed');
        say(strings.printFailed);
      }
    } finally {
      if (mountedRef.current) setPrinting(false);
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
            <IconButton label={t(controls.goBack)} icon={<InterfaceIcon name='exit' />} onClick={handleBack} />
            <IconButton
              label={t(strings.library)}
              icon={<BookGlyph name='book' />}
              aria-expanded={overlay === 'library'}
              onClick={() => changeOverlay(overlay === 'library' ? null : 'library')}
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
                  say(withText ? strings.instruction : strings.instructionYoung);
                }}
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
                  say(withText ? strings.instruction : strings.instructionYoung);
                }}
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
                        disabled={deleting}
                        onClick={() => changeOverlay('picker')}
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
                            disabled={deleting}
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
                            disabled={deleting}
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
                            disabled={deleting}
                            onClick={() => changeOverlay('picker')}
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
                              disabled={deleting}
                              onClick={() => changeOverlay('picker')}
                            />
                            <IconButton
                              label={t(strings.removePicture)}
                              icon={<EmojiPicture id='trash-can' />}
                              disabled={deleting}
                              onClick={handleClearPicture}
                            />
                          </div>
                        )}
                      </div>
                    )}

                    {withText && (
                      <div className='wk-book-text-slot'>
                        <span className='wk-book-page-badge' aria-hidden='true'>
                          {pageIndex + 1}
                        </span>
                        {reading ? (
                          activePage.text.trim() !== '' && (
                            <p className='wk-book-read-text wk-reading-text'>{activePage.text}</p>
                          )
                        ) : (
                          <div className='wk-book-text-column'>
                            {promptOpen && (
                              <div className='wk-book-prompt-bar' data-book-prompt-bar>
                                <button
                                  type='button'
                                  className='wk-book-prompt-hear'
                                  data-book-prompt='hear'
                                  onClick={() => {
                                    const index =
                                      (defaultPromptIndexForPage(pageIndex, book.pages.length) + promptOffset) %
                                      STORY_PROMPT_HANDLES.length;
                                    const handle = STORY_PROMPT_HANDLES[index] ?? strings.storyPromptWho;
                                    say(handle);
                                  }}
                                >
                                  <EmojiPicture id='speaker' />
                                  <span>
                                    {t(
                                      STORY_PROMPT_HANDLES[
                                        (defaultPromptIndexForPage(pageIndex, book.pages.length) + promptOffset) %
                                          STORY_PROMPT_HANDLES.length
                                      ] ?? strings.storyPromptWho,
                                    )}
                                  </span>
                                </button>
                                <button
                                  type='button'
                                  className='wk-book-prompt-btn'
                                  data-book-prompt='next'
                                  onClick={() => {
                                    const base = defaultPromptIndexForPage(pageIndex, book.pages.length);
                                    const nextOffset = nextPromptIndex(promptOffset);
                                    setPromptOffset(nextOffset);
                                    const handle =
                                      STORY_PROMPT_HANDLES[(base + nextOffset) % STORY_PROMPT_HANDLES.length] ??
                                      strings.storyPromptWho;
                                    say(handle);
                                  }}
                                >
                                  {t(strings.storyPromptNext)}
                                </button>
                                <button
                                  type='button'
                                  className='wk-book-prompt-btn'
                                  data-book-prompt='hide'
                                  onClick={() => setPromptOpen(false)}
                                >
                                  {t(strings.storyPromptHide)}
                                </button>
                              </div>
                            )}
                            <div className='wk-book-text-row'>
                              <label className='wk-book-field wk-book-text-field'>
                                <span className='wk-paint-sr-only'>{t(strings.pageWordsLabel)}</span>
                                {withFullText ? (
                                  <textarea
                                    className='wk-input wk-book-textarea'
                                    value={activePage.text}
                                    maxLength={MAX_BOOK_TEXT_CHARS}
                                    rows={isFullText ? 8 : 2}
                                    disabled={deleting}
                                    placeholder={t(strings.pageWordsPlaceholder)}
                                    onChange={(event) => updatePageText(event.target.value)}
                                  />
                                ) : (
                                  <input
                                    type='text'
                                    className='wk-input'
                                    value={activePage.text}
                                    maxLength={MAX_BOOK_TEXT_CHARS}
                                    disabled={deleting}
                                    placeholder={t(strings.pageWordsPlaceholder)}
                                    onChange={(event) => updatePageText(event.target.value)}
                                  />
                                )}
                              </label>
                              <IconButton
                                label={t(strings.storyPromptToggle)}
                                icon={<EmojiPicture id='light-bulb' />}
                                aria-pressed={promptOpen}
                                data-book-prompt='toggle'
                                onClick={() => {
                                  if (promptOpen) {
                                    setPromptOpen(false);
                                    return;
                                  }
                                  setPromptOpen(true);
                                  setPromptOffset(0);
                                  const handle =
                                    STORY_PROMPT_HANDLES[defaultPromptIndexForPage(pageIndex, book.pages.length)] ??
                                    strings.storyPromptWho;
                                  say(handle);
                                }}
                              />
                              {withFullText && (
                                <IconButton
                                  label={t(isFullText ? strings.pictureAndTextToggle : strings.fullTextToggle)}
                                  icon={<BookGlyph name={isFullText ? 'pictureAndText' : 'fullText'} />}
                                  aria-pressed={isFullText}
                                  onClick={toggleFullText}
                                />
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                    {!withText && (
                      <span className='wk-book-page-badge wk-book-page-badge-corner' aria-hidden='true'>
                        {pageIndex + 1}
                      </span>
                    )}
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

            {deleting && <output className='wk-paint-problem wk-book-notice'>{t(paintStrings.movingToTrash)}</output>}
            {!deleting && saveFailed && (
              <output className='wk-paint-problem wk-book-notice'>{t(strings.saveFailed)}</output>
            )}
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
                onOpen={(id) => void handleOpenBook(id)}
                onCopy={(id, destId) => controller.copyWork(id, destId)}
                onTrash={(id, deletionId) => controller.trashWork(id, deletionId)}
                onRestore={(id) => controller.restoreWork(id)}
                onNew={compact ? () => void handleNewBook() : undefined}
                onPrint={compact ? () => void handlePrint() : undefined}
                onClose={() => changeOverlay(null)}
                say={say}
              />
            )}
            {overlay === 'picker' && (
              <BookPicturePicker
                pictures={pictures}
                works={works}
                title={t(strings.pickPicture)}
                onPick={(pictureId) => void handlePickPicture(pictureId)}
                onPickBytes={handlePickBytes}
                onGoPaint={() => void handleGoPaint()}
                onBeforeLeave={async () => {
                  await controller.leaveDraft(() => undefined);
                }}
                onClose={() => changeOverlay(null)}
                say={say}
              />
            )}
          </div>

          <div className='wk-book-bar'>
            <OrderStrip
              className='wk-book-strip'
              cardClassName='wk-book-page-card'
              cardDataAttr='data-page-index'
              ariaLabel={t(strings.pagesLabel)}
              controller={orderStrip}
              leading={
                withText ? (
                  <button
                    type='button'
                    className='wk-book-page-card'
                    data-selected={pageIndex === COVER_INDEX ? 'true' : undefined}
                    aria-label={t(strings.coverPage)}
                    aria-pressed={pageIndex === COVER_INDEX}
                    onClick={() => {
                      orderStrip.carry.cancel();
                      setPageIndex(COVER_INDEX);
                    }}
                  >
                    <BookGlyph name='cover' />
                  </button>
                ) : undefined
              }
              items={book.pages.map((page, index) => {
                const url = page.pictureAsset === null ? '' : (assetUrls.get(page.pictureAsset) ?? '');
                return {
                  id: page.id,
                  label: `${t(strings.pageNumber)} ${String(index + 1)}`,
                  selected: index === pageIndex,
                  content: (
                    <>
                      {url !== '' ? <img src={url} alt='' draggable={false} /> : null}
                      <span className='wk-book-page-card-num' aria-hidden='true'>
                        {index + 1}
                      </span>
                    </>
                  ),
                };
              })}
            />

            <div className='wk-book-actions'>
              <IconButton
                label={t(strings.addPage)}
                icon={<BookGlyph name='addPage' />}
                disabled={deleting || book.pages.length >= maxPages}
                onClick={handleAddPage}
              />
              <OrderMoveButton
                activeId={pageIndex >= 0 ? (activePage?.id ?? null) : null}
                disabled={deleting || book.pages.length <= 1}
                controller={orderStrip}
              />
              <IconButton
                label={t(strings.copyPage)}
                icon={<BookGlyph name='copyPage' />}
                disabled={deleting || pageIndex < 0 || book.pages.length >= maxPages}
                onClick={handleCopyPage}
              />
              <IconButton
                label={t(strings.removePage)}
                icon={<EmojiPicture id='trash-can' />}
                disabled={deleting || pageIndex < 0 || book.pages.length <= 1}
                onClick={handleRemovePage}
              />
            </div>
          </div>
        </div>
      </Screen>
    </div>
  );
}
