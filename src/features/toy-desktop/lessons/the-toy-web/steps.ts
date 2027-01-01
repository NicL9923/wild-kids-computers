import type { SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import type { HighlightTarget } from '../../desktop/parts.ts';
import { currentPageId } from '../../model/apps/toyWeb.ts';
import {
  getSearchTopic,
  isFeedNarrowedTo,
  isFeedWidened,
  searchPageId,
  VIDEO_TOPICS,
} from '../../model/apps/toyWebPages.ts';
import { displayNodeLabel, getNode, HOME_ID, isTrashed } from '../../model/fileSystem.ts';
import type { DesktopEvent } from '../../model/events.ts';
import { hasEvent, windowsOf } from '../../model/goals.ts';
import { findWindow, type DesktopState } from '../../model/state.ts';
import { appIconHint, windowBlock } from '../harness/hints.ts';
import type { LessonStep } from '../harness/lesson.ts';
import type { ToyWebLevel } from './level.ts';
import { strings } from './strings.ts';

const LINK_LINES: Readonly<Record<string, { mouse: SpokenHandle; touch: SpokenHandle }>> = {
  ponds: { mouse: strings.linkPonds, touch: strings.linkPondsTouch },
  tadpoles: { mouse: strings.linkTadpoles, touch: strings.linkTadpolesTouch },
  wind: { mouse: strings.linkWind, touch: strings.linkWindTouch },
  clouds: { mouse: strings.linkClouds, touch: strings.linkCloudsTouch },
  bats: { mouse: strings.linkBats, touch: strings.linkBatsTouch },
  flowers: { mouse: strings.linkFlowers, touch: strings.linkFlowersTouch },
  icebergs: { mouse: strings.linkIcebergs, touch: strings.linkIcebergsTouch },
  moon: { mouse: strings.linkMoon, touch: strings.linkMoonTouch },
  rocks: { mouse: strings.linkRocks, touch: strings.linkRocksTouch },
};

const TYPE_LINES: Readonly<Record<string, SpokenHandle>> = {
  frogs: strings.typeFrogs,
  kites: strings.typeKites,
  owls: strings.typeOwls,
  bees: strings.typeBees,
  stars: strings.typeStars,
  penguins: strings.typePenguins,
  whales: strings.typeWhales,
  tadpoles: strings.typeTadpoles,
  rainbows: strings.typeRainbows,
  volcanoes: strings.typeVolcanoes,
};

const SEARCH_QUESTIONS: Readonly<Record<string, SpokenHandle>> = {
  frogs: strings.askFrogs,
  bees: strings.askBees,
  whales: strings.askWhales,
  penguins: strings.askPenguins,
  tadpoles: strings.askTadpoles,
  rainbows: strings.askRainbows,
};

const DOWNLOAD_LINES: Readonly<Record<string, SpokenHandle>> = {
  frogs: strings.downloadFrogs,
  ponds: strings.downloadPonds,
  kites: strings.downloadKites,
  owls: strings.downloadOwls,
  stars: strings.downloadStars,
  bees: strings.downloadBees,
  penguins: strings.downloadPenguins,
  whales: strings.downloadWhales,
};

const FEED_NARROW_LINES: Readonly<Record<string, SpokenHandle>> = {
  animals: strings.feedTapAnimals,
  space: strings.feedTapSpace,
  crafts: strings.feedTapCrafts,
  music: strings.feedTapMusic,
};

function browserVideoHistory(state: DesktopState) {
  const browser = windowsOf(state, 'browser').at(-1);
  return browser?.app.kind === 'browser' ? (browser.app.videoHistory ?? []) : [];
}

function browserOnPage(state: DesktopState, pageId: string): boolean {
  return state.windows.some((window) => window.app.kind === 'browser' && currentPageId(window.app) === pageId);
}

function inBrowser(state: DesktopState, level: ToyWebLevel, point: (pageId: string) => HighlightTarget) {
  const window = windowsOf(state, 'browser').at(-1);
  if (window === undefined || window.app.kind !== 'browser') return appIconHint(state, level.parts, 'browser');
  return windowBlock(state, level.parts, window.id) ?? point(currentPageId(window.app));
}

interface SavedDownloadCopy {
  readonly id: string;
  readonly text: string;
}

function readDownloadedCopies(memory?: Readonly<Record<string, string>>): SavedDownloadCopy[] {
  const raw = memory?.downloadedCopies;
  if (raw === undefined) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item: unknown): item is SavedDownloadCopy =>
        typeof item === 'object' &&
        item !== null &&
        'id' in item &&
        'text' in item &&
        typeof item.id === 'string' &&
        typeof item.text === 'string',
    );
  } catch {
    return [];
  }
}

