// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { HOME_PATH } from '../../../app/paths.ts';
import { strings as gateStrings } from '../../../app/parent-gate/strings.ts';
import { renderShell, savedProfiles } from '../../../app/testing/shellHarness.tsx';
import { PICTURE_CALL_DEADLINE_MS } from '../boundedPictures.ts';
import { PAINT_GALLERY_PATH } from '../paths.ts';
import { strings } from '../strings.ts';

const child = { id: 'fox-kid', avatarId: 'fox', colorId: 'sky', band: 'band-6-8' } as const;
const png = new Uint8Array([5, 8, 13]);

beforeAll(async () => {
  await import('./PaintGallery.tsx');
}, 60_000);

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function gallery(ids: string[], trash: string[] = []) {
  const shell = await renderShell(HOME_PATH, {
    documents: savedProfiles([child], child.id),
    now: () => 101,
  });
  const pictures = shell.fake.bridge.pictures;
  for (const id of [...ids, ...trash]) await pictures.save(child.id, { id, png, thumbnail: png });
  for (const id of trash) await pictures.trash(child.id, id);
  const navigate = (to: string) => act(() => shell.router.navigate({ to }));
  await navigate(PAINT_GALLERY_PATH);
  await waitFor(() => expect(document.querySelector('[data-ready="true"]')).not.toBeNull());
  return { pictures, output: shell.fake.bridge.output, navigate, spoken: shell.spoken };
}

const cards = () => screen.queryAllByRole('listitem').map((card) => card.getAttribute('data-picture'));
const button = (name: string) => screen.getByRole('button', { name });
/** The picture in each place of the grid, null for an empty place. */
const slots = () =>
  [...document.querySelectorAll('.wk-paint-gallery-grid > li')].map((item) => item.getAttribute('data-picture'));
const undo = () => button(strings.bringBack.text);

