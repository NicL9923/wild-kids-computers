import type { SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import type { HighlightTarget } from '../../desktop/parts.ts';
import { currentPageId } from '../../model/apps/toyWeb.ts';
import { getSearchTopic, getToyWebPage, searchPageId } from '../../model/apps/toyWebPages.ts';
import { findSystemFolder, isTrashed, listFolder } from '../../model/fileSystem.ts';
import { hasEvent, windowsOf } from '../../model/goals.ts';
import { sameName } from '../../model/names.ts';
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

function browserOnPage(state: DesktopState, pageId: string): boolean {
  return state.windows.some((window) => window.app.kind === 'browser' && currentPageId(window.app) === pageId);
}

function inBrowser(state: DesktopState, level: ToyWebLevel, point: (pageId: string) => HighlightTarget) {
  const window = windowsOf(state, 'browser').at(-1);
  if (window === undefined || window.app.kind !== 'browser') return appIconHint(state, level.parts, 'browser');
  return windowBlock(state, level.parts, window.id) ?? point(currentPageId(window.app));
}

function downloadedNodeId(state: DesktopState, pageId: string, name: string): string | null {
  const folder = findSystemFolder(state.fs, 'downloads');
  if (folder?.kind !== 'folder') return null;
  const page = getToyWebPage(pageId);
  const candidates = [page?.download, page?.downloadEs].filter((item) => item !== undefined);
  const names = new Set([name, ...candidates.map((item) => item.name)]);
  const texts = new Set(candidates.map((item) => item.text));
  const notes = listFolder(state.fs, folder.id).filter((node) => node.kind === 'note');
  const byText = notes.find((node) => texts.has(node.text));
  if (byText !== undefined) return byText.id;
  const byName = notes.find((node) =>
    Array.from(names).some((candidate) => candidate !== '' && sameName(node.name, candidate)),
  );
  return byName?.id ?? null;
}

function typeLine(id: string): SpokenHandle {
  return TYPE_LINES[id] ?? strings.instruction;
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
    case 'search-type': {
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
      if (level.mode === 'search') return [pickStep];
      return [
        {
          instruction: level.topicId === null ? strings.instruction : typeLine(level.topicId),
          done: (state) => browserOnPage(state, searchId),
          hint: (state) => inBrowser(state, level, () => ({ kind: 'key', key: 'browser:address' })),
        },
        pickStep,
      ];
    }
    case 'download': {
      const name = level.downloadName ?? '';
      return [
        {
          instruction: DOWNLOAD_LINES[level.targetPage] ?? strings.instruction,
          done: (state, events) =>
            hasEvent(events, 'browser-downloaded', (event) => event.pageId === level.targetPage) ||
            downloadedNodeId(state, level.targetPage, name) !== null,
          hint: (state) =>
            inBrowser(state, level, (pageId) =>
              pageId === level.targetPage
                ? { kind: 'key', key: 'browser:download' }
                : { kind: 'key', key: 'browser:address' },
            ),
        },
        {
          instruction: strings.openDownloads,
          done: (state, events) => {
            const nodeId = downloadedNodeId(state, level.targetPage, name);
            if (nodeId === null) return false;
            const showsNote = (windowId: string) => {
              const app = findWindow(state, windowId)?.app;
              return app?.kind === 'notepad' && app.fileId === nodeId;
            };
            return (
              (state.focusedWindowId !== null && showsNote(state.focusedWindowId)) ||
              hasEvent(events, 'file-opened', (event) => event.nodeId === nodeId) ||
              hasEvent(events, 'window-focused', (event) => showsNote(event.windowId))
            );
          },
          possible: (state) => {
            const nodeId = downloadedNodeId(state, level.targetPage, name);
            return nodeId !== null && !isTrashed(state.fs, nodeId);
          },
          hint: (state) => {
            const explorer = windowsOf(state, 'file-explorer').at(-1);
            if (explorer === undefined) return appIconHint(state, level.parts, 'file-explorer');
            const blocked = windowBlock(state, level.parts, explorer.id);
            if (blocked !== null) return blocked;
            const folder = findSystemFolder(state.fs, 'downloads');
            const nodeId = downloadedNodeId(state, level.targetPage, name);
            if (explorer.app.kind !== 'file-explorer') return null;
            if (folder !== undefined && explorer.app.folderId === folder.id && nodeId !== null) {
              return { kind: 'key', key: `item:${nodeId}` };
            }
            if (folder !== undefined) return { kind: 'key', key: `item:${folder.id}` };
            return null;
          },
        },
      ];
    }
    default:
      return level.mode satisfies never;
  }
}
