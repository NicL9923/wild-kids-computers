/**
 * Where a hint should point so it always lands on a control the child can use: past a window
 * that was closed, minimized, covered, or left behind an open dialog. Pure, like `explorerGoals`.
 */
import type { DesktopIconSpec, DesktopParts, HighlightTarget } from '../../desktop/parts.ts';
import { hasDialog, windowFrame } from '../../model/desktop.ts';
import type { Rect } from '../../model/geometry.ts';
import { findWindow, type AppKind, type DesktopState, type WindowState } from '../../model/state.ts';

export const DIALOG_CANCEL: HighlightTarget = { kind: 'key', key: 'dialog:cancel' };

function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

const closeOf = (window: WindowState): HighlightTarget => ({
  kind: 'window-control',
  windowId: window.id,
  control: 'close',
});

/** The frontmost window that fills the screen, which hides the icons and every window behind it. */
function fullScreen(state: DesktopState): WindowState | undefined {
  return state.windows.findLast((window) => window.maximized && !window.minimized);
}

/** The desktop icon that opens an app, or the close button of a window hiding the icons. */
function iconHint(
  state: DesktopState,
  parts: DesktopParts | undefined,
  matches: (spec: DesktopIconSpec) => boolean,
): HighlightTarget | null {
  const full = fullScreen(state);
  if (full !== undefined) return closeOf(full);
  const index = parts?.icons?.findIndex(matches) ?? -1;
  return index < 0 ? null : { kind: 'icon', index };
}

export function appIconHint(state: DesktopState, parts: DesktopParts | undefined, app: AppKind) {
  return iconHint(state, parts, (spec) => 'app' in spec && spec.app === app);
}

export function trashIconHint(state: DesktopState, parts: DesktopParts | undefined) {
  return iconHint(state, parts, (spec) => 'trash' in spec);
}

/**
 * What stands between the child and this window, or null when its controls can be used: its task
 * button when it is minimized or behind another window, or without a task strip the close button
 * of the window in the way.
 */
export function windowBlock(
  state: DesktopState,
  parts: DesktopParts | undefined,
  windowId: string,
): HighlightTarget | null {
  const window = findWindow(state, windowId);
  if (window === undefined) return null;
  const taskStrip = parts?.taskStrip ?? true;
  if (window.minimized) return { kind: 'task', windowId };
  const frame = windowFrame(state, window);
  const above = state.windows
    .slice(state.windows.indexOf(window) + 1)
    .findLast((other) => !other.minimized && overlaps(frame, windowFrame(state, other)));
  if (above === undefined) return null;
  return taskStrip ? { kind: 'task', windowId } : closeOf(above);
}

/**
 * What to do first so the menu bar and shortcuts act on this window, or null when they do: clear
 * what is in the way, close its dialog, and bring it forward.
 */
export function bringForward(
  state: DesktopState,
  parts: DesktopParts | undefined,
  windowId: string,
): HighlightTarget | null {
  const blocked = windowBlock(state, parts, windowId);
  if (blocked !== null) return blocked;
  const window = findWindow(state, windowId);
  if (window !== undefined && hasDialog(window.app)) return DIALOG_CANCEL;
  if (state.focusedWindowId === windowId) return null;
  return (parts?.taskStrip ?? true) ? { kind: 'task', windowId } : { kind: 'title-bar', windowId };
}
