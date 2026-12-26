// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BridgeError, type PictureSummary } from '../../core/platform/bridge.ts';
import type { ProfilePictures, ProfileWorks } from '../../app/session/sessionStore.ts';
import type { SpokenHandle } from '../../core/strings/defineStrings.ts';
import { strings as controls } from '../../core/strings/shared/controls.ts';
import { BookPicturePicker } from './book/BookPicturePicker.tsx';
import { strings as bookStrings } from './book/strings.ts';
import { WorkLibraryDialog } from './gallery/WorkLibraryDialog.tsx';
import { GalleryPickerDialog } from './moving/GalleryPickerDialog.tsx';
import { MovingLibraryDialog } from './moving/MovingLibraryDialog.tsx';
import { strings as movingStrings } from './moving/strings.ts';
import { BackgroundPickerDialog } from './stickers/BackgroundPickerDialog.tsx';
import { strings as stickerStrings } from './stickers/strings.ts';
import { IdeaPanel } from './studio/IdeaPanel.tsx';
import { strings as ideaStrings } from './ideas/strings.ts';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const ioError = () => new BridgeError('io', 'no');

function fakePictures(items: readonly PictureSummary[]): ProfilePictures {
  const sample: PictureSummary = { id: 'p', updatedAt: 1_700_000_000_000 };
  return {
    profileId: 'kid-1',
    list: async () => ({ ok: true, value: [...items] }),
    read: async () => ({ ok: true, value: new Uint8Array([1]) }),
    save: async () => ({ ok: true, value: sample }),
    copy: async () => ({ ok: true, value: sample }),
    trash: async () => ({ ok: true, value: undefined }),
    restore: async () => ({ ok: true, value: sample }),
    purge: async () => ({ ok: true, value: undefined }),
  };
}

function fakeWorks(): ProfileWorks {
  return {
    profileId: 'kid-1',
    list: async () => ({ ok: true, value: { items: [], unreadable: 0 } }),
    readData: async () => ({ ok: false, error: ioError() }),
    readThumbnail: async () => ({ ok: false, error: ioError() }),
    listAssets: async () => ({ ok: true, value: [] }),
    readAsset: async () => ({ ok: false, error: ioError() }),
    save: async () => ({ ok: false, error: ioError() }),
    copy: async () => ({ ok: false, error: ioError() }),
    trash: async () => ({ ok: true, value: undefined }),
    restore: async () => ({ ok: false, error: ioError() }),
    purge: async () => ({ ok: true, value: undefined }),
  };
}

