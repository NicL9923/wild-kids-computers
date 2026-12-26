import type { SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { COMMAND_NAMES } from '../../desktop/labels.ts';
import type { HighlightTarget } from '../../desktop/parts.ts';
import { explorerItems } from '../../model/desktop.ts';
import { HOME_ID } from '../../model/fileSystem.ts';
import { hasEvent } from '../../model/goals.ts';
import { findWindow, type DesktopState } from '../../model/state.ts';
import { bringForward } from '../harness/hints.ts';
import type { LessonStep } from '../harness/lesson.ts';
import type { MenusLevel, MenuTask } from './level.ts';
import { strings } from './strings.ts';

/** What the child hears for a command: the menu and the command, or only the command. */
export function taskInstruction(task: MenuTask, named: boolean, first: boolean, touch = false): SpokenHandle[] {
  if (named) {
    const lead =
      task.menu === 'edit'
        ? first
          ? strings.inEditMenu
          : strings.nowInEditMenu
        : first
          ? strings.inFileMenu
          : strings.nowInFileMenu;
    return [lead, COMMAND_NAMES[task.command]];
  }
  const ask = touch ? strings.findCommandTouch : strings.findCommand;
  return [first ? ask : strings.nowFind, COMMAND_NAMES[task.command]];
}

/** One step per command: done when it runs, a try when another command runs instead. */
export function menuSteps({ tasks, named, desktop, parts }: MenusLevel, touch = false): LessonStep[] {
  // The window the round starts with, whose menus the task is in.
  const windowId = desktop.windows[0]?.id ?? '';
  /** The task's menu, after whatever the window needs before its command can run. */
  const pointAt = (state: DesktopState, task: MenuTask): HighlightTarget => {
    const first = bringForward(state, parts, windowId);
    if (first !== null) return first;
    const app = findWindow(state, windowId)?.app;
    if (task.command === 'open' && app?.kind === 'file-explorer' && app.selectedId === null) {
      // Open needs something picked.
      const [item] = explorerItems(state.fs, app);
      return { kind: 'key', key: item === undefined ? `place:${HOME_ID}` : `item:${item.id}` };
    }
    return { kind: 'menu', menu: task.menu };
  };
  return tasks.map((task, index) => ({
    instruction: taskInstruction(task, named, index === 0, touch),
    done: (_state, events) => hasEvent(events, 'command-run', (event) => event.command === task.command),
    wrong: ({ events }, action) =>
      hasEvent(events, 'command-run', (event) => event.command !== task.command) ||
      (task.command === 'clear' && action.type === 'calculator' && action.key.type === 'clear'),
    nudge: (action) =>
      task.command === 'clear' && action.type === 'calculator' && action.key.type === 'clear'
        ? strings.useMenu
        : strings.otherCommand,
    hint: (state) => pointAt(state, task),
  }));
}
