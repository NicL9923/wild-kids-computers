/**
 * Pure state and transitions for the toy web browser app: tabs, per-tab history with Back and
 * Forward, a toy address bar, and saving a page's note into the toy `Downloads` folder.
 * Everything is bundled and offline; no network requests or real addresses exist here.
 */
import { getActiveLocale } from '../../../../core/strings/defineStrings.ts';
import { createEditor, type TextEditorState } from '../textEditor.ts';
import {
  formatToyAddress,
  getToyWebPage,
  isValidBrowserLocation,
  MAX_VIDEO_HISTORY,
  resolveToyAddress,
  START_PAGE_ID,
  TOY_VIDEOS,
  type ToyWebDownload,
  type VideoTopicId,
} from './toyWebPages.ts';

export const MAX_BROWSER_TABS = 5;
const ADDRESS_MAX_LENGTH = 48;
export const MAX_HISTORY_LENGTH = 40;
export const DOWNLOADS_FOLDER = 'Downloads';

export interface BrowserTab {
  readonly id: string;
  readonly history: readonly string[];
  /** Index inside `history` of the page this tab shows now. */
  readonly index: number;
}

export interface BrowserState {
  readonly kind: 'browser';
  readonly tabs: readonly BrowserTab[];
  readonly activeTabId: string;
  readonly address: TextEditorState;
  readonly nextTabId: number;
  /** Controls the order of the four results on a search page. Optional for older saves. */
  readonly searchSeed?: number;
  /** When true, typed search keywords show the search results list before matching a page id. */
  readonly preferSearch?: boolean;
  /** Recent toy video topics tapped on the `videos` page, driving the transparent Up next shelf. */
  readonly videoHistory?: readonly VideoTopicId[];
}

export type BrowserNavigateHow = 'link' | 'address' | 'back' | 'forward' | 'search' | 'home';

export type BrowserAction =
  | { readonly type: 'navigate'; readonly pageId: string; readonly how: 'link' | 'search' | 'home' }
  | { readonly type: 'go-address' }
  | { readonly type: 'back' }
  | { readonly type: 'forward' }
  | { readonly type: 'new-tab'; readonly pageId?: string }
  | { readonly type: 'close-tab'; readonly tabId: string }
  | { readonly type: 'switch-tab'; readonly tabId: string }
  | { readonly type: 'download' }
  | { readonly type: 'watch-video'; readonly videoId: string; readonly topic: VideoTopicId }
  | { readonly type: 'reset-feed' };

function addressEditor(pageId: string): TextEditorState {
  return createEditor({ text: formatToyAddress(pageId, getActiveLocale()), maxLength: ADDRESS_MAX_LENGTH });
}

export function activeTab(browser: BrowserState): BrowserTab {
  return browser.tabs.find((tab) => tab.id === browser.activeTabId) ?? browser.tabs[0] ?? defaultTab(START_PAGE_ID);
}

export function currentPageId(browser: BrowserState): string {
  const tab = activeTab(browser);
  return tab.history[tab.index] ?? START_PAGE_ID;
}

export function canGoBack(browser: BrowserState): boolean {
  return activeTab(browser).index > 0;
}

export function canGoForward(browser: BrowserState): boolean {
  const tab = activeTab(browser);
  return tab.index < tab.history.length - 1;
}

function defaultTab(pageId: string): BrowserTab {
  return { id: 't1', history: [isValidBrowserLocation(pageId) ? pageId : START_PAGE_ID], index: 0 };
}

export function createBrowser(
  initialPageId: string = START_PAGE_ID,
  searchSeed = 1,
  preferSearch = false,
): BrowserState {
  const start = isValidBrowserLocation(initialPageId) ? initialPageId : START_PAGE_ID;
  return {
    kind: 'browser',
    tabs: [defaultTab(start)],
    activeTabId: 't1',
    address: addressEditor(start),
    nextTabId: 2,
    searchSeed,
    ...(preferSearch ? { preferSearch: true } : {}),
  };
}

/** Updates a tab's history when visiting `pageId`, capping history length. */
function pushPage(tab: BrowserTab, pageId: string): BrowserTab {
  const kept = tab.history.slice(0, tab.index + 1);
  if (kept.at(-1) === pageId) return tab;
  const nextHistory = [...kept, pageId];
  if (nextHistory.length <= MAX_HISTORY_LENGTH) {
    return { ...tab, history: nextHistory, index: nextHistory.length - 1 };
  }
  const trimmed = nextHistory.slice(nextHistory.length - MAX_HISTORY_LENGTH);
  return { ...tab, history: trimmed, index: trimmed.length - 1 };
}

function replaceTab(browser: BrowserState, updated: BrowserTab): BrowserState {
  return {
    ...browser,
    tabs: browser.tabs.map((tab) => (tab.id === updated.id ? updated : tab)),
  };
}

