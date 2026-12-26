/**
 * The shape of the toy desktop: one plain value that saves as JSON. The saved document wraps
 * it with a version through `activityStateDocument`, so the state has no version of its own.
 * Transitions live in `desktop.ts`; this file holds the types and the read helpers that both
 * the reducer and the goal checks use.
 */
import type { CalculatorState } from './apps/calculator.ts';
import type { MusicBoxGrid } from './apps/musicBox.ts';
import type { SettingsPanelState, ToySettings } from './apps/settingsPanel.ts';
import type { BrowserState } from './apps/toyWeb.ts';
import { sameTune, type Tune } from './apps/tune.ts';
import type { CommandId } from './commands.ts';
import type { FileSystem } from './fileSystem.ts';
import type { Rect, Size } from './geometry.ts';
import type { TextEditorState } from './textEditor.ts';

/** The most windows open at once. Enough for every app twice, few enough to keep track of. */
export const MAX_WINDOWS = 8;

export const APP_KINDS = [
  'notepad',
  'picture-viewer',
  'file-explorer',
  'music-box',
  'calculator',
  'settings',
  'browser',
] as const;
export type AppKind = (typeof APP_KINDS)[number];

/**
 * A dialog inside a window: save as or open, where a single click opens a folder and a file is
 * selected then confirmed, or the question whether to save a note before it closes.
 */
export interface FileDialog {
  mode: 'save-as' | 'open' | 'save-changes';
  /** True for a save as that closes its window once the note is saved. */
  closing?: boolean;
  folderId: string;
  selectedId: string | null;
  /** The name field. Used by save-as. */
  name: TextEditorState;
  /** Set when save-as found a file of the same kind with that name, until the child confirms again. */
  replaceId: string | null;
}

export interface NotepadState {
  kind: 'notepad';
  /** The note this window shows, or null for a note not saved yet. */
  fileId: string | null;
  editor: TextEditorState;
  /** The text as last saved or opened. The note has unsaved changes when the text differs. */
  savedText: string;
  dialog: FileDialog | null;
}

/** @public */
export interface PictureViewerState {
  kind: 'picture-viewer';
  fileId: string | null;
  dialog: FileDialog | null;
}

export interface FileExplorerState {
  kind: 'file-explorer';
  folderId: string;
  selectedId: string | null;
  /** The search field. While it holds text, the explorer shows matches instead of the folder. */
  search: TextEditorState;
  /** The item being renamed, with its name field and the label it started from, or null. */
  rename: { nodeId: string; field: TextEditorState; startText?: string } | null;
}

/** @public */
export interface MusicBoxState extends MusicBoxGrid {
  kind: 'music-box';
  fileId: string | null;
  /** The tune as last saved or opened. */
  savedTune: Tune;
  dialog: FileDialog | null;
}

export type AppState =
  | NotepadState
  | PictureViewerState
  | FileExplorerState
  | MusicBoxState
  | CalculatorState
  | SettingsPanelState
  | BrowserState;

export interface WindowState {
  id: string;
  /** The window's normal place and size. A maximized window keeps it for when it is restored. */
  rect: Rect;
  minimized: boolean;
  maximized: boolean;
  /** True when the app is stuck and does not answer until closed and opened again. */
  frozen?: boolean;
  app: AppState;
}

export interface SystemState {
  /** Sound volume from 0 to 100. */
  volume: number;
  muted: boolean;
  /** True when the battery is low and waiting to be plugged in. */
  batteryLow?: boolean;
}

/** A note or tune closed without saving, kept for a child too young to be asked about it. */
export type KeptDraft =
  | Pick<NotepadState, 'kind' | 'fileId' | 'editor' | 'savedText'>
  | Pick<MusicBoxState, 'kind' | 'fileId' | 'tune' | 'savedTune'>;

export interface DesktopState {
  /** The desktop area windows live in, without the task strip. */
  size: Size;
  /** Back to front: the last window is on top. */
  windows: WindowState[];
  focusedWindowId: string | null;
  fs: FileSystem;
  system: SystemState;
  settings: ToySettings;
  /** The last command the child ran, and in which app. */
  lastCommand: { command: CommandId; app: AppKind } | null;
  /** The next number for a new file or folder id, such as "n12". Ids are never reused. */
  nextId: number;
  /** The next number for a new window id, such as "w3". Ids are never reused. */
  nextWindowId: number;
  /** Unsaved notes and tunes to bring back when their app or file opens again, newest last. */
  keptDrafts?: KeptDraft[];
  /** Default options applied whenever this desktop opens a new browser window. */
  browserDefaults?: {
    searchSeed?: number;
    preferSearch?: boolean;
  };
}

export function findWindow(state: DesktopState, windowId: string): WindowState | undefined {
  return state.windows.find((window) => window.id === windowId);
}

/** The window in front that is not minimized, which is the one that gets focus. */
export function topVisibleWindow(state: DesktopState, exceptId?: string): WindowState | undefined {
  return state.windows.findLast((window) => !window.minimized && window.id !== exceptId);
}

/** @public */
export function focusedWindow(state: DesktopState): WindowState | undefined {
  return state.focusedWindowId === null ? undefined : findWindow(state, state.focusedWindowId);
}

/** True when a notepad or music box holds changes it has not saved. */
export function hasUnsavedChanges(app: AppState): boolean {
  if (app.kind === 'notepad') return app.editor.text !== app.savedText;
  if (app.kind === 'music-box') return !sameTune(app.tune, app.savedTune);
  return false;
}
