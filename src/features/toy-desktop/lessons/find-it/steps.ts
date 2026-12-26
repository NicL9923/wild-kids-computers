import type { SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import type { HighlightTarget } from '../../desktop/parts.ts';
import { explorerItems } from '../../model/desktop.ts';
import { isTrashed } from '../../model/fileSystem.ts';
import { hasEvent, windowsOf } from '../../model/goals.ts';
import { findWindow, type DesktopState } from '../../model/state.ts';
import { explorers } from '../harness/explorerGoals.ts';
import { appIconHint, windowBlock } from '../harness/hints.ts';
import type { LessonStep } from '../harness/lesson.ts';
import type { FindItLevel } from './level.ts';
import { strings } from './strings.ts';

/** The instruction for each file in `TARGETS`, in the same order. */
export const FIND: readonly SpokenHandle[] = [
  strings.findKitePlan,
  strings.findOwlFacts,
  strings.findCakeRecipe,
  strings.findFrogSong,
  strings.findMoonDance,
  strings.findBoatTrip,
  strings.findRedTractor,
  strings.findFoxDen,
];

/** The open instruction for each file in `TARGETS`, in the same order. */
export const OPEN: readonly SpokenHandle[] = [
  strings.openKitePlan,
  strings.openOwlFacts,
  strings.openCakeRecipe,
  strings.openFrogSong,
  strings.openMoonDance,
  strings.openBoatTrip,
  strings.openRedTractor,
  strings.openFoxDen,
];

const OPEN_TOUCH: readonly SpokenHandle[] = [
  strings.openKitePlanTouch,
  strings.openOwlFactsTouch,
  strings.openCakeRecipeTouch,
  strings.openFrogSongTouch,
  strings.openMoonDanceTouch,
  strings.openBoatTripTouch,
  strings.openRedTractorTouch,
  strings.openFoxDenTouch,
];

/** A search this short has been narrowed down: the file and its two look-alikes. */
const NARROWED = 3;

/** Two steps: search until the file shows among a few, then open it from the results. */
export function findItSteps({ target, fileId, parts }: FindItLevel, touch = false): LessonStep[] {
  const showsFile = (state: DesktopState, windowId: string) => {
    const app = findWindow(state, windowId)?.app;
    return app !== undefined && 'fileId' in app && app.fileId === fileId;
  };
  const listed = (state: DesktopState, limit: number) =>
    explorers(state).some((explorer) => {
      if (explorer.search.text.trim() === '') return false;
      const results = explorerItems(state.fs, explorer);
      return results.length <= limit && results.some((node) => node.id === fileId);
    });
  /** The results are short enough to pick the file out of. A letter or two lists far more. */
  const found = (state: DesktopState) => listed(state, NARROWED);
  /** With no explorer open, its icon. Otherwise whatever is in its way, then `point`. */
  const inExplorer = (state: DesktopState, point: () => HighlightTarget) => {
    const window = windowsOf(state, 'file-explorer').at(-1);
    return window === undefined
      ? appIconHint(state, parts, 'file-explorer')
      : (windowBlock(state, parts, window.id) ?? point());
  };
  // A file in the trash is in no search, so the step starts over with it back.
  const onDesk = (state: DesktopState) => !isTrashed(state.fs, fileId);
  return [
    {
      instruction: FIND[target] ?? strings.instruction,
      // Picking the file out of a longer list and opening it is finding it too.
      done: (state, events) =>
        found(state) ||
        (listed(state, Number.POSITIVE_INFINITY) &&
          hasEvent(events, 'file-opened', (event) => event.nodeId === fileId)),
      possible: onDesk,
      hint: (state) => inExplorer(state, () => ({ kind: 'key', key: 'search' })),
    },
    {
      instruction: (touch ? OPEN_TOUCH : OPEN)[target] ?? strings.instruction,
      // In front already, opened, or brought forward when it was open behind.
      done: (state, events) =>
        (state.focusedWindowId !== null && showsFile(state, state.focusedWindowId)) ||
        hasEvent(events, 'file-opened', (event) => event.nodeId === fileId) ||
        hasEvent(events, 'window-focused', (event) => showsFile(state, event.windowId)),
      wrong: ({ events }) => hasEvent(events, 'file-opened', (event) => event.nodeId !== fileId),
      possible: onDesk,
      hint: (state) =>
        inExplorer(state, () =>
          found(state) ? { kind: 'key', key: `item:${fileId}` } : { kind: 'key', key: 'search' },
        ),
    },
  ];
}