describe('the gallery through the session and picture store', { timeout: 15_000 }, () => {
  it('offers every unacknowledged deletion from an earlier visit and returns the original bytes', async () => {
    const { pictures } = await gallery([], ['b', 'a']);
    for (const id of ['a', 'b']) {
      fireEvent.click(undo());
      await waitFor(() => expect(cards()).toContain(id));
      expect(await pictures.read(child.id, id, 'picture')).toEqual(png);
    }
    expect(await pictures.list(child.id, 'trash')).toEqual([]);
  });

  it('keeps every other picture in place when one goes to the trash, so a second click hits nothing', async () => {
    const { pictures, navigate } = await gallery(['c', 'b', 'a']);
    expect(slots()).toEqual(['a', 'b', 'c']);
    const remove = within(secondCard()).getByRole('button', { name: strings.deletePicture.text });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await act(async () => {
      fireEvent.click(remove);
    });
    // The slot stays empty: nothing slides under the pointer for the second click of a double-click.
    expect(slots()).toEqual(['a', null, 'c']);
    expect(remove.isConnected).toBe(false);
    const gap = document.querySelectorAll('.wk-paint-gallery-grid > li')[1];
    expect(gap?.querySelector('button')).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(slots()).toEqual(['a', null, 'c']);
    expect((await pictures.list(child.id, 'gallery')).map(({ id }) => id)).toEqual(['a', 'c']);
    await navigate(HOME_PATH);
    await navigate(PAINT_GALLERY_PATH);
    await act(async () => undefined);
    expect(slots()).toEqual(['a', 'c']);
  });

  it('puts a restored picture back into its own slot', async () => {
    await gallery(['c', 'b', 'a']);
    fireEvent.click(within(secondCard()).getByRole('button', { name: strings.deletePicture.text }));
    fireEvent.click(await screen.findByRole('button', { name: strings.bringBack.text }));
    await waitFor(() => expect(slots()).toEqual(['a', 'b', 'c']));
  });

  it('shows the empty gallery only after the offer for the last picture ends', async () => {
    await gallery(['a']);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await act(async () => {
      fireEvent.click(button(strings.deletePicture.text));
    });
    expect(screen.queryByText(strings.noPictures.text)).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(12_000));
    expect(screen.queryByText(strings.noPictures.text)).not.toBeNull();
  });

  it('does not purge the picture on offer when the child leaves, and offers it again', async () => {
    const { pictures, navigate } = await gallery(['a', 'b']);
    fireEvent.click(within(secondCard()).getByRole('button', { name: strings.deletePicture.text }));
    await screen.findByRole('button', { name: strings.bringBack.text });
    await navigate(HOME_PATH);
    expect((await pictures.list(child.id, 'trash')).map(({ id }) => id)).toEqual(['b']);
    await navigate(PAINT_GALLERY_PATH);
    fireEvent.click(await screen.findByRole('button', { name: strings.bringBack.text }));
    await waitFor(() => expect(slots()).toEqual(['a', 'b']));
  });

  it('keeps tied cards in storage order on restore and copy, with keyboard focus on undo', async () => {
    const { pictures } = await gallery(['z', '0', 'b']);
    const remove = within(secondCard()).getByRole('button', { name: strings.deletePicture.text });
    remove.focus();
    fireEvent.click(remove, { detail: 0 });
    await screen.findByRole('button', { name: strings.bringBack.text });
    expect(document.activeElement).toBe(undo());
    fireEvent.click(undo());
    await waitFor(() => expect(cards()).toEqual(['0', 'b', 'z']));
    fireEvent.click(within(secondCard()).getByRole('button', { name: strings.copyPicture.text }));
    await waitFor(() => expect(cards()).toHaveLength(4));
    expect(cards()).toEqual((await pictures.list(child.id, 'gallery')).map(({ id }) => id));
  });

  it('keeps a single copy in flight past the deadline and accepts a new intent only after success', async () => {
    const { pictures } = await gallery(['source']);
    const held = Promise.withResolvers<void>();
    const copy = pictures.copy.bind(pictures);
    const writes = vi.spyOn(pictures, 'copy').mockImplementation(async (...args) => {
      const result = await copy(...args);
      await held.promise;
      return result;
    });
    vi.useFakeTimers();
    const makeCopy = button(strings.copyPicture.text);
    fireEvent.click(makeCopy);
    await act(() => vi.advanceTimersByTimeAsync(PICTURE_CALL_DEADLINE_MS + 1));
    expect(screen.queryByRole('progressbar')).not.toBeNull();
    fireEvent.click(makeCopy);
    fireEvent.click(makeCopy);
    await act(async () => held.resolve());
    expect(writes).toHaveBeenCalledTimes(1);
    expect(cards()).toHaveLength(2);
    await act(async () => {
      fireEvent.click(makeCopy);
    });
    expect(cards()).toHaveLength(3);
    expect(await pictures.list(child.id, 'gallery')).toHaveLength(3);
  });

  it('retries the same copy after both the reply and the follow-up listing fail', async () => {
    const { pictures } = await gallery(['source']);
    const copy = pictures.copy.bind(pictures);
    const writes = vi.spyOn(pictures, 'copy').mockImplementationOnce(async (...args) => {
      await copy(...args);
      throw new Error('Lost copy reply');
    });
    vi.spyOn(pictures, 'list').mockRejectedValueOnce(new Error('Unavailable'));
    const makeCopy = button(strings.copyPicture.text);
    fireEvent.click(makeCopy);
    await screen.findByText(strings.outputFailed.text);
    const [destination] = (await pictures.list(child.id, 'gallery')).filter(({ id }) => id !== 'source');
    if (!destination) throw new Error('No copy on disk');
    const edited = new Uint8Array([9, 7]);
    await pictures.save(child.id, { id: destination.id, png: edited, thumbnail: edited });
    fireEvent.click(makeCopy);
    await waitFor(() => expect(cards()).toContain(destination.id));
    expect(writes.mock.calls).toEqual([
      [child.id, 'source', destination.id],
      [child.id, 'source', destination.id],
    ]);
    expect(await pictures.read(child.id, destination.id, 'picture')).toEqual(edited);
    expect(await pictures.list(child.id, 'gallery')).toHaveLength(2);
  });

  it('reconciles a lost trash reply and permits retry of a rejected restore', async () => {
    const { pictures } = await gallery(['a']);
    const trash = pictures.trash.bind(pictures);
    pictures.trash = async (...args) => {
      await trash(...args);
      throw new Error('Lost trash reply');
    };
    vi.spyOn(pictures, 'restore').mockRejectedValueOnce(new Error('Temporary disk failure'));
    fireEvent.click(button(strings.deletePicture.text));
    await waitFor(() => expect(cards()).toEqual([]));
    fireEvent.click(undo());
    await screen.findByText(strings.outputFailed.text);
    expect((await pictures.list(child.id, 'trash')).map(({ id }) => id)).toEqual(['a']);
    fireEvent.click(undo());
    await waitFor(() => expect(cards()).toEqual(['a']));
    expect(await pictures.list(child.id, 'trash')).toEqual([]);
  });

  it.each(['hidden', 'offscreen', 'covered'])('does not purge on close while undo is %s', async (reason) => {
    const { pictures, navigate } = await gallery(['a']);
    if (reason === 'hidden') vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    if (reason === 'covered') screen.getByRole('list').parentElement?.setAttribute('aria-hidden', 'true');
    if (reason === 'offscreen') {
      // The observer will not report an intersection before the gallery closes.
      vi.stubGlobal(
        'IntersectionObserver',
        class {
          observe() {}
          disconnect() {}
        },
      );
    }
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const remove = screen.getByRole('button', { name: strings.deletePicture.text, hidden: true });
    await act(async () => {
      fireEvent.click(remove);
    });
    expect(document.querySelector('[data-picture]')).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(30_000));
    await navigate(HOME_PATH);
    expect((await pictures.list(child.id, 'trash')).map(({ id }) => id)).toEqual(['a']);
  });

  it('gives a late successful delete the full undo interval and waits for a slow restore', async () => {
    const { pictures } = await gallery(['a']);
    const move = Promise.withResolvers<void>();
    const restore = Promise.withResolvers<void>();
    const trash = pictures.trash.bind(pictures);
    const bringBack = pictures.restore.bind(pictures);
    pictures.trash = async (...args) => {
      await trash(...args);
      await move.promise;
    };
    const restores = vi.spyOn(pictures, 'restore').mockImplementation(async (...args) => {
      await restore.promise;
      return bringBack(...args);
    });
    vi.useFakeTimers();
    fireEvent.click(button(strings.deletePicture.text));
    await act(() => vi.advanceTimersByTimeAsync(PICTURE_CALL_DEADLINE_MS - 1));
    expect(screen.queryByRole('progressbar')).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(screen.queryByRole('progressbar')).not.toBeNull();
    await act(async () => move.resolve());
    expect(cards()).toEqual([]);
    await act(() => vi.advanceTimersByTimeAsync(11_999));
    fireEvent.click(undo());
    fireEvent.click(undo());
    await act(() => vi.advanceTimersByTimeAsync(30_000));
    expect(restores.mock.calls).toEqual([[child.id, 'a']]);
    expect((await pictures.list(child.id, 'trash')).map(({ id }) => id)).toEqual(['a']);
    await act(async () => restore.resolve());
    expect(cards()).toEqual(['a']);
    expect(await pictures.list(child.id, 'trash')).toEqual([]);
  });

  it.each(['copy', 'trash', 'restore'] as const)('reconciles a delayed %s across a remount', async (operation) => {
    const { pictures, navigate } = await gallery(['a']);
    const held = Promise.withResolvers<void>();
    if (operation === 'copy') {
      const copy = pictures.copy.bind(pictures);
      pictures.copy = async (...args) => {
        const result = await copy(...args);
        await held.promise;
        return result;
      };
      fireEvent.click(button(strings.copyPicture.text));
    } else if (operation === 'restore') {
      const bringBack = pictures.restore.bind(pictures);
      pictures.restore = async (...args) => {
        await held.promise;
        return bringBack(...args);
      };
      fireEvent.click(button(strings.deletePicture.text));
      fireEvent.click(await screen.findByRole('button', { name: strings.bringBack.text }));
    } else {
      const trash = pictures.trash.bind(pictures);
      pictures.trash = async (...args) => {
        await trash(...args);
        await held.promise;
      };
      fireEvent.click(button(strings.deletePicture.text));
    }
    await navigate(HOME_PATH);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await navigate(PAINT_GALLERY_PATH);
    await act(() => vi.advanceTimersByTimeAsync(PICTURE_CALL_DEADLINE_MS + 1));
    expect(screen.queryByRole('progressbar')).not.toBeNull();
    expect(screen.queryByRole('button', { name: strings.copyPicture.text })).toBeNull();
    await act(async () => held.resolve());
    expect(cards()).toHaveLength({ copy: 2, restore: 1, trash: 0 }[operation]);
    if (operation === 'trash') {
      await act(async () => {
        fireEvent.click(undo());
      });
    }
    expect(cards()).toHaveLength(operation === 'copy' ? 2 : 1);
    expect(cards()).toEqual((await pictures.list(child.id, 'gallery')).map(({ id }) => id));
    expect(await pictures.list(child.id, 'trash')).toEqual([]);
  });

  it('does not export after unmounting while the parent gate is pending', async () => {
    const { output, navigate } = await gallery(['a']);
    const exportSpy = vi.spyOn(output, 'exportPicture');
    fireEvent.click(button(strings.exportPicture.text));
    const words = await screen.findByTestId('gate-words');
    const answer = readGateDigits(words.textContent ?? '');
    expect(
      screen.getByRole('button', { name: strings.exportPicture.text, hidden: true }).hasAttribute('disabled'),
    ).toBe(true);
    expect(screen.getByRole('button', { name: strings.printPicture.text, hidden: true }).hasAttribute('disabled')).toBe(
      true,
    );

    // Unmount the gallery while the parent gate dialog remains open, then pass the gate.
    await navigate(HOME_PATH);
    fireEvent.change(screen.getByLabelText(gateStrings.wordLabel.text), { target: { value: answer } });
    fireEvent.click(screen.getByRole('button', { name: gateStrings.continue.text }));
    await waitFor(() => expect(screen.queryByTestId('gate-words')).toBeNull());
    expect(exportSpy).not.toHaveBeenCalled();
  });

  it('does not export after unmounting while reading the picture bytes', async () => {
    const { pictures, output, navigate } = await gallery(['a']);
    const heldRead = Promise.withResolvers<void>();
    const read = pictures.read.bind(pictures);
    vi.spyOn(pictures, 'read').mockImplementation(async (profileId, id, file) => {
      const bytes = await read(profileId, id, file);
      if (file === 'picture') await heldRead.promise;
      return bytes;
    });
    const exportSpy = vi.spyOn(output, 'exportPicture');
    fireEvent.click(button(strings.exportPicture.text));
    const words = await screen.findByTestId('gate-words');
    fireEvent.change(screen.getByLabelText(gateStrings.wordLabel.text), {
      target: { value: readGateDigits(words.textContent ?? '') },
    });
    fireEvent.click(screen.getByRole('button', { name: gateStrings.continue.text }));
    await waitFor(() => expect(screen.queryByTestId('gate-words')).toBeNull());

    await navigate(HOME_PATH);
    await act(async () => heldRead.resolve());
    expect(exportSpy).not.toHaveBeenCalled();
  });

  it('disables export and print buttons while an item write is in flight', async () => {
    const { pictures } = await gallery(['a']);
    const held = Promise.withResolvers<void>();
    const copy = pictures.copy.bind(pictures);
    vi.spyOn(pictures, 'copy').mockImplementation(async (...args) => {
      const result = await copy(...args);
      await held.promise;
      return result;
    });
    fireEvent.click(button(strings.copyPicture.text));
    expect(
      screen.getByRole('button', { name: strings.exportPicture.text, hidden: true }).hasAttribute('disabled'),
    ).toBe(true);
    expect(screen.getByRole('button', { name: strings.printPicture.text, hidden: true }).hasAttribute('disabled')).toBe(
      true,
    );
    await act(async () => held.resolve());
    await waitFor(() => expect(cards()).toHaveLength(2));
    expect(screen.getAllByRole('button', { name: strings.exportPicture.text })[0]?.hasAttribute('disabled')).toBe(
      false,
    );
  });

  it('speaks the empty message when no pictures exist', async () => {
    const { spoken } = await gallery([]);
    await screen.findByText(strings.noPictures.text);
    expect(spoken()).toContain(strings.noPictures.id);
    expect(spoken()).not.toContain(strings.galleryLoadFailed.id);
  });

  it('speaks the error message when loading pictures fails', async () => {
    const shell = await renderShell(HOME_PATH, {
      documents: savedProfiles([child], child.id),
      now: () => 101,
    });
    vi.spyOn(shell.fake.bridge.pictures, 'list').mockRejectedValueOnce(new Error('Disk unavailable'));
    await act(() => shell.router.navigate({ to: PAINT_GALLERY_PATH }));
    await screen.findByText(strings.galleryLoadFailed.text);
    expect(shell.spoken()).toContain(strings.galleryLoadFailed.id);
    expect(shell.spoken()).not.toContain(strings.noPictures.id);
  });

  it('does not speak the empty or error message when pictures load', async () => {
    const { spoken } = await gallery(['a']);
    expect(cards()).toEqual(['a']);
    expect(spoken()).not.toContain(strings.noPictures.id);
    expect(spoken()).not.toContain(strings.galleryLoadFailed.id);
  });
});

function readGateDigits(text: string): string {
  const digitWords = [
    gateStrings['digit-0'].text,
    gateStrings['digit-1'].text,
    gateStrings['digit-2'].text,
    gateStrings['digit-3'].text,
    gateStrings['digit-4'].text,
    gateStrings['digit-5'].text,
    gateStrings['digit-6'].text,
    gateStrings['digit-7'].text,
    gateStrings['digit-8'].text,
    gateStrings['digit-9'].text,
  ];
  return text
    .trim()
    .split(/\s+/)
    .map((word) => {
      const digit = digitWords.indexOf(word);
      return digit === -1 ? '' : String(digit);
    })
    .join('');
}

function secondCard() {
  const second = screen.getAllByRole('listitem')[1];
  if (!second) throw new Error('Missing second card');
  return second;
}
