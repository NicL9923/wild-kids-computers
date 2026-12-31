import { createContext, useContext } from 'react';
import type { ActivityKit } from '../../../activityShell/kit.ts';
import type { LookBand } from '../../../core/bands.ts';
import type { OsFamily } from '../../../core/platform/bridge.ts';
import type { SpokenHandle } from '../../../core/strings/defineStrings.ts';
import type { DesktopAction, Transition } from '../model/desktop.ts';
import type { FileCarry } from './fileCarry.ts';
import type { DesktopParts, HighlightTarget } from './parts.ts';
import type { DesktopHandle } from './useDesktop.ts';

/** The parts of the kit the desktop uses. Any activity's kit fits. */
export type DesktopKit = Pick<ActivityKit<unknown>, 'scope' | 'play' | 'speak' | 'speakLabel' | 'pictures'>;

export interface DesktopContextValue {
  readonly desktop: DesktopHandle;
  readonly kit: DesktopKit;
  readonly band: LookBand;
  readonly os: OsFamily;
  readonly parts: Required<DesktopParts>;
  /** CSS pixels per desktop unit. */
  readonly scale: number;
  readonly highlight: HighlightTarget | null;
  /** The gentle sentence about the last refused action, and the window it happened in. */
  readonly notice: Notice | null;
  /**
   * True for a window the child opened on this screen, as opposed to one the desktop started
   * with. Such a window always has a close button, whatever the parts say.
   */
  readonly openedHere: (windowId: string) => boolean;
  /** The one carry for files and folders, across every window and the desktop icons. */
  readonly files: FileCarry;
  /** Moves keyboard focus into a window, to its text or its main control. */
  readonly focusContent: (windowId: string) => void;
  /**
   * Opens an app, a file, or a folder from a desktop icon or the launcher, maximized when the
   * parts say so, and moves keyboard focus into the new window. One click is one action.
   */
  readonly open: (action: OpenAction) => Transition;
  /** Props that say a control's name when the pointer rests on it or it gets focus. */
  readonly sayName: (handle: SpokenHandle) => { onPointerEnter?: () => void; onFocus?: () => void };
}

export type OpenAction = Extract<DesktopAction, { type: 'open-app' | 'open-file' | 'open-folder' }>;

export interface Notice {
  readonly windowId: string | null;
  readonly handle: SpokenHandle;
}

export const DesktopContext = createContext<DesktopContextValue | null>(null);

export function useDesktopContext(): DesktopContextValue {
  const value = useContext(DesktopContext);
  if (value === null) throw new Error('A toy desktop part must render inside <ToyDesktop>.');
  return value;
}