function rememberedDownloadId(memory?: Readonly<Record<string, string>>): string | null {
  return memory?.downloadedNodeId ?? null;
}

function recordTargetDownloads(
  targetPage: string,
  events: readonly DesktopEvent[],
  state: DesktopState,
  memory?: Readonly<Record<string, string>>,
): Readonly<Record<string, string>> | null {
  const matches = events.filter((each) => each.type === 'browser-downloaded' && each.pageId === targetPage);
  if (matches.length === 0) return null;
  const copies = readDownloadedCopies(memory);
  let latestId = rememberedDownloadId(memory);
  for (const event of matches) {
    if (event.type !== 'browser-downloaded') continue;
    const node = getNode(state.fs, event.nodeId);
    if (node?.kind !== 'note') continue;
    latestId = event.nodeId;
    const existingIndex = copies.findIndex((copy) => copy.id === event.nodeId);
    const entry: SavedDownloadCopy = { id: event.nodeId, text: node.text };
    if (existingIndex >= 0) copies[existingIndex] = entry;
    else copies.push(entry);
  }
  if (latestId === null) return null;
  return { downloadedNodeId: latestId, downloadedCopies: JSON.stringify(copies) };
}

function isWholeInFolder(state: DesktopState, copy: SavedDownloadCopy, folderId: string | null): boolean {
  if (folderId === null) return false;
  const node = getNode(state.fs, copy.id);
  return (
    node?.kind === 'note' && node.parentId === folderId && !isTrashed(state.fs, copy.id) && node.text === copy.text
  );
}

function typeLine(id: string): SpokenHandle {
  return TYPE_LINES[id] ?? strings.instruction;
}

function searchSteps(level: ToyWebLevel, typeFirst: boolean): LessonStep[] {
  const topic = level.topicId === null ? undefined : getSearchTopic(level.topicId);
  const searchId = topic === undefined ? level.startPage : searchPageId(topic.id);
  const wrongPages = new Set(topic === undefined ? [] : [topic.ad, ...topic.others]);
  const pickStep: LessonStep = {
    instruction:
      level.topicId === null ? strings.instruction : (SEARCH_QUESTIONS[level.topicId] ?? strings.instruction),
    done: (_state, events) =>
      hasEvent(events, 'browser-navigated', (event) => event.how === 'search' && event.pageId === level.targetPage),
    wrong: ({ events }) =>
      hasEvent(events, 'browser-navigated', (event) => event.how === 'search' && wrongPages.has(event.pageId)),
    nudge: strings.wrongResult,
    hint: (state) =>
      inBrowser(state, level, (pageId) => {
        if (pageId === searchId) return { kind: 'key', key: `browser:result:${level.targetPage}` };
        if (wrongPages.has(pageId)) return { kind: 'key', key: 'browser:back' };
        return { kind: 'key', key: 'browser:address' };
      }),
  };
  if (!typeFirst) return [pickStep];
  return [
    {
      instruction: level.topicId === null ? strings.instruction : typeLine(level.topicId),
      done: (state) => browserOnPage(state, searchId),
      hint: (state) => inBrowser(state, level, () => ({ kind: 'key', key: 'browser:address' })),
    },
    pickStep,
  ];
}