describe('studio dialogs with spoken lines all provide their own replay', () => {
  it('GalleryPickerDialog replays pickGalleryHint with items and noGalleryPictures when empty', async () => {
    const sayWithItems = vi.fn<(handle: SpokenHandle) => void>();
    const withItems = render(
      <GalleryPickerDialog
        pictures={fakePictures([{ id: 'pic-1', updatedAt: 1_700_000_000_000 }])}
        maxFrames={4}
        busy={false}
        onConfirm={() => undefined}
        onGoPaint={() => undefined}
        onClose={() => undefined}
        say={sayWithItems}
      />,
    );
    await waitFor(() => expect(sayWithItems).toHaveBeenCalledWith(movingStrings.pickGalleryHint));
    sayWithItems.mockClear();
    fireEvent.click(screen.getByRole('button', { name: controls.replay.text }));
    expect(sayWithItems).toHaveBeenCalledWith(movingStrings.pickGalleryHint);
    withItems.unmount();

    const sayEmpty = vi.fn<(handle: SpokenHandle) => void>();
    render(
      <GalleryPickerDialog
        pictures={fakePictures([])}
        maxFrames={4}
        busy={false}
        onConfirm={() => undefined}
        onGoPaint={() => undefined}
        onClose={() => undefined}
        say={sayEmpty}
      />,
    );
    await waitFor(() => expect(sayEmpty).toHaveBeenCalledWith(movingStrings.noGalleryPictures));
    sayEmpty.mockClear();
    fireEvent.click(screen.getByRole('button', { name: controls.replay.text }));
    expect(sayEmpty).toHaveBeenCalledWith(movingStrings.noGalleryPictures);
  });

  it('BackgroundPickerDialog speaks empty state aloud and replays active instruction', async () => {
    const say = vi.fn<(handle: SpokenHandle) => void>();
    render(
      <BackgroundPickerDialog
        pictures={fakePictures([])}
        current={{ kind: 'preset', id: 'meadow' }}
        onPickPreset={() => undefined}
        onPickPicture={() => undefined}
        onGoPaint={() => undefined}
        onClose={() => undefined}
        say={say}
      />,
    );
    await waitFor(() => expect(say).toHaveBeenCalledWith(stickerStrings.noGalleryPictures));
    say.mockClear();
    fireEvent.click(screen.getByRole('button', { name: controls.replay.text }));
    expect(say).toHaveBeenCalledWith(stickerStrings.noGalleryPictures);
  });

  it('BookPicturePicker replays empty state aloud', async () => {
    const say = vi.fn<(handle: SpokenHandle) => void>();
    render(
      <BookPicturePicker
        pictures={fakePictures([])}
        title={bookStrings.pickPicture.text}
        onPick={() => undefined}
        onGoPaint={() => undefined}
        onClose={() => undefined}
        say={say}
      />,
    );
    await waitFor(() => expect(say).toHaveBeenCalledWith(bookStrings.noGalleryPictures));
    say.mockClear();
    fireEvent.click(screen.getByRole('button', { name: controls.replay.text }));
    expect(say).toHaveBeenCalledWith(bookStrings.noGalleryPictures);
  });

  it('WorkLibraryDialog and MovingLibraryDialog replay empty state aloud', async () => {
    const sayBook = vi.fn<(handle: SpokenHandle) => void>();
    const book = render(
      <WorkLibraryDialog
        kind='book'
        works={fakeWorks()}
        currentId={null}
        labels={{
          title: bookStrings.library,
          empty: bookStrings.noBooks,
          open: bookStrings.openBook,
          copy: bookStrings.copyBook,
          remove: bookStrings.deleteBook,
          gone: bookStrings.bookGone,
          bringBack: bookStrings.bringBack,
          loadFailed: bookStrings.loadFailed,
          actionFailed: bookStrings.actionFailed,
          newItem: bookStrings.newBook,
        }}
        onOpen={() => undefined}
        onCopy={async () => ({ ok: false, reason: 'copy-failed', error: ioError() })}
        onTrash={async () => ({ ok: false, reason: 'trash-failed', error: ioError() })}
        onRestore={async () => ({ ok: false, error: ioError() })}
        onClose={() => undefined}
        say={sayBook}
      />,
    );
    await waitFor(() => expect(sayBook).toHaveBeenCalledWith(bookStrings.noBooks));
    sayBook.mockClear();
    fireEvent.click(screen.getByRole('button', { name: controls.replay.text }));
    expect(sayBook).toHaveBeenCalledWith(bookStrings.noBooks);
    book.unmount();

    const sayMovie = vi.fn<(handle: SpokenHandle) => void>();
    render(
      <MovingLibraryDialog
        works={fakeWorks()}
        currentId={null}
        onOpen={() => undefined}
        onCopy={async () => ({ ok: false, reason: 'copy-failed', error: ioError() })}
        onTrash={async () => ({ ok: false, reason: 'trash-failed', error: ioError() })}
        onRestore={async () => ({ ok: false, error: ioError() })}
        onClose={() => undefined}
        say={sayMovie}
      />,
    );
    await waitFor(() => expect(sayMovie).toHaveBeenCalledWith(movingStrings.noMovies));
    sayMovie.mockClear();
    fireEvent.click(screen.getByRole('button', { name: controls.replay.text }));
    expect(sayMovie).toHaveBeenCalledWith(movingStrings.noMovies);
  });

  it('IdeaPanel replays the active idea card and the Draw with shapes instruction', () => {
    const say = vi.fn<(handle: SpokenHandle) => void>();
    render(
      <IdeaPanel
        band='band-6-8'
        ideaIndex={0}
        onIdeaIndexChange={() => undefined}
        onTryIdea={() => undefined}
        activeGuideId={null}
        onPickGuide={() => undefined}
        onClose={() => undefined}
        say={say}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: controls.replay.text }));
    expect(say).toHaveBeenLastCalledWith(ideaStrings.mHalfButterfly);

    fireEvent.click(screen.getByRole('button', { name: ideaStrings.shapesTab.text }));
    say.mockClear();
    fireEvent.click(screen.getByRole('button', { name: controls.replay.text }));
    expect(say).toHaveBeenLastCalledWith(ideaStrings.chooseGuide);
  });

  it('replays actionFailed (not loadFailed) after a failed copy in both WorkLibraryDialog and MovingLibraryDialog', async () => {
    const summary = {
      id: 'w-1',
      kind: 'book' as const,
      updatedAt: 1_700_000_000_000,
    };
    const bookWorks: ProfileWorks = {
      ...fakeWorks(),
      list: async (_kind, place) => ({
        ok: true,
        value: { items: place === 'saved' ? [summary] : [], unreadable: 0 },
      }),
    };
    const sayBook = vi.fn<(handle: SpokenHandle) => void>();
    const book = render(
      <WorkLibraryDialog
        kind='book'
        works={bookWorks}
        currentId={null}
        labels={{
          title: bookStrings.library,
          empty: bookStrings.noBooks,
          open: bookStrings.openBook,
          copy: bookStrings.copyBook,
          remove: bookStrings.deleteBook,
          gone: bookStrings.bookGone,
          bringBack: bookStrings.bringBack,
          loadFailed: bookStrings.loadFailed,
          actionFailed: bookStrings.actionFailed,
          newItem: bookStrings.newBook,
        }}
        onOpen={() => undefined}
        onCopy={async () => ({ ok: false, reason: 'copy-failed', error: ioError() })}
        onTrash={async () => ({ ok: false, reason: 'trash-failed', error: ioError() })}
        onRestore={async () => ({ ok: false, error: ioError() })}
        onClose={() => undefined}
        say={sayBook}
      />,
    );
    await screen.findByRole('button', { name: bookStrings.copyBook.text });
    sayBook.mockClear();
    fireEvent.click(screen.getByRole('button', { name: bookStrings.copyBook.text }));
    await waitFor(() => expect(sayBook).toHaveBeenCalledWith(bookStrings.actionFailed));
    sayBook.mockClear();
    fireEvent.click(screen.getByRole('button', { name: controls.replay.text }));
    expect(sayBook).toHaveBeenCalledWith(bookStrings.actionFailed);
    book.unmount();

    const movieWorks: ProfileWorks = {
      ...fakeWorks(),
      list: async (_kind, place) => ({
        ok: true,
        value: { items: place === 'saved' ? [{ ...summary, kind: 'movie' }] : [], unreadable: 0 },
      }),
    };
    const sayMovie = vi.fn<(handle: SpokenHandle) => void>();
    render(
      <MovingLibraryDialog
        works={movieWorks}
        currentId={null}
        onOpen={() => undefined}
        onCopy={async () => ({ ok: false, reason: 'copy-failed', error: ioError() })}
        onTrash={async () => ({ ok: false, reason: 'trash-failed', error: ioError() })}
        onRestore={async () => ({ ok: false, error: ioError() })}
        onClose={() => undefined}
        say={sayMovie}
      />,
    );
    await screen.findByRole('button', { name: movingStrings.copyMovie.text });
    sayMovie.mockClear();
    fireEvent.click(screen.getByRole('button', { name: movingStrings.copyMovie.text }));
    await waitFor(() => expect(sayMovie).toHaveBeenCalledWith(movingStrings.actionFailed));
    sayMovie.mockClear();
    fireEvent.click(screen.getByRole('button', { name: controls.replay.text }));
    expect(sayMovie).toHaveBeenCalledWith(movingStrings.actionFailed);
  });
});
