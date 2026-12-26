import { describe, expect, it } from 'vitest';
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
} from './bookModel.ts';
import { buildPrintPanels, chunkPanels, wrapTextLines } from './bookPrint.ts';
import { parseWorkData } from '../../../core/storage/works.ts';

describe('bookModel', () => {
  it('enforces per-band page limits and text capabilities', () => {
    expect(maxPagesFor('band-3-5')).toBe(6);
    expect(maxPagesFor('band-6-8')).toBe(8);
    expect(maxPagesFor('band-9-12')).toBe(12);
    expect(allowsText('band-3-5')).toBe(false);
    expect(allowsText('band-6-8')).toBe(true);
    expect(allowsText('band-9-12')).toBe(true);
    expect(allowsFullTextPage('band-3-5')).toBe(false);
    expect(allowsFullTextPage('band-6-8')).toBe(false);
    expect(allowsFullTextPage('band-9-12')).toBe(true);
  });

  it('tracks content, adds, copies, removes, and reorders pages safely', () => {
    const empty = createEmptyBook('p1');
    expect(hasBookContent(empty)).toBe(false);
    expect(hasBookContent({ ...empty, title: '  ' })).toBe(false);
    expect(hasBookContent({ ...empty, title: 'Fox' })).toBe(true);
    expect(hasBookContent({ ...empty, pages: [{ id: 'p1', pictureAsset: 'pic-a', text: '' }] })).toBe(true);

    const added = appendBlankPage(empty.pages, 0, 2, 'p2');
    expect(added?.pages.map((p) => p.id)).toEqual(['p1', 'p2']);
    expect(appendBlankPage(added?.pages ?? [], 1, 2, 'p3')).toBeNull();

    const withPic = [{ id: 'p1', pictureAsset: 'pic-a', text: 'Once' }];
    const copied = duplicatePageAt(withPic, 0, 3, 'p2', 'pic-b');
    expect(copied?.pages).toEqual([
      { id: 'p1', pictureAsset: 'pic-a', text: 'Once' },
      { id: 'p2', pictureAsset: 'pic-b', text: 'Once' },
    ]);

    const moved = movePage(copied?.pages ?? [], 1, 0);
    expect(moved.pages.map((p) => p.id)).toEqual(['p2', 'p1']);
    expect(reorderPageById(moved.pages, 'p1', 'p2').map((p) => p.id)).toEqual(['p1', 'p2']);

    const removed = removePageAt(moved.pages, 0);
    expect(removed?.pages.map((p) => p.id)).toEqual(['p1']);
    expect(removePageAt(removed?.pages ?? [], 0)).toBeNull();
  });

  it('strips text for ages 3 to 5 when serializing and round-trips through parseWorkData', () => {
    const draft = {
      title: clampTitle('My fox book'),
      author: clampAuthor('Sam'),
      pages: [
        { id: 'p1', pictureAsset: 'asset-1', text: clampPageText('The fox ran.') },
        { id: 'p2', pictureAsset: null, text: 'The end.' },
      ],
    };
    expect(coverAssetId(draft)).toBe('asset-1');
    expect([...liveBookAssets(draft)]).toEqual(['asset-1']);

    const youngJson = serializeBookData(draft, false);
    expect(parseWorkData('book', youngJson)).toEqual({
      ok: true,
      value: {
        version: 1,
        kind: 'book',
        title: '',
        author: '',
        pages: [
          { id: 'p1', pictureAsset: 'asset-1', text: '' },
          { id: 'p2', pictureAsset: null, text: '' },
        ],
      },
    });

    const olderJson = serializeBookData(draft, true);
    expect(parseWorkData('book', olderJson)).toEqual({
      ok: true,
      value: {
        version: 1,
        kind: 'book',
        title: 'My fox book',
        author: 'Sam',
        pages: draft.pages,
      },
    });
  });

  it('builds print panels, chunks sheets, and wraps long lines safely', () => {
    const draft = {
      title: 'Pond day',
      author: 'Ada',
      pages: [
        { id: 'p1', pictureAsset: 'a1', text: 'One' },
        { id: 'p2', pictureAsset: null, text: 'Two' },
        { id: 'p3', pictureAsset: null, text: 'Three' },
        { id: 'p4', pictureAsset: null, text: 'Four' },
      ],
    };
    const withCover = buildPrintPanels(draft, true);
    expect(withCover).toHaveLength(5);
    expect(withCover[0]).toMatchObject({ kind: 'cover', title: 'Pond day', author: 'Ada', pictureAsset: 'a1' });
    expect(chunkPanels(withCover, 4).map((s) => s.length)).toEqual([4, 1]);

    const pictureOnly = buildPrintPanels(draft, false);
    expect(pictureOnly).toHaveLength(4);
    expect(chunkPanels(pictureOnly, 4).map((s) => s.length)).toEqual([4]);

    const wrapped = wrapTextLines('hello supercalifragilistic world', 6, (s) => s.length, 4);
    expect(wrapped).toHaveLength(4);
    for (const line of wrapped) expect(line.length).toBeLessThanOrEqual(6);
  });
});
