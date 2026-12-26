import type { SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import type { HighlightTarget } from '../../desktop/parts.ts';
import { ancestry, HOME_ID, isTrashed, TRASH_ID } from '../../model/fileSystem.ts';
import { hasEvent, windowsOf } from '../../model/goals.ts';
import { explorers, explorerShows, pointToward } from '../harness/explorerGoals.ts';
import { appIconHint, trashIconHint, windowBlock } from '../harness/hints.ts';
import type { LessonStep } from '../harness/lesson.ts';
import type { LessonPictureId } from '../harness/lessonFiles.ts';
import type { TrashLevel } from './level.ts';
import { strings } from './strings.ts';

const DELETE_MOUSE: Readonly<Record<LessonPictureId, SpokenHandle>> = {
  fox: strings.deleteFox,
  sunflower: strings.deleteSunflower,
  sailboat: strings.deleteBoat,
  rainbow: strings.deleteRainbow,
  butterfly: strings.deleteButterfly,
  tractor: strings.deleteTractor,
};

const DELETE_TOUCH: Readonly<Record<LessonPictureId, SpokenHandle>> = {
  fox: strings.deleteFoxTouch,
  sunflower: strings.deleteSunflowerTouch,
  sailboat: strings.deleteBoatTouch,
  rainbow: strings.deleteRainbowTouch,
  butterfly: strings.deleteButterflyTouch,
  tractor: strings.deleteTractorTouch,
};

const DRAG: Readonly<Record<LessonPictureId, SpokenHandle>> = {
  fox: strings.dragFox,
  sunflower: strings.dragSunflower,
  sailboat: strings.dragBoat,
  rainbow: strings.dragRainbow,
  butterfly: strings.dragButterfly,
  tractor: strings.dragTractor,
};

const GOAL: Readonly<Record<LessonPictureId, SpokenHandle>> = {
  fox: strings.goalFox,
  sunflower: strings.goalSunflower,
  sailboat: strings.goalBoat,
  rainbow: strings.goalRainbow,
  butterfly: strings.goalButterfly,
  tractor: strings.goalTractor,
};

/** Three steps: put the named picture in the trash, open the trash, and restore the picture. */
export function trashSteps(
  { pictureId, fileId, dragPrompt, goalOnly, parts }: TrashLevel,
  touch = false,
): LessonStep[] {
  type State = Parameters<LessonStep['done']>[0];
  // A picture in a folder that went in the trash is in the trash too, as on a real computer.
  const inTrash = (state: State) => isTrashed(state.fs, fileId);
  /** What lies in the trash holding the picture: the picture itself, or the folder it went in with. */
  const heldBy = (state: State) => ancestry(state.fs, fileId).find((node) => node.parentId === TRASH_ID)?.id ?? fileId;
  /** With no explorer open, the icon that opens one. Otherwise whatever is in its way, then `point`. */
  const inExplorer = (
    state: State,
    icon: HighlightTarget | null,
    point: () => HighlightTarget,
  ): HighlightTarget | null => {
    const window = windowsOf(state, 'file-explorer').at(-1);
    return window === undefined ? icon : (windowBlock(state, parts, window.id) ?? point());
  };
  const ordered: LessonStep[] = [
    {
      instruction: dragPrompt ? DRAG[pictureId] : (touch ? DELETE_TOUCH : DELETE_MOUSE)[pictureId],
      done: inTrash,
      // Another picture in the trash, a move, or opening a picture instead is another try.
      wrong: ({ events }) =>
        hasEvent(events, 'node-trashed') || hasEvent(events, 'node-moved') || hasEvent(events, 'file-opened'),
      hint: (state) =>
        inExplorer(state, appIconHint(state, parts, 'file-explorer'), () =>
          // Where the picture is now, should the child have moved it.
          pointToward(state, `move:${fileId}`, state.fs.nodes[fileId]?.parentId ?? HOME_ID),
        ),
    },
    {
      instruction: touch ? strings.openTrashTouch : strings.openTrash,
      done: (state) => explorerShows(state, TRASH_ID),
      hint: (state) =>
        inExplorer(state, trashIconHint(state, parts), () => ({ kind: 'key', key: `place:${TRASH_ID}` })),
    },
    {
      instruction: touch ? strings.restoreTouch : strings.restore,
      // Out of the trash. Restore puts it back in the folder it came from.
      done: (state) => state.fs.nodes[fileId] !== undefined && !isTrashed(state.fs, fileId),
      wrong: ({ events }) => hasEvent(events, 'node-restored', (event) => event.nodeId !== fileId),
      hint: (state) =>
        inExplorer(state, trashIconHint(state, parts), () => {
          if (!explorerShows(state, TRASH_ID)) return { kind: 'key', key: `place:${TRASH_ID}` };
          const holder = heldBy(state);
          const picked = explorers(state).some((explorer) => explorer.selectedId === holder);
          return picked ? { kind: 'command', command: 'restore' } : { kind: 'key', key: `item:${holder}` };
        }),
    },
  ];
  if (!goalOnly) return ordered;
  return ordered.map((step, index) => ({
    ...step,
    instruction: index === 0 ? GOAL[pictureId] : undefined,
    hintInstruction: step.instruction,
  }));
}
