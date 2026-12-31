import { isBandAtLeast, visualBand, type Band } from '../../../core/bands.ts';
import {
  BOOK_PAGE_LIMITS,
  MAX_BOOK_AUTHOR_CHARS,
  MAX_BOOK_TEXT_CHARS,
  MAX_BOOK_TITLE_CHARS,
  type BookPageData,
  type BookWorkData,
} from '../../../core/storage/works.ts';

export interface BookPage {
  readonly id: string;
  readonly pictureAsset: string | null;
  readonly text: string;
}

export interface BookDraft {
  readonly title: string;
  readonly author: string;
  readonly pages: readonly BookPage[];
}

export function maxPagesFor(band: Band): number {
  return BOOK_PAGE_LIMITS[visualBand(band)];
}

/** Youngest children make picture-only books with no reading or typing needed. */
export function allowsText(band: Band): boolean {
  return band !== 'band-3-5';
}

/** Ages 9 to 12 and teens can switch any page to hold a full page of story text. */
export function allowsFullTextPage(band: Band): boolean {
  return isBandAtLeast(band, 'band-9-12');
}

function createBlankPage(id: string): BookPage {
  return { id, pictureAsset: null, text: '' };
}

export function createEmptyBook(firstPageId: string): BookDraft {
  return { title: '', author: '', pages: [createBlankPage(firstPageId)] };
}

export function hasBookContent(book: BookDraft): boolean {
  if (book.title.trim().length > 0 || book.author.trim().length > 0) return true;
  return book.pages.some((page) => page.pictureAsset !== null || page.text.trim().length > 0);
}

export function clampTitle(value: string): string {
  return value.slice(0, MAX_BOOK_TITLE_CHARS);
}

export function clampAuthor(value: string): string {
  return value.slice(0, MAX_BOOK_AUTHOR_CHARS);
}

export function clampPageText(value: string): string {
  return value.slice(0, MAX_BOOK_TEXT_CHARS);
}

export function appendBlankPage(
  pages: readonly BookPage[],
  afterIndex: number,
  maxPages: number,
  newId: string,
): { pages: BookPage[]; index: number } | null {
  if (pages.length >= maxPages) return null;
  const insertAt = Math.max(0, Math.min(pages.length, afterIndex + 1));
  const next = [...pages.slice(0, insertAt), createBlankPage(newId), ...pages.slice(insertAt)];
  return { pages: next, index: insertAt };
}

export function duplicatePageAt(
  pages: readonly BookPage[],
  index: number,
  maxPages: number,
  newPageId: string,
  newAssetId: string | null,
): { pages: BookPage[]; index: number } | null {
  if (pages.length >= maxPages) return null;
  const source = pages[index];
  if (source === undefined) return null;
  const copy: BookPage = {
    id: newPageId,
    pictureAsset: source.pictureAsset === null ? null : newAssetId,
    text: source.text,
  };
  const insertAt = index + 1;
  return {
    pages: [...pages.slice(0, insertAt), copy, ...pages.slice(insertAt)],
    index: insertAt,
  };
}

export function removePageAt(
  pages: readonly BookPage[],
  index: number,
): { pages: BookPage[]; index: number; removed: BookPage } | null {
  if (pages.length <= 1) return null;
  const removed = pages[index];
  if (removed === undefined) return null;
  const next = pages.filter((_, i) => i !== index);
  const nextIndex = Math.max(0, Math.min(next.length - 1, index));
  return { pages: next, index: nextIndex, removed };
}

export function movePage(
  pages: readonly BookPage[],
  fromIndex: number,
  toIndex: number,
): { pages: BookPage[]; index: number } {
  if (fromIndex < 0 || fromIndex >= pages.length || toIndex < 0 || toIndex >= pages.length || fromIndex === toIndex) {
    return { pages: [...pages], index: fromIndex };
  }
  const next = [...pages];
  const [item] = next.splice(fromIndex, 1);
  if (item === undefined) return { pages: [...pages], index: fromIndex };
  next.splice(toIndex, 0, item);
  return { pages: next, index: toIndex };
}

export function reorderPageById(pages: readonly BookPage[], sourceId: string, targetId: string): BookPage[] {
  if (sourceId === targetId) return [...pages];
  const fromIndex = pages.findIndex((page) => page.id === sourceId);
  const toIndex = pages.findIndex((page) => page.id === targetId);
  if (fromIndex < 0 || toIndex < 0) return [...pages];
  return movePage(pages, fromIndex, toIndex).pages;
}

export function serializeBookData(book: BookDraft): string {
  const pages: BookPageData[] = book.pages.map((page) => ({
    id: page.id,
    pictureAsset: page.pictureAsset,
    text: clampPageText(page.text),
  }));
  const manifest: BookWorkData = {
    version: 1,
    kind: 'book',
    title: clampTitle(book.title),
    author: clampAuthor(book.author),
    pages,
  };
  return JSON.stringify(manifest);
}

/** First painting in the book, used for the cover preview and saved thumbnail. */
export function coverAssetId(book: BookDraft): string | null {
  for (const page of book.pages) {
    if (page.pictureAsset !== null) return page.pictureAsset;
  }
  return null;
}

/** Optional per-page story planning prompts for ages 6 to 12+ (who, where, what went wrong, next, ending). */
export const STORY_PROMPT_KEYS = ['who', 'where', 'problem', 'next', 'ending'] as const;
export type StoryPromptKey = (typeof STORY_PROMPT_KEYS)[number];

/** Picks a gentle starting story prompt for a page based on its position in the book. */
export function defaultPromptIndexForPage(pageIndex: number, totalPages: number): number {
  if (pageIndex <= 0) return 0; // who
  if (pageIndex === 1) return 1; // where
  if (totalPages >= 4 && pageIndex === totalPages - 1) return 4; // ending
  if (pageIndex === 2) return 2; // what went wrong
  return 3; // what happened next
}

/** Cycles to the next optional story prompt. */
export function nextPromptIndex(current: number): number {
  return (current + 1) % STORY_PROMPT_KEYS.length;
}

/** Asset ids referenced by a book draft. */
export function liveBookAssets(book: BookDraft): Set<string> {
  const ids = new Set<string>();
  for (const page of book.pages) {
    if (page.pictureAsset !== null) ids.add(page.pictureAsset);
  }
  return ids;
}