export type BrowserResult =
  | {
      readonly ok: true;
      readonly browser: BrowserState;
      readonly navigated?: { readonly tabId: string; readonly pageId: string; readonly how: BrowserNavigateHow };
      readonly tabOpened?: string;
      readonly tabClosed?: string;
      readonly tabSwitched?: string;
      readonly videoWatched?: { readonly videoId: string; readonly topic: VideoTopicId };
      readonly feedReset?: true;
    }
  | { readonly ok: false };

export function navigateTo(browser: BrowserState, rawPageId: string, how: BrowserNavigateHow): BrowserResult {
  const pageId = isValidBrowserLocation(rawPageId) ? rawPageId : START_PAGE_ID;
  const tab = activeTab(browser);
  const updated = pushPage(tab, pageId);
  const next: BrowserState = {
    ...replaceTab(browser, updated),
    address: addressEditor(pageId),
  };
  return { ok: true, browser: next, navigated: { tabId: tab.id, pageId, how } };
}

export function goAddress(browser: BrowserState): BrowserResult {
  const pageId = resolveToyAddress(
    browser.address.text,
    browser.preferSearch === undefined ? undefined : { preferSearch: browser.preferSearch },
  );
  return navigateTo(browser, pageId, 'address');
}

export function goBack(browser: BrowserState): BrowserResult {
  const tab = activeTab(browser);
  if (tab.index <= 0) return { ok: false };
  const index = tab.index - 1;
  const pageId = tab.history[index] ?? START_PAGE_ID;
  const next: BrowserState = {
    ...replaceTab(browser, { ...tab, index }),
    address: addressEditor(pageId),
  };
  return { ok: true, browser: next, navigated: { tabId: tab.id, pageId, how: 'back' } };
}

export function goForward(browser: BrowserState): BrowserResult {
  const tab = activeTab(browser);
  if (tab.index >= tab.history.length - 1) return { ok: false };
  const index = tab.index + 1;
  const pageId = tab.history[index] ?? START_PAGE_ID;
  const next: BrowserState = {
    ...replaceTab(browser, { ...tab, index }),
    address: addressEditor(pageId),
  };
  return { ok: true, browser: next, navigated: { tabId: tab.id, pageId, how: 'forward' } };
}

export function openTab(browser: BrowserState, rawPageId: string = START_PAGE_ID): BrowserResult {
  if (browser.tabs.length >= MAX_BROWSER_TABS) return { ok: false };
  const pageId = isValidBrowserLocation(rawPageId) ? rawPageId : START_PAGE_ID;
  const tabId = `t${String(browser.nextTabId)}`;
  const tab: BrowserTab = { id: tabId, history: [pageId], index: 0 };
  const next: BrowserState = {
    ...browser,
    tabs: [...browser.tabs, tab],
    activeTabId: tabId,
    address: addressEditor(pageId),
    nextTabId: browser.nextTabId + 1,
  };
  return { ok: true, browser: next, tabOpened: tabId };
}

export function closeTab(browser: BrowserState, tabId: string): BrowserResult {
  if (browser.tabs.length <= 1) return { ok: false };
  const index = browser.tabs.findIndex((tab) => tab.id === tabId);
  if (index < 0) return { ok: false };
  const tabs = browser.tabs.filter((tab) => tab.id !== tabId);
  const nextActive =
    browser.activeTabId === tabId ? (tabs[Math.min(index, tabs.length - 1)] ?? tabs[0]) : activeTab(browser);
  if (nextActive === undefined) return { ok: false };
  const pageId = nextActive.history[nextActive.index] ?? START_PAGE_ID;
  const next: BrowserState = {
    ...browser,
    tabs,
    activeTabId: nextActive.id,
    address: addressEditor(pageId),
  };
  return { ok: true, browser: next, tabClosed: tabId };
}

export function switchTab(browser: BrowserState, tabId: string): BrowserResult {
  const target = browser.tabs.find((tab) => tab.id === tabId);
  if (target === undefined) return { ok: false };
  if (target.id === browser.activeTabId) return { ok: true, browser };
  const pageId = target.history[target.index] ?? START_PAGE_ID;
  const next: BrowserState = {
    ...browser,
    activeTabId: target.id,
    address: addressEditor(pageId),
  };
  return { ok: true, browser: next, tabSwitched: target.id };
}

export function watchVideo(browser: BrowserState, videoId: string, topic: VideoTopicId): BrowserResult {
  const found = TOY_VIDEOS.find((video) => video.id === videoId && video.topic === topic);
  if (found === undefined) return { ok: false };
  const nextHistory = [...(browser.videoHistory ?? []), topic].slice(-MAX_VIDEO_HISTORY);
  return {
    ok: true,
    browser: { ...browser, videoHistory: nextHistory },
    videoWatched: { videoId, topic },
  };
}

export function resetFeed(browser: BrowserState): BrowserResult {
  return {
    ok: true,
    browser: { ...browser, videoHistory: [] },
    feedReset: true,
  };
}

export function downloadForPage(pageId: string): ToyWebDownload | undefined {
  const page = getToyWebPage(pageId);
  if (page === undefined) return undefined;
  return getActiveLocale() === 'es' ? (page.downloadEs ?? page.download) : page.download;
}