function downloadSteps(level: ToyWebLevel, stepOffset = 0): LessonStep[] {
  const folderId = level.downloadsFolderId;
  const startFolder = folderId === null ? undefined : getNode(level.desktop.fs, folderId);
  const downloadsFolderInPlace = (state: DesktopState) => {
    if (folderId === null || startFolder === undefined) return false;
    const now = getNode(state.fs, folderId);
    return (
      now !== undefined &&
      now.kind === 'folder' &&
      now.parentId === HOME_ID &&
      !isTrashed(state.fs, folderId) &&
      now.name === startFolder.name &&
      displayNodeLabel(state.fs, now) === displayNodeLabel(level.desktop.fs, startFolder)
    );
  };
  const remember = (events: readonly DesktopEvent[], state: DesktopState, memory?: Readonly<Record<string, string>>) =>
    recordTargetDownloads(level.targetPage, events, state, memory);
  return [
    {
      instruction: DOWNLOAD_LINES[level.targetPage] ?? strings.instruction,
      // Only a real download event for this round's page completes this step; names and text never count.
      done: (_state, events) => hasEvent(events, 'browser-downloaded', (event) => event.pageId === level.targetPage),
      possible: downloadsFolderInPlace,
      remember,
      hint: (state) =>
        inBrowser(state, level, (pageId) =>
          pageId === level.targetPage
            ? { kind: 'key', key: 'browser:download' }
            : { kind: 'key', key: 'browser:address' },
        ),
    },
    {
      instruction: strings.openDownloads,
      remember,
      done: (state, events, memory) => {
        if (!downloadsFolderInPlace(state)) return false;
        const copies = readDownloadedCopies(memory);
        const wholeIds = new Set(copies.filter((copy) => isWholeInFolder(state, copy, folderId)).map((c) => c.id));
        if (wholeIds.size === 0) return false;
        const showsWholeNote = (windowId: string) => {
          const app = findWindow(state, windowId)?.app;
          return app?.kind === 'notepad' && app.fileId !== null && wholeIds.has(app.fileId);
        };
        // Require an actual open or focus event so Save As overwriting a note never counts as opening it.
        return (
          hasEvent(events, 'file-opened', (event) => wholeIds.has(event.nodeId)) ||
          hasEvent(events, 'window-focused', (event) => showsWholeNote(event.windowId))
        );
      },
      possible: (state, _clipboard, memory) => {
        if (!downloadsFolderInPlace(state)) return false;
        const latestId = rememberedDownloadId(memory);
        const latest = readDownloadedCopies(memory).find((copy) => copy.id === latestId);
        return latest !== undefined && isWholeInFolder(state, latest, folderId);
      },
      backToStep: (state) => (downloadsFolderInPlace(state) ? stepOffset : null),
      hint: (state, memory) => {
        const explorer = windowsOf(state, 'file-explorer').at(-1);
        if (explorer === undefined) return appIconHint(state, level.parts, 'file-explorer');
        const blocked = windowBlock(state, level.parts, explorer.id);
        if (blocked !== null) return blocked;
        const nodeId = rememberedDownloadId(memory);
        if (explorer.app.kind !== 'file-explorer') return null;
        if (folderId !== null && explorer.app.folderId === folderId && nodeId !== null) {
          return { kind: 'key', key: `item:${nodeId}` };
        }
        if (folderId !== null) return { kind: 'key', key: `item:${folderId}` };
        return null;
      },
    },
  ];
}

function feedSteps(level: ToyWebLevel): LessonStep[] {
  const targetTopic = level.feedTopic ?? 'animals';
  const otherTopic = VIDEO_TOPICS.find((topic) => topic !== targetTopic) ?? 'space';
  return [
    {
      instruction: FEED_NARROW_LINES[targetTopic] ?? strings.feedTapAnimals,
      done: (state) => browserOnPage(state, 'videos') && isFeedNarrowedTo(browserVideoHistory(state), targetTopic),
      hint: (state) =>
        inBrowser(state, level, (pageId) =>
          pageId === 'videos'
            ? { kind: 'key', key: `browser:video:${targetTopic}` }
            : { kind: 'key', key: 'browser:address' },
        ),
    },
    {
      instruction: strings.feedWidenNow,
      done: (state, events) => {
        if (!browserOnPage(state, 'videos')) return false;
        const history = browserVideoHistory(state);
        const interacted =
          hasEvent(events, 'browser-feed-reset') ||
          hasEvent(events, 'browser-video-watched', (event) => event.topic !== targetTopic);
        return interacted && isFeedWidened(history);
      },
      hint: (state) =>
        inBrowser(state, level, (pageId) =>
          pageId === 'videos'
            ? { kind: 'key', key: `browser:browse:${otherTopic}` }
            : { kind: 'key', key: 'browser:address' },
        ),
    },
  ];
}

