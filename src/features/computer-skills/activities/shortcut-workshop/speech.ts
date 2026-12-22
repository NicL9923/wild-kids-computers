import type { OsFamily } from '../../../../core/platform/bridge.ts';
import type { SpokenHandle, StringHandle } from '../../../../core/strings/defineStrings.ts';
import type { ShortcutId, StepId } from './steps.ts';
import { strings } from './strings.ts';

/** What each step asks, before its shortcuts. */
const STEP_SAYS: Readonly<Record<StepId, SpokenHandle>> = {
  'select-all': strings.stepSelectAll,
  copy: strings.stepCopy,
  paste: strings.stepPaste,
  cut: strings.stepCut,
  undo: strings.stepUndo,
  save: strings.stepSave,
  'copy-and-paste': strings.stepCopyPaste,
  'cut-and-paste': strings.stepCutPaste,
  'undo-twice': strings.stepUndoTwice,
  'all-together': strings.stepTogether,
};

interface ShortcutText {
  /** The letter key, as printed on the key cap. */
  readonly key: string;
  readonly name: StringHandle;
  readonly ctrl: SpokenHandle;
  readonly command: SpokenHandle;
  /** The same, for keys tapped on screen. */
  readonly tapCtrl: SpokenHandle;
  readonly tapCommand: SpokenHandle;
}

export const SHORTCUT_TEXT: Readonly<Record<ShortcutId, ShortcutText>> = {
  'select-all': {
    key: 'A',
    name: strings.nameSelectAll,
    ctrl: strings.selectAllCtrl,
    command: strings.selectAllCmd,
    tapCtrl: strings.selectAllTapCtrl,
    tapCommand: strings.selectAllTapCmd,
  },
  copy: {
    key: 'C',
    name: strings.nameCopy,
    ctrl: strings.copyCtrl,
    command: strings.copyCmd,
    tapCtrl: strings.copyTapCtrl,
    tapCommand: strings.copyTapCmd,
  },
  cut: {
    key: 'X',
    name: strings.nameCut,
    ctrl: strings.cutCtrl,
    command: strings.cutCmd,
    tapCtrl: strings.cutTapCtrl,
    tapCommand: strings.cutTapCmd,
  },
  paste: {
    key: 'V',
    name: strings.namePaste,
    ctrl: strings.pasteCtrl,
    command: strings.pasteCmd,
    tapCtrl: strings.pasteTapCtrl,
    tapCommand: strings.pasteTapCmd,
  },
  undo: {
    key: 'Z',
    name: strings.nameUndo,
    ctrl: strings.undoCtrl,
    command: strings.undoCmd,
    tapCtrl: strings.undoTapCtrl,
    tapCommand: strings.undoTapCmd,
  },
  save: {
    key: 'S',
    name: strings.nameSave,
    ctrl: strings.saveCtrl,
    command: strings.saveCmd,
    tapCtrl: strings.saveTapCtrl,
    tapCommand: strings.saveTapCmd,
  },
};

/** How to press a shortcut here: Command on Apple devices, Ctrl elsewhere, held or tapped. */
export function howToPress(shortcut: ShortcutId, os: OsFamily, screen = false): SpokenHandle {
  const text = SHORTCUT_TEXT[shortcut];
  if (os === 'mac') return screen ? text.tapCommand : text.command;
  return screen ? text.tapCtrl : text.ctrl;
}

/** What a step says: what to do, then how to press each of its shortcuts. */
export function stepInstruction(
  step: { id: StepId; teach: readonly ShortcutId[] },
  os: OsFamily,
  screen = false,
): SpokenHandle[] {
  return [STEP_SAYS[step.id], ...step.teach.map((shortcut) => howToPress(shortcut, os, screen))];
}
