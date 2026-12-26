import type { SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { explorerItems } from '../../model/desktop.ts';
import { getNode, HOME_ID, isTrashed } from '../../model/fileSystem.ts';
import type { HighlightTarget } from '../../desktop/parts.ts';
import type { DesktopState } from '../../model/state.ts';
import type { LessonStep } from '../harness/lesson.ts';
import type { FileOptionName, OneClickOrTwoLevel } from './level.ts';
import { strings } from './strings.ts';

const PICK_PROMPT: Readonly<Record<FileOptionName, SpokenHandle>> = {
  Fox: strings.pickFox,
  Owl: strings.pickOwl,
  Boat: strings.pickBoat,
  Sunflower: strings.pickSunflower,
  Rainbow: strings.pickRainbow,
  Tractor: strings.pickTractor,
};

const OPEN_PROMPT: Readonly<Record<FileOptionName, SpokenHandle>> = {
  Fox: strings.openFox,
  Owl: strings.openOwl,
  Boat: strings.openBoat,
  Sunflower: strings.openSunflower,
  Rainbow: strings.openRainbow,
  Tractor: strings.openTractor,
};

const TAP_PROMPT: Readonly<Record<FileOptionName, SpokenHandle>> = {
  Fox: strings.tapFox,
  Owl: strings.tapOwl,
  Boat: strings.tapBoat,
  Sunflower: strings.tapSunflower,
  Rainbow: strings.tapRainbow,
  Tractor: strings.tapTractor,
};

function hasTargetOpen(state: DesktopState, targetId: string): boolean {
  return state.windows.some((window) => 'fileId' in window.app && window.app.fileId === targetId);
}

function isTargetSelected(state: DesktopState, targetId: string): boolean {
  const node = getNode(state.fs, targetId);
  if (node === undefined) return false;
  return state.windows.some((window) => window.app.kind === 'file-explorer' && window.app.selectedId === node.id);
}

function isTargetPossible(state: DesktopState, targetId: string): boolean {
  const node = getNode(state.fs, targetId);
  return (
    node !== undefined && !isTrashed(state.fs, node.id) && state.windows.some((w) => w.app.kind === 'file-explorer')
  );
}

function targetHint(state: DesktopState, targetId: string): HighlightTarget | null {
  const node = getNode(state.fs, targetId);
  if (node === undefined) return null;
  const explorer = state.windows.find((w) => w.app.kind === 'file-explorer');
  if (explorer === undefined || explorer.app.kind !== 'file-explorer') return null;
  if (explorer.app.search.text.trim() !== '') {
    const visible = explorerItems(state.fs, explorer.app).some((item) => item.id === node.id);
    if (!visible) return { kind: 'key', key: 'search' };
  } else if (explorer.app.folderId !== HOME_ID) {
    return { kind: 'key', key: 'place:home' };
  }
  return { kind: 'key', key: `item:${node.id}` };
}

export function oneClickSteps({ target, targetId }: OneClickOrTwoLevel, touch = false): LessonStep[] {
  if (touch) {
    const tapStep: LessonStep = {
      instruction: TAP_PROMPT[target],
      done: (state) => hasTargetOpen(state, targetId),
      possible: (state) => isTargetPossible(state, targetId),
      wrong: (transition, action) => action.type === 'open-file' && !hasTargetOpen(transition.state, targetId),
      nudge: strings.wrongFile,
      hint: (state) => targetHint(state, targetId),
    };
    // Keep the same two-step shape as mouse mode so switching input mid-round never strands progress.
    return [tapStep, tapStep];
  }
  return [
    {
      instruction: PICK_PROMPT[target],
      done: (state) => isTargetSelected(state, targetId) || hasTargetOpen(state, targetId),
      possible: (state) => isTargetPossible(state, targetId),
      wrong: (transition, action) => {
        if (action.type === 'explorer' && action.action.type === 'select' && action.action.nodeId !== null) {
          return !isTargetSelected(transition.state, targetId);
        }
        return false;
      },
      nudge: strings.wrongFile,
      hint: (state) => targetHint(state, targetId),
    },
    {
      instruction: OPEN_PROMPT[target],
      done: (state) => hasTargetOpen(state, targetId),
      possible: (state) => isTargetPossible(state, targetId),
      wrong: (transition, action) => action.type === 'open-file' && !hasTargetOpen(transition.state, targetId),
      nudge: strings.wrongFile,
      hint: (state) => targetHint(state, targetId),
      hintInstruction: strings.hintTwoClicks,
    },
  ];
}
