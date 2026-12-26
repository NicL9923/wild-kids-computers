import type { SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { hasEvent, isAppOpen, windowsOf } from '../../model/goals.ts';
import type { AppKind } from '../../model/state.ts';
import { appIconHint, windowBlock } from '../harness/hints.ts';
import type { LessonStep } from '../harness/lesson.ts';
import type { OpenCloseLevel } from './level.ts';
import { strings } from './strings.ts';

const OPEN_MOUSE: Readonly<Partial<Record<AppKind, SpokenHandle>>> = {
  notepad: strings.openNotepad,
  'picture-viewer': strings.openPictureViewer,
  'file-explorer': strings.openFileExplorer,
  'music-box': strings.openMusicBox,
  calculator: strings.openCalculator,
};

const OPEN_TOUCH: Readonly<Partial<Record<AppKind, SpokenHandle>>> = {
  notepad: strings.openNotepadTouch,
  'picture-viewer': strings.openPictureViewerTouch,
  'file-explorer': strings.openFileExplorerTouch,
  'music-box': strings.openMusicBoxTouch,
  calculator: strings.openCalculatorTouch,
};

/** Two steps: open the named app from its desktop icon, then close its window. */
export function openCloseSteps({ app, parts }: OpenCloseLevel, touch = false): LessonStep[] {
  const open = touch ? OPEN_TOUCH : OPEN_MOUSE;
  return [
    {
      instruction: open[app] ?? strings.instruction,
      done: (state) => isAppOpen(state, app),
      wrong: ({ events }) => hasEvent(events, 'window-opened', (event) => event.app !== app),
      hint: (state) => appIconHint(state, parts, app),
    },
    {
      instruction: touch ? strings.closeTouch : strings.close,
      done: (state) => !isAppOpen(state, app),
      // Another window opening or closing, or this one shrinking or growing, is not closing it.
      wrong: ({ events }) =>
        hasEvent(events, 'window-opened') ||
        hasEvent(events, 'window-closed') ||
        hasEvent(events, 'window-minimized') ||
        hasEvent(events, 'window-maximized'),
      hint: (state) => {
        const window = windowsOf(state, app).at(-1);
        if (window === undefined) return null;
        return (
          windowBlock(state, parts, window.id) ?? { kind: 'window-control', windowId: window.id, control: 'close' }
        );
      },
    },
  ];
}