export function toyWebSteps(level: ToyWebLevel, touch = false): LessonStep[] {
  const linkLine = (to: string) => {
    const pair = LINK_LINES[to];
    if (pair === undefined) return strings.instruction;
    return touch ? pair.touch : pair.mouse;
  };

  switch (level.mode) {
    case 'link':
      return [
        {
          instruction: linkLine(level.targetPage),
          done: (state) => browserOnPage(state, level.targetPage),
          hint: (state) =>
            inBrowser(state, level, (pageId) =>
              pageId === level.startPage
                ? { kind: 'key', key: `browser:link:${level.targetPage}` }
                : { kind: 'key', key: 'browser:address' },
            ),
        },
      ];
    case 'link-back':
      return [
        {
          instruction: linkLine(level.targetPage),
          done: (state) => browserOnPage(state, level.targetPage),
          hint: (state) =>
            inBrowser(state, level, (pageId) =>
              pageId === level.startPage
                ? { kind: 'key', key: `browser:link:${level.targetPage}` }
                : { kind: 'key', key: 'browser:address' },
            ),
        },
        {
          instruction: strings.goBack,
          done: (state, events) =>
            hasEvent(
              events,
              'browser-navigated',
              (event) => event.how === 'back' && event.pageId === level.startPage,
            ) ||
            (events.length === 0 && browserOnPage(state, level.startPage)),
          hint: (state) => inBrowser(state, level, () => ({ kind: 'key', key: 'browser:back' })),
        },
      ];
    case 'address':
      return [
        {
          instruction: typeLine(level.targetPage),
          done: (state) => browserOnPage(state, level.targetPage),
          hint: (state) => inBrowser(state, level, () => ({ kind: 'key', key: 'browser:address' })),
        },
      ];
    case 'new-tab':
      return [
        {
          instruction: strings.openNewTab,
          done: (state, events) =>
            hasEvent(events, 'browser-tab-opened') ||
            state.windows.some((window) => window.app.kind === 'browser' && window.app.tabs.length >= 2),
          hint: (state) => inBrowser(state, level, () => ({ kind: 'key', key: 'browser:new-tab' })),
        },
        {
          instruction: typeLine(level.targetPage),
          done: (state) => browserOnPage(state, level.targetPage),
          hint: (state) => inBrowser(state, level, () => ({ kind: 'key', key: 'browser:address' })),
        },
      ];
    case 'search':
      return searchSteps(level, false);
    case 'search-type':
      return searchSteps(level, true);
    case 'download':
      return downloadSteps(level, 0);
    case 'feed':
      return feedSteps(level);
    case 'search-download':
      return [...searchSteps(level, true), ...downloadSteps(level, 2)];
    case 'feed-and-tab':
      return [
        {
          instruction: touch ? strings.openVideosTouch : strings.openVideos,
          done: (state) => browserOnPage(state, 'videos'),
          hint: (state) =>
            inBrowser(state, level, (pageId) =>
              pageId === level.startPage
                ? { kind: 'key', key: 'browser:link:videos' }
                : { kind: 'key', key: 'browser:address' },
            ),
        },
        ...feedSteps(level),
        {
          instruction: strings.openNewTab,
          done: (state, events) =>
            hasEvent(events, 'browser-tab-opened') ||
            state.windows.some((window) => window.app.kind === 'browser' && window.app.tabs.length >= 2),
          hint: (state) => inBrowser(state, level, () => ({ kind: 'key', key: 'browser:new-tab' })),
        },
        {
          instruction: typeLine(level.targetPage),
          done: (state) => browserOnPage(state, level.targetPage),
          hint: (state) => inBrowser(state, level, () => ({ kind: 'key', key: 'browser:address' })),
        },
      ];
    default:
      return level.mode satisfies never;
  }
}
