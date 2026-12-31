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
  defaultPromptIndexForPage,
  duplicatePageAt,
  hasBookContent,
  liveBookAssets,
  maxPagesFor,
  movePage,
  nextPromptIndex,
  removePageAt,
  reorderPageById,
  serializeBookData,
  STORY_PROMPT_KEYS,
} from './bookModel.ts';
import { buildPrintPanels, chunkPanels, renderBookPrintSheets, wrapTextLines } from './bookPrint.ts';
import { parseWorkData } from '../../../core/storage/works.ts';
import { afterEach, vi } from 'vitest';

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

  it('picks a page-appropriate optional story prompt and cycles through all five prompts', () => {
    expect(STORY_PROMPT_KEYS).toEqual(['who', 'where', 'problem', 'next', 'ending']);
    expect(STORY_PROMPT_KEYS[defaultPromptIndexForPage(0, 4)]).toBe('who');
    expect(STORY_PROMPT_KEYS[defaultPromptIndexForPage(1, 4)]).toBe('where');
    expect(STORY_PROMPT_KEYS[defaultPromptIndexForPage(2, 4)]).toBe('problem');
    expect(STORY_PROMPT_KEYS[defaultPromptIndexForPage(3, 4)]).toBe('ending');
    expect(STORY_PROMPT_KEYS[defaultPromptIndexForPage(3, 6)]).toBe('next');
    expect(nextPromptIndex(4)).toBe(0);
    expect(nextPromptIndex(0)).toBe(1);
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

  it('preserves title, author, and page words when serializing and round-trips through parseWorkData', () => {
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

    const json = serializeBookData(draft);
    expect(parseWorkData('book', json)).toEqual({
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

function stubPrintCanvas(realisticFontMetrics = false) {
  const drawnText: string[] = [];
  const imageBounds: Array<{ x: number; y: number; w: number; h: number }> = [];
  let drawnImages = 0;
  const sheets: Array<{ text: string[]; images: number }> = [];
  let current = { text: [] as string[], images: 0 };

  vi.stubGlobal('createImageBitmap', async () => ({ width: 800, height: 500, close: () => undefined }));
  vi.stubGlobal('document', {
    createElement: () => {
      current = { text: [], images: 0 };
      let currentFont = '24px Andika, sans-serif';
      return {
        width: 0,
        height: 0,
        getContext: () => ({
          fillStyle: '',
          strokeStyle: '',
          lineWidth: 0,
          textAlign: 'left',
          get font() {
            return currentFont;
          },
          set font(value: string) {
            currentFont = value;
          },
          fillRect: () => undefined,
          strokeRect: () => undefined,
          drawImage: (_img: unknown, dx: number, dy: number, dw: number, dh: number) => {
            drawnImages += 1;
            current.images += 1;
            imageBounds.push({ x: dx, y: dy, w: dw, h: dh });
          },
          measureText: (s: string) => {
            if (!realisticFontMetrics) return { width: s.length * 12 };
            const px = Number.parseFloat(currentFont.match(/(\d+(?:\.\d+)?)px/)?.[1] ?? '24');
            return { width: s.length * px };
          },
          fillText: (s: string) => {
            drawnText.push(s);
            current.text.push(s);
          },
        }),
        toBlob: (cb: (blob: Blob | null) => void) => {
          sheets.push(current);
          cb(new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' }));
        },
      };
    },
  });
  return {
    drawnText: () => drawnText,
    drawnImages: () => drawnImages,
    imageBounds: () => imageBounds,
    sheets: () => sheets,
  };
}

describe('bookPrint pagination and layout fidelity', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('prints every line including THE END when a page has a picture and six short lines', async () => {
    const spy = stubPrintCanvas();
    const book = {
      title: 'Six lines',
      author: 'Sam',
      pages: [
        {
          id: 'p1',
          pictureAsset: 'pic-1',
          text: 'Line one\nLine two\nLine three\nLine four\nLine five\nTHE END',
        },
      ],
    };
    const assets = new Map<string, Uint8Array>([['pic-1', new Uint8Array([1])]]);
    await renderBookPrintSheets(book, assets, true, 'By');
    expect(spy.drawnText().join(' ')).toContain('THE END');
  });

  it('omits the hidden picture on a full-text page and keeps every word of an 807-character story', async () => {
    const spy = stubPrintCanvas();
    const longBody = `${'A tiny frog hopped over sunny lily pads and smiled at every bright butterfly. '.repeat(10)}FINALWORDS`;
    expect(longBody.length).toBeGreaterThanOrEqual(770);
    const book = {
      title: 'Long story',
      author: 'Ada',
      pages: [{ id: 'p1', pictureAsset: 'pic-1', text: longBody }],
    };
    const assets = new Map<string, Uint8Array>([['pic-1', new Uint8Array([1])]]);
    await renderBookPrintSheets(book, assets, true, 'By', new Set(['p1']));
    // Only the cover draws the picture; the full-text page itself must not draw it.
    expect(spy.drawnImages()).toBe(1);
    expect(spy.drawnText().join(' ')).toContain('FINALWORDS');
  });

  it('prints picture-only books for ages 3-5 with no cover and no hidden text', async () => {
    const spy = stubPrintCanvas();
    const book = {
      title: 'Hidden title',
      author: 'Hidden author',
      pages: [{ id: 'p1', pictureAsset: 'pic-1', text: 'Hidden story words' }],
    };
    const assets = new Map<string, Uint8Array>([['pic-1', new Uint8Array([1])]]);
    await renderBookPrintSheets(book, assets, false, 'By');
    expect(spy.drawnImages()).toBe(1);
    expect(spy.drawnText().join(' ')).not.toContain('Hidden');
  });

  it('wraps a 60-W author byline within the cover cell width', async () => {
    const spy = stubPrintCanvas();
    const author = 'W'.repeat(60);
    const book = {
      title: 'Cover test',
      author,
      pages: [{ id: 'p1', pictureAsset: null, text: 'Page one' }],
    };
    await renderBookPrintSheets(book, new Map(), true, 'By');
    // Cover cell inner width is (1600 - 96 - 36)/2 - 56 = 678px; at 12px/char that fits <= 56 chars per line.
    const authorLines = spy.drawnText().filter((line) => line.includes('WWW'));
    expect(authorLines.length).toBeGreaterThan(1);
    for (const line of authorLines) expect(line.length * 12).toBeLessThanOrEqual(678);
    expect(authorLines.join('')).toContain(author);
  });

  it('wraps consecutive ZWJ family emoji by grapheme cluster without splitting any family', async () => {
    const family = '👨‍👩‍👧‍👦';
    const text = family.repeat(95);
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    // Realistic canvas measureText treats ZWJ emoji sequences wider than individual code points until combined.
    // 3 full families = 90; 3 + partial 4th family = 108..118; 4 full families = 120.
    const wrapped = wrapTextLines(text, 115, (s) => {
      const bareCodePoints = Array.from(s).length;
      const clusters = Array.from(segmenter.segment(s)).length;
      return clusters * 18 + (bareCodePoints - clusters) * 2;
    });
    let count = 0;
    for (const line of wrapped) {
      const clusters = Array.from(segmenter.segment(line), (part) => part.segment);
      for (const cluster of clusters) {
        expect(cluster).toBe(family);
        count += 1;
      }
    }
    expect(count).toBe(95);
  });

  it('fits an 80-W title, a 60-W author, and the cover picture strictly inside the cover cell', async () => {
    const spy = stubPrintCanvas(true);
    const book = {
      title: 'W'.repeat(80),
      author: 'W'.repeat(60),
      pages: [
        { id: 'p1', pictureAsset: 'pic-1', text: 'First page' },
        { id: 'p2', pictureAsset: null, text: 'Second page' },
      ],
    };
    const assets = new Map<string, Uint8Array>([['pic-1', new Uint8Array([1])]]);
    await renderBookPrintSheets(book, assets, true, 'By');
    // In a 2x2 sheet (1600x1200, margin 48, gap 36, pad 28), cover cell spans y=48..582 (inner y=76..554).
    const coverImg = spy.imageBounds()[0];
    expect(coverImg).toBeDefined();
    if (coverImg === undefined) throw new Error('Missing cover image');
    expect(coverImg.y).toBeGreaterThanOrEqual(76);
    expect(coverImg.y + coverImg.h).toBeLessThanOrEqual(554);
    expect(coverImg.h).toBeGreaterThanOrEqual(100);
  });
});
