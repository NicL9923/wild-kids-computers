import { describe, expect, it } from 'vitest';
import { createToyClipboard } from '../../../../app/inputGuards.ts';
import { strings as browserStrings } from '../../desktop/apps/browser/strings.ts';
import { buildDesktop } from '../build.ts';
import { reduce } from '../desktop.ts';
import { listFolder, nodeAtPath } from '../fileSystem.ts';
import {
  canGoBack,
  canGoForward,
  closeTab,
  createBrowser,
  currentPageId,
  DOWNLOADS_FOLDER,
  goAddress,
  goBack,
  goForward,
  MAX_BROWSER_TABS,
  navigateTo,
  openTab,
  switchTab,
} from './toyWeb.ts';
import {
  getToyWebPage,
  isFeedNarrowedTo,
  isFeedWidened,
  isValidBrowserLocation,
  looksLikeRealAddress,
  orderedSearchResults,
  recommendedVideos,
  resolveToyAddress,
  searchPageId,
  TOY_WEB_PAGES,
  TOY_WEB_SEARCH_TOPICS,
} from './toyWebPages.ts';

describe('bundled toy web pages', () => {
  it('ships at least 24 unique original pages with valid links and no real-looking URLs', () => {
    expect(TOY_WEB_PAGES.length).toBeGreaterThanOrEqual(24);
    const ids = TOY_WEB_PAGES.map((page) => page.id);
    expect(new Set(ids).size).toBe(ids.length);

    for (const page of TOY_WEB_PAGES) {
      expect(page.id).toMatch(/^[a-z0-9-]+$/);
      expect(looksLikeRealAddress(page.id)).toBe(false);
      for (const link of page.links) {
        expect(getToyWebPage(link), `${page.id} -> ${link}`).toBeDefined();
      }
      const catalog: Readonly<Record<string, { text: string }>> = browserStrings;
      expect(catalog[`page-${page.id}-title`], `missing title for ${page.id}`).toBeDefined();
      expect(catalog[`page-${page.id}-body`], `missing body for ${page.id}`).toBeDefined();
    }

    for (const entry of Object.values(browserStrings)) {
      expect(looksLikeRealAddress(entry.text), `URL-like string: ${entry.text}`).toBe(false);
      expect(entry.text).not.toMatch(/http|www\.|\.com|\.org|\.net|\.edu|\.gov/i);
    }
  });

  it('gives every search topic valid results, similar snippet lengths, and no position tell', () => {
    const catalog: Readonly<Record<string, { text: string }>> = browserStrings;
    for (const topic of TOY_WEB_SEARCH_TOPICS) {
      const targets = [topic.helpful, topic.ad, ...topic.others];
      expect(new Set(targets).size).toBe(4);
      for (const id of targets) {
        expect(getToyWebPage(id), `${topic.id} -> ${id}`).toBeDefined();
        expect(catalog[`page-${id}-snippet`], `missing snippet for ${id}`).toBeDefined();
      }
      const lengths = targets.map((id) => catalog[`page-${id}-snippet`]?.text.length ?? 0);
      expect(Math.max(...lengths) - Math.min(...lengths)).toBeLessThanOrEqual(12);

      // Across seeds, the helpful result appears in every slot (0, 1, 2, 3).
      const positions = new Set<number>();
      for (let seed = 1; seed <= 80; seed += 1) {
        const order = orderedSearchResults(topic, seed);
        positions.add(order.findIndex((item) => item.kind === 'helpful'));
      }
      expect([...positions].toSorted((a, b) => a - b)).toEqual([0, 1, 2, 3]);
    }
  });

  it('resolves page slugs, search words, and politely catches outside-looking addresses', () => {
    expect(resolveToyAddress('frogs')).toBe(searchPageId('frogs') === 'search:frogs' ? 'frogs' : '');
    expect(resolveToyAddress('  PONDS  ')).toBe('ponds');
    expect(resolveToyAddress('rainbows')).toBe('search:rainbows');
    expect(resolveToyAddress('what do frogs eat')).toBe('search:frogs');
    expect(resolveToyAddress('')).toBe('start');
    expect(resolveToyAddress('https://example.com')).toBe('missing:outside');
    expect(resolveToyAddress('www.something.org')).toBe('missing:outside');
    expect(resolveToyAddress('example.com')).toBe('missing:outside');
    expect(resolveToyAddress('unicorns')).toBe('missing:unknown');
    expect(isValidBrowserLocation('missing:outside')).toBe(true);
    expect(isValidBrowserLocation('search:frogs')).toBe(true);
    expect(isValidBrowserLocation('search:nope')).toBe(false);
  });

  it('narrows toy video suggestions after two taps on one topic and widens them again on another topic', () => {
    const start = recommendedVideos([]);
    expect(new Set(start.map((v) => v.topic)).size).toBe(4);
    expect(isFeedWidened([])).toBe(true);
    expect(isFeedNarrowedTo([], 'space')).toBe(false);

    expect(isFeedNarrowedTo(['space', 'space'], 'space')).toBe(true);
    expect(isFeedWidened(['space', 'space'])).toBe(false);
    expect(recommendedVideos(['space', 'space']).filter((v) => v.topic === 'space')).toHaveLength(3);

    expect(isFeedWidened(['space', 'space', 'music'])).toBe(true);
  });
});

