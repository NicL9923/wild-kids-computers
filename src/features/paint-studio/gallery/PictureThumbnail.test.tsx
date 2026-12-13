// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BridgeResult, ProfilePictures } from '../../../app/session/sessionStore.ts';
import { BridgeError } from '../../../core/platform/bridge.ts';
import { PictureThumbnail } from './PictureThumbnail.tsx';

const bytes: BridgeResult<Uint8Array> = { ok: true, value: new Uint8Array([7]) };
const missing: BridgeResult<Uint8Array> = { ok: false, error: new BridgeError('not-found', 'Missing file') };
const watched = new Map<Element, (visible: boolean) => void>();
const urls = new Set<string>();
let made = 0;

beforeEach(() => {
  made = 0;
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(notify: (entries: Pick<IntersectionObserverEntry, 'target' | 'isIntersecting'>[]) => void) {
        this.observe = (target: Element) =>
          watched.set(target, (isIntersecting) => notify([{ target, isIntersecting }]));
      }
      observe: (target: Element) => void;
      unobserve(target: Element) {
        watched.delete(target);
      }
    },
  );
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
    const url = `blob:preview-${++made}`;
    urls.add(url);
    return url;
  });
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation((url) => {
    urls.delete(url);
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  watched.clear();
  urls.clear();
});

const setVisible = (from: number, to: number) =>
  act(async () => {
    [...watched.values()].forEach((show, index) => show(index >= from && index < to));
  });

function grid(size: number, read: ProfilePictures['read'], profileId = 'fox') {
  const pictures = { profileId, read };
  return Array.from({ length: size }, (_, index) => {
    const id = `art-${index}`;
    return <PictureThumbnail key={id} pictures={pictures} summary={{ id, updatedAt: 1 }} alt={id} />;
  });
}

describe('visible picture previews', () => {
  it('bounds 250 cards, shows the first ready one independently and skips work scrolled away', async () => {
    const first = Promise.withResolvers<BridgeResult<Uint8Array>>();
    const others = Promise.withResolvers<BridgeResult<Uint8Array>>();
    const read = vi.fn<ProfilePictures['read']>().mockReturnValueOnce(first.promise).mockReturnValue(others.promise);
    const view = render(grid(250, read));
    expect(read).not.toHaveBeenCalled();
    await setVisible(0, 8);
    expect(read).toHaveBeenCalledTimes(4);
    await act(async () => first.resolve(bytes));
    expect(screen.getByRole('img', { name: 'art-0' }).getAttribute('src')).toBe('blob:preview-1');
    expect(read).toHaveBeenCalledTimes(5);
    await setVisible(249, 250);
    expect(urls.size).toBe(0);
    await act(async () => others.resolve(bytes));
    expect(read).toHaveBeenCalledTimes(6);
    expect(read).toHaveBeenLastCalledWith('art-249', 'thumbnail');
    expect(screen.getByRole('img', { name: 'art-249' }).getAttribute('src')).toBe('blob:preview-2');
    view.unmount();
    expect(watched.size).toBe(0);
    expect(urls.size).toBe(0);
  });

  it('drops late reads after changing children with the same picture ID and after closing', async () => {
    const old = Promise.withResolvers<BridgeResult<Uint8Array>>();
    const later = Promise.withResolvers<BridgeResult<Uint8Array>>();
    const view = render(grid(1, () => old.promise));
    await setVisible(0, 1);
    const read = vi.fn<ProfilePictures['read']>().mockReturnValue(later.promise);
    view.rerender(grid(1, read, 'owl'));
    await setVisible(0, 1);
    expect(read).toHaveBeenCalledWith('art-0', 'thumbnail');
    await act(async () => old.resolve(bytes));
    expect(screen.queryByRole('img')).toBeNull();
    view.unmount();
    await act(async () => later.resolve(bytes));
    expect(made).toBe(0);
  });

  it('uses the original when a thumbnail is missing or corrupt and releases broken images', async () => {
    const read = vi
      .fn<ProfilePictures['read']>()
      .mockImplementation(async (id, file) => (id === 'art-0' && file === 'thumbnail' ? missing : bytes));
    render(grid(3, read));
    await setVisible(0, 3);
    expect(read).toHaveBeenCalledWith('art-0', 'picture');
    expect(screen.getAllByRole('img')).toHaveLength(3);
    const corrupt = screen.getByRole('img', { name: 'art-1' });
    const brokenUrl = corrupt.getAttribute('src');
    fireEvent.error(corrupt);
    const fallback = await screen.findByRole('img', { name: 'art-1' });
    expect(read).toHaveBeenCalledWith('art-1', 'picture');
    expect(fallback.getAttribute('src')).not.toBe(brokenUrl);
    expect(read).not.toHaveBeenCalledWith('art-2', 'picture');
    fireEvent.error(fallback);
    expect(screen.queryByRole('img', { name: 'art-1' })).toBeNull();
    expect(urls.size).toBe(2);
  });
});
