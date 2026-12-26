// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HOME_PATH } from '../../../app/paths.ts';
import { renderShell, savedProfiles } from '../../../app/testing/shellHarness.tsx';
import { strings as appShellStrings } from '../../../app/shell/strings.ts';
import { DOCUMENT_HEIGHT, DOCUMENT_WIDTH, PAPER } from '../../../core/paint/document.ts';
import { createSurface } from '../../../core/paint/surface.ts';
import { BridgeError, type SaveWorkInput } from '../../../core/platform/bridge.ts';
import { parseWorkData } from '../../../core/storage/works.ts';
import { strings as bookStrings } from '../book/strings.ts';
import { strings as movieStrings } from '../moving/strings.ts';
import { PAINT_BOOK_PATH, PAINT_MOVING_PICTURES_PATH, PAINT_STICKERS_PATH } from '../paths.ts';
import { strings as stickerStrings } from '../stickers/strings.ts';

interface Deferred<T> {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const thumbBytes = new Uint8Array([...PNG_SIG, 1, 2, 3, 4]);
const frameBytes = new Uint8Array([...PNG_SIG, 5, 6, 7, 8]);
const child = { id: 'fox-kid', avatarId: 'fox', colorId: 'sky', band: 'band-6-8' } as const;
const youngChild = { id: 'tiny-kid', avatarId: 'fox', colorId: 'sky', band: 'band-3-5' } as const;

let holdThumb: Deferred<Uint8Array> | null = null;
let thumbStarted: Deferred<void> | null = null;

vi.mock('../book/bookPrint.ts', () => ({
  renderBookThumbnail: vi.fn<() => Promise<Uint8Array>>(async () => {
    if (holdThumb !== null) {
      thumbStarted?.resolve();
      return holdThumb.promise;
    }
    return thumbBytes;
  }),
  renderBookPrintSheets: vi.fn<() => Promise<Uint8Array[]>>(async () => [thumbBytes]),
}));

vi.mock('../stickers/sceneRender.ts', () => ({
  PRESET_BACKGROUND_URLS: { meadow: 'data:image/svg+xml,<svg/>', pond: 'data:image/svg+xml,<svg/>' },
  renderSceneThumbnail: vi.fn<() => Promise<Uint8Array>>(async () => {
    if (holdThumb !== null) {
      thumbStarted?.resolve();
      return holdThumb.promise;
    }
    return thumbBytes;
  }),
  renderScenePixels: vi.fn<() => Promise<{ width: number; height: number; data: Uint8ClampedArray }>>(async () => ({
    width: DOCUMENT_WIDTH,
    height: DOCUMENT_HEIGHT,
    data: new Uint8ClampedArray(DOCUMENT_WIDTH * DOCUMENT_HEIGHT * 4),
  })),
}));

vi.mock('../studio/pictureFile.ts', () => ({
  encodePicture: vi.fn<() => Promise<{ png: Uint8Array; thumbnail: Uint8Array }>>(async () => {
    if (holdThumb !== null) {
      thumbStarted?.resolve();
      return { png: frameBytes, thumbnail: await holdThumb.promise };
    }
    return { png: frameBytes, thumbnail: thumbBytes };
  }),
  decodePicture: vi.fn<() => Promise<{ picture: ReturnType<typeof createSurface>; pageId: null }>>(async () => ({
    picture: createSurface(DOCUMENT_WIDTH, DOCUMENT_HEIGHT, PAPER),
    pageId: null,
  })),
}));

beforeEach(() => {
  holdThumb = null;
  thumbStarted = null;
  vi.stubGlobal('scrollTo', vi.fn());
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:test', revokeObjectURL: () => undefined }));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function startShell(profile: typeof child | typeof youngChild = child) {
  const shell = await renderShell(HOME_PATH, {
    documents: savedProfiles([profile], profile.id),
    now: () => 101,
  });
  const navigate = (to: string, search?: Record<string, string>) =>
    act(() => shell.router.navigate({ to, ...(search === undefined ? {} : { search }) }));
  return { shell, works: shell.fake.bridge.works, navigate, profile };
}

function titleInputValue(): string {
  return screen.getByPlaceholderText<HTMLInputElement>(bookStrings.bookTitlePlaceholder.text).value;
}

describe('saved work editors wired to WorkDraftController', { timeout: 20_000 }, () => {
  it('Make a book: waits for A to flush before opening B, handles failed first load, and keeps hidden band-3-5 text', async () => {
    const { works, navigate } = await startShell();
    await works.save(child.id, 'book', {
      id: 'book-a',
      data: JSON.stringify({
        version: 1,
        kind: 'book',
        title: 'Book A',
        author: 'Sam',
        pages: [{ id: 'p1', pictureAsset: null, text: 'Alpha' }],
      }),
      thumbnail: thumbBytes,
    });
    await works.save(child.id, 'book', {
      id: 'book-b',
      data: JSON.stringify({
        version: 1,
        kind: 'book',
        title: 'Book B',
        author: 'Ada',
        pages: [{ id: 'p1', pictureAsset: null, text: 'Beta' }],
      }),
      thumbnail: thumbBytes,
    });

    await navigate(PAINT_BOOK_PATH, { book: 'book-a' });
    await waitFor(() => expect(titleInputValue()).toBe('Book A'));

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    holdThumb = deferred<Uint8Array>();
    thumbStarted = deferred<void>();

    fireEvent.change(screen.getByPlaceholderText(bookStrings.bookTitlePlaceholder.text), {
      target: { value: 'Book A edited' },
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1600);
    });
    await thumbStarted.promise;
    vi.useRealTimers();

    fireEvent.click(screen.getByRole('button', { name: bookStrings.library.text }));
    const cardB = await waitFor(() => {
      const el = document.querySelector<HTMLElement>('.wk-paint-card[data-work-id="book-b"] button');
      if (el === null) throw new Error('waiting for book-b card');
      return el;
    });
    fireEvent.click(cardB);

    // Must still be on A while A's save is held.
    expect(titleInputValue()).toBe('Book A edited');

    holdThumb.resolve(thumbBytes);
    holdThumb = null;
    await waitFor(() => expect(titleInputValue()).toBe('Book B'));

    fireEvent.change(screen.getByPlaceholderText(bookStrings.bookTitlePlaceholder.text), {
      target: { value: 'Book B edited' },
    });
    await navigate(HOME_PATH);

    const savedA = parseWorkData('book', await works.readData(child.id, 'book', 'book-a'));
    const savedB = parseWorkData('book', await works.readData(child.id, 'book', 'book-b'));
    expect(savedA.ok && savedA.value.title).toBe('Book A edited');
    expect(savedB.ok && savedB.value.title).toBe('Book B edited');

    // Failed first load shows Try again + New and never binds the failed id.
    const spy = vi.spyOn(works, 'readData').mockRejectedValueOnce(new BridgeError('io', 'boom'));
    await navigate(PAINT_BOOK_PATH, { book: 'book-a' });
    await waitFor(() => expect(screen.getByRole('heading', { name: bookStrings.loadFailed.text })).not.toBeNull());
    expect(screen.getByRole('button', { name: appShellStrings.tryAgain.text })).not.toBeNull();
    expect(screen.getByRole('button', { name: bookStrings.newBook.text })).not.toBeNull();
    spy.mockRestore();

    fireEvent.click(screen.getByRole('button', { name: appShellStrings.tryAgain.text }));
    await waitFor(() => expect(titleInputValue()).toBe('Book A edited'));

    // Finding 5: band-3-5 hides text controls but preserves title, author, and words on save.
    cleanup();
    const young = await startShell(youngChild);
    await young.works.save(youngChild.id, 'book', {
      id: 'story-book',
      data: JSON.stringify({
        version: 1,
        kind: 'book',
        title: 'Secret Title',
        author: 'Older Sis',
        pages: [{ id: 'p1', pictureAsset: null, text: 'Once upon a time.' }],
      }),
      thumbnail: thumbBytes,
    });
    await young.navigate(PAINT_BOOK_PATH, { book: 'story-book' });
    await waitFor(() => expect(document.querySelector('.wk-book-screen[data-ready="true"]')).not.toBeNull());
    expect(document.querySelectorAll('input, textarea')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: bookStrings.addPage.text }));
    await young.navigate(HOME_PATH);
    const preserved = parseWorkData('book', await young.works.readData(youngChild.id, 'book', 'story-book'));
    expect(preserved.ok && preserved.value.title).toBe('Secret Title');
    expect(preserved.ok && preserved.value.author).toBe('Older Sis');
    expect(preserved.ok && preserved.value.pages[0]?.text).toBe('Once upon a time.');
    expect(preserved.ok && preserved.value.pages.length).toBe(2);
  });