describe('toy browser navigation, tabs, and downloads', () => {
  it('follows links and steps Back and Forward within one tab', () => {
    let browser = createBrowser('frogs');
    expect(canGoBack(browser)).toBe(false);
    const toPonds = navigateTo(browser, 'ponds', 'link');
    expect(toPonds.ok).toBe(true);
    if (!toPonds.ok) return;
    browser = toPonds.browser;
    expect(currentPageId(browser)).toBe('ponds');
    expect(canGoBack(browser)).toBe(true);

    const back = goBack(browser);
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    browser = back.browser;
    expect(currentPageId(browser)).toBe('frogs');
    expect(canGoForward(browser)).toBe(true);

    const forward = goForward(browser);
    expect(forward.ok).toBe(true);
    if (!forward.ok) return;
    expect(currentPageId(forward.browser)).toBe('ponds');
  });

  it('opens, switches, caps, and closes tabs cleanly', () => {
    let browser = createBrowser('start');
    expect(closeTab(browser, browser.activeTabId).ok).toBe(false);

    for (let i = 1; i < MAX_BROWSER_TABS; i += 1) {
      const opened = openTab(browser, 'frogs');
      expect(opened.ok).toBe(true);
      if (!opened.ok) return;
      browser = opened.browser;
    }
    expect(browser.tabs).toHaveLength(MAX_BROWSER_TABS);
    expect(openTab(browser, 'kites').ok).toBe(false);

    const switched = switchTab(browser, 't1');
    expect(switched.ok).toBe(true);
    if (!switched.ok) return;
    expect(currentPageId(switched.browser)).toBe('start');

    const closed = closeTab(switched.browser, 't1');
    expect(closed.ok).toBe(true);
    if (!closed.ok) return;
    expect(closed.browser.tabs).toHaveLength(MAX_BROWSER_TABS - 1);
    expect(currentPageId(closed.browser)).toBe('frogs');
  });

  it('navigates through the address bar', () => {
    const start = createBrowser('start');
    const typed = { ...start, address: { ...start.address, text: 'ponds', anchor: 5, caret: 5 } };
    const result = goAddress(typed);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(currentPageId(result.browser)).toBe('ponds');
    expect(result.navigated?.how).toBe('address');
  });

  it('saves a page note to the toy Downloads folder once without duplicating it', () => {
    const env = { clipboard: createToyClipboard() };
    const start = buildDesktop({ windows: [{ app: 'browser', page: 'frogs' }] });
    const first = reduce(start, { type: 'browser', windowId: 'w1', action: { type: 'download' } }, env);
    expect(first.events).toContainEqual(expect.objectContaining({ type: 'browser-downloaded', name: 'Frog facts' }));
    const folder = nodeAtPath(first.state.fs, DOWNLOADS_FOLDER);
    expect(folder?.kind).toBe('folder');
    if (folder?.kind !== 'folder') return;
    expect(listFolder(first.state.fs, folder.id).map((node) => node.name)).toEqual(['Frog facts']);

    const second = reduce(first.state, { type: 'browser', windowId: 'w1', action: { type: 'download' } }, env);
    expect(listFolder(second.state.fs, folder.id).map((node) => node.name)).toEqual(['Frog facts']);
  });

  it('prefers search results when preferSearch is set, while free play still opens pages by name', () => {
    expect(resolveToyAddress('bees')).toBe('bees');
    expect(resolveToyAddress('bees', { preferSearch: true })).toBe('search:bees');
    expect(resolveToyAddress('frogs', { preferSearch: true })).toBe('search:frogs');
    expect(resolveToyAddress('ponds', { preferSearch: true })).toBe('ponds');
    expect(resolveToyAddress('https://example.com', { preferSearch: true })).toBe('missing:outside');
  });

  it('keeps an unrelated note in Downloads and gives conflicting downloads a distinct name', () => {
    const env = { clipboard: createToyClipboard() };
    const start = buildDesktop({
      files: { Downloads: { 'Whale facts': { kind: 'note', text: 'My own whale poem' } } },
      windows: [{ app: 'browser', page: 'whales' }],
    });
    const first = reduce(start, { type: 'browser', windowId: 'w1', action: { type: 'download' } }, env);
    const folder = nodeAtPath(first.state.fs, DOWNLOADS_FOLDER);
    if (folder?.kind !== 'folder') throw new Error('missing Downloads folder');
    const notes = listFolder(first.state.fs, folder.id);
    expect(notes.map((node) => node.name)).toEqual(['Whale facts', 'Whale facts 2']);
    expect(notes[0]?.kind === 'note' ? notes[0].text : null).toBe('My own whale poem');
    expect(notes[1]?.kind === 'note' ? notes[1].text : null).toContain('Blue whales');
    expect(first.events).toContainEqual(expect.objectContaining({ type: 'browser-downloaded', name: 'Whale facts 2' }));

    // Downloading again reuses the identical downloaded note instead of adding Whale facts 3.
    const second = reduce(first.state, { type: 'browser', windowId: 'w1', action: { type: 'download' } }, env);
    expect(listFolder(second.state.fs, folder.id).map((node) => node.name)).toEqual(['Whale facts', 'Whale facts 2']);
    expect(second.events).toContainEqual(
      expect.objectContaining({ type: 'browser-downloaded', name: 'Whale facts 2' }),
    );
  });
});
