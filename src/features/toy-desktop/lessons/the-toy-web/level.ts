import { createRandom } from '../../../../core/activityKit/random.ts';
import type { Band } from '../../../../core/bands.ts';
import type { DesktopParts } from '../../desktop/parts.ts';
import { downloadForPage, DOWNLOADS_FOLDER } from '../../model/apps/toyWeb.ts';
import {
  DOWNLOADABLE_PAGES,
  searchPageId,
  START_PAGE_ID,
  TOY_WEB_SEARCH_TOPICS,
  VIDEO_TOPICS,
  type ToyWebPageId,
  type ToyWebSearchTopicId,
  type VideoTopicId,
} from '../../model/apps/toyWebPages.ts';
import { buildDesktop, pathId } from '../../model/build.ts';
import { LESSON_DESKTOP_SIZE, type LessonLevel } from '../harness/lesson.ts';

type ToyWebMode =
  | 'link'
  | 'link-back'
  | 'address'
  | 'new-tab'
  | 'search'
  | 'search-type'
  | 'download'
  | 'feed'
  | 'search-download'
  | 'feed-and-tab';

interface LinkPair {
  readonly from: ToyWebPageId;
  readonly to: ToyWebPageId;
}

const LINK_PAIRS: readonly LinkPair[] = [
  { from: 'frogs', to: 'ponds' },
  { from: 'frogs', to: 'tadpoles' },
  { from: 'kites', to: 'wind' },
  { from: 'kites', to: 'clouds' },
  { from: 'owls', to: 'bats' },
  { from: 'bees', to: 'flowers' },
  { from: 'penguins', to: 'icebergs' },
  { from: 'stars', to: 'moon' },
  { from: 'volcanoes', to: 'rocks' },
];

const ADDRESS_TARGETS = ['frogs', 'kites', 'owls', 'bees', 'stars', 'penguins', 'whales', 'volcanoes'] as const;

export interface ToyWebLevel extends LessonLevel {
  readonly mode: ToyWebMode;
  readonly startPage: string;
  readonly targetPage: string;
  readonly topicId: ToyWebSearchTopicId | null;
  readonly feedTopic: VideoTopicId | null;
  readonly searchSeed: number;
  readonly downloadName: string | null;
  readonly downloadsFolderId: string | null;
}

const MODES_BY_DIFFICULTY: Readonly<Record<number, readonly ToyWebMode[]>> = {
  1: ['link'],
  2: ['link-back'],
  3: ['address', 'new-tab'],
  4: ['search', 'new-tab'],
  5: ['search-type', 'search'],
  6: ['download'],
  7: ['feed'],
  8: ['search-download', 'feed-and-tab'],
};

const SEARCH_DOWNLOAD_TOPICS = TOY_WEB_SEARCH_TOPICS.filter((topic) =>
  (DOWNLOADABLE_PAGES as readonly string[]).includes(topic.helpful),
);

function clampDifficulty(difficulty: number): number {
  return Math.min(Math.max(Math.round(difficulty), 1), 8);
}

function partsFor(mode: ToyWebMode): DesktopParts {
  const needsFiles = mode === 'download' || mode === 'search-download';
  return {
    icons: needsFiles ? [{ app: 'browser' }, { app: 'file-explorer' }] : [{ app: 'browser' }],
    launcher: [],
    windowControls: ['close'],
    resize: false,
    systemSound: false,
    hiddenCommands: ['empty-trash', 'rename'],
  };
}

export function generateLevel(seed: number, difficulty: number, band: Band): ToyWebLevel {
  const random = createRandom(seed);
  const clamped = clampDifficulty(difficulty);
  // Band 6 to 8 focuses on links, Back, address bar, and tabs; search ads and downloads start at 9 to 12.
  const choices: readonly ToyWebMode[] =
    band === 'band-6-8'
      ? clamped <= 1
        ? ['link']
        : clamped === 2
          ? ['link-back']
          : clamped === 3
            ? ['address']
            : ['new-tab']
      : (MODES_BY_DIFFICULTY[clamped] ?? ['search']);
  const mode = random.pick(choices);
  const searchSeed = random.int(1, 100_000);

  let startPage: string = START_PAGE_ID;
  let targetPage: string = 'frogs';
  let topicId: ToyWebSearchTopicId | null = null;
  let feedTopic: VideoTopicId | null = null;
  let downloadName: string | null = null;

  switch (mode) {
    case 'link':
    case 'link-back': {
      const pair = random.pick(LINK_PAIRS);
      startPage = pair.from;
      targetPage = pair.to;
      break;
    }
    case 'address':
    case 'new-tab': {
      startPage = START_PAGE_ID;
      targetPage = random.pick(ADDRESS_TARGETS);
      break;
    }
    case 'search': {
      const topic = random.pick(TOY_WEB_SEARCH_TOPICS);
      topicId = topic.id;
      startPage = searchPageId(topic.id);
      targetPage = topic.helpful;
      break;
    }
    case 'search-type': {
      const topic = random.pick(TOY_WEB_SEARCH_TOPICS);
      topicId = topic.id;
      startPage = START_PAGE_ID;
      targetPage = topic.helpful;
      break;
    }
    case 'download': {
      const pageId = random.pick(DOWNLOADABLE_PAGES);
      startPage = pageId;
      targetPage = pageId;
      downloadName = downloadForPage(pageId)?.name ?? null;
      break;
    }
    case 'feed': {
      startPage = 'videos';
      targetPage = 'videos';
      feedTopic = random.pick(VIDEO_TOPICS);
      break;
    }
    case 'search-download': {
      const topic = random.pick(SEARCH_DOWNLOAD_TOPICS);
      topicId = topic.id;
      startPage = START_PAGE_ID;
      targetPage = topic.helpful;
      downloadName = downloadForPage(topic.helpful)?.name ?? null;
      break;
    }
    case 'feed-and-tab': {
      startPage = START_PAGE_ID;
      targetPage = random.pick(ADDRESS_TARGETS);
      feedTopic = random.pick(VIDEO_TOPICS);
      break;
    }
    default:
      mode satisfies never;
  }

  const preferSearch = mode === 'search-type' || mode === 'search' || mode === 'search-download';
  const needsDownloads = mode === 'download' || mode === 'search-download';
  const desktop = buildDesktop({
    size: LESSON_DESKTOP_SIZE,
    ...(needsDownloads ? { files: { [DOWNLOADS_FOLDER]: {} } } : {}),
    browserDefaults: { searchSeed, ...(preferSearch ? { preferSearch: true } : {}) },
    windows: [
      {
        app: 'browser',
        page: startPage,
        searchSeed,
        preferSearch,
        at: { x: 16, y: 12 },
        size: { width: 820, height: 616 },
      },
    ],
  });
  const downloadsFolderId = needsDownloads ? pathId(desktop, DOWNLOADS_FOLDER) : null;

  return {
    mode,
    startPage,
    targetPage,
    topicId,
    feedTopic,
    searchSeed,
    downloadName,
    downloadsFolderId,
    parts: partsFor(mode),
    desktop,
  };
}