  it('Moving pictures: waits for A to flush before opening B and handles failed first load', async () => {
    const { works, navigate } = await startShell();
    await works.save(child.id, 'movie', {
      id: 'movie-a',
      data: JSON.stringify({ version: 1, kind: 'movie', speed: 'slow', frames: ['fa1'] }),
      thumbnail: thumbBytes,
      putAssets: { fa1: frameBytes },
    });
    await works.save(child.id, 'movie', {
      id: 'movie-b',
      data: JSON.stringify({ version: 1, kind: 'movie', speed: 'fast', frames: ['fb1'] }),
      thumbnail: thumbBytes,
      putAssets: { fb1: frameBytes },
    });

    await navigate(PAINT_MOVING_PICTURES_PATH, { movie: 'movie-a' });
    await waitFor(() => expect(document.querySelector('.wk-moving-screen[data-ready="true"]')).not.toBeNull());

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    holdThumb = deferred<Uint8Array>();
    thumbStarted = deferred<void>();
    fireEvent.click(screen.getByRole('button', { name: movieStrings['speed-medium'].text }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1600);
    });
    await thumbStarted.promise;
    vi.useRealTimers();

    fireEvent.click(screen.getByRole('button', { name: movieStrings.library.text }));
    const cardB = await waitFor(() => {
      const el = document.querySelector<HTMLElement>('.wk-paint-card[data-movie="movie-b"] button');
      if (el === null) throw new Error('waiting for movie-b card');
      return el;
    });
    fireEvent.click(cardB);

    // Still showing movie-a's speed while save A is held.
    expect(screen.getByRole('button', { name: movieStrings['speed-medium'].text }).getAttribute('aria-pressed')).toBe(
      'true',
    );

    holdThumb.resolve(thumbBytes);
    holdThumb = null;
    await waitFor(() =>
      expect(screen.getByRole('button', { name: movieStrings['speed-fast'].text }).getAttribute('aria-pressed')).toBe(
        'true',
      ),
    );

    fireEvent.click(screen.getByRole('button', { name: movieStrings['speed-slow'].text }));
    await navigate(HOME_PATH);
    const savedA = parseWorkData('movie', await works.readData(child.id, 'movie', 'movie-a'));
    const savedB = parseWorkData('movie', await works.readData(child.id, 'movie', 'movie-b'));
    expect(savedA.ok && savedA.value.speed).toBe('medium');
    expect(savedB.ok && savedB.value.speed).toBe('slow');

    // Failed first load shows Try again + New.
    const spy = vi.spyOn(works, 'readAsset').mockRejectedValueOnce(new BridgeError('io', 'missing frame'));
    await navigate(PAINT_MOVING_PICTURES_PATH, { movie: 'movie-a' });
    await waitFor(() => expect(screen.getByRole('heading', { name: movieStrings.loadFailed.text })).not.toBeNull());
    expect(screen.getByRole('button', { name: appShellStrings.tryAgain.text })).not.toBeNull();
    expect(screen.getByRole('button', { name: movieStrings.newMovie.text })).not.toBeNull();
    spy.mockRestore();
  });

  it('Sticker scenes: waits for A to flush before opening B and fails load when background asset is missing', async () => {
    const { works, navigate } = await startShell();
    const saveInputA: SaveWorkInput = {
      id: 'scene-a',
      data: JSON.stringify({
        version: 1,
        kind: 'sticker-scene',
        background: { kind: 'preset', id: 'meadow' },
        stickers: [],
      }),
      thumbnail: thumbBytes,
    };
    await works.save(child.id, 'sticker-scene', saveInputA);
    await works.save(child.id, 'sticker-scene', {
      id: 'scene-b',
      data: JSON.stringify({
        version: 1,
        kind: 'sticker-scene',
        background: { kind: 'picture', assetId: 'bg-1' },
        stickers: [],
      }),
      thumbnail: thumbBytes,
      putAssets: { 'bg-1': frameBytes },
    });

    await navigate(PAINT_STICKERS_PATH, { scene: 'scene-a' });
    await waitFor(() => expect(document.querySelector('.wk-sticker-screen[data-ready="true"]')).not.toBeNull());

    fireEvent.click(screen.getByRole('button', { name: stickerStrings.backgrounds.text }));
    const pondButton = await screen.findByRole('button', { name: stickerStrings['bg-pond'].text });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    holdThumb = deferred<Uint8Array>();
    thumbStarted = deferred<void>();
    fireEvent.click(pondButton);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1600);
    });
    await thumbStarted.promise;
    vi.useRealTimers();

    fireEvent.click(screen.getByRole('button', { name: stickerStrings.library.text }));
    const cardB = await waitFor(() => {
      const el = document.querySelector<HTMLElement>('.wk-paint-card[data-work-id="scene-b"] button');
      if (el === null) throw new Error('waiting for scene-b card');
      return el;
    });
    fireEvent.click(cardB);

    // Still on scene-a (pond) while save A is held.
    expect(document.querySelector('.wk-sticker-stage')?.getAttribute('data-scene-bg')).toBe('pond');

    holdThumb.resolve(thumbBytes);
    holdThumb = null;
    await waitFor(() =>
      expect(document.querySelector('.wk-sticker-stage')?.getAttribute('data-scene-bg')).toBe('picture'),
    );

    fireEvent.click(screen.getByRole('button', { name: stickerStrings.backgrounds.text }));
    fireEvent.click(await screen.findByRole('button', { name: stickerStrings['bg-meadow'].text }));
    await navigate(HOME_PATH);
    const savedA = parseWorkData('sticker-scene', await works.readData(child.id, 'sticker-scene', 'scene-a'));
    const savedB = parseWorkData('sticker-scene', await works.readData(child.id, 'sticker-scene', 'scene-b'));
    expect(savedA.ok && savedA.value.background).toEqual({ kind: 'preset', id: 'pond' });
    expect(savedB.ok && savedB.value.background).toEqual({ kind: 'preset', id: 'meadow' });

    // Failed background asset read fails the entire load instead of substituting meadow.
    await works.save(child.id, 'sticker-scene', {
      id: 'scene-broken',
      data: JSON.stringify({
        version: 1,
        kind: 'sticker-scene',
        background: { kind: 'picture', assetId: 'missing-bg' },
        stickers: [],
      }),
      thumbnail: thumbBytes,
      putAssets: { 'missing-bg': frameBytes },
    });
    const spy = vi.spyOn(works, 'readAsset').mockRejectedValueOnce(new BridgeError('not-found', 'gone'));
    await navigate(PAINT_STICKERS_PATH, { scene: 'scene-broken' });
    await waitFor(() => expect(screen.getByRole('heading', { name: stickerStrings.loadFailed.text })).not.toBeNull());
    expect(screen.getByRole('button', { name: appShellStrings.tryAgain.text })).not.toBeNull();
    expect(screen.getByRole('button', { name: stickerStrings.newScene.text })).not.toBeNull();
    spy.mockRestore();
  });
});
