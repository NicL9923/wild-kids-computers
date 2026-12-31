/**
 * The Zod schema for a saved toy desktop. Structure is checked strictly, so bad saved data is
 * set aside and replaced with defaults by `loadDocument`. Details that can drift without being
 * wrong, such as a window outside a smaller desktop or a selection of a removed file, are
 * repaired on load instead. Undo history and playback are not saved: they start empty and
 * stopped, which keeps the document small.
 */
import { z } from 'zod';
import { activityStateDocument } from '../../../core/storage/schemas.ts';
import { CALCULATOR_MAX_DIGITS, OPERATORS, type CalculatorState } from './apps/calculator.ts';
import {
  ALERT_SOUNDS,
  BRIGHTNESS,
  COMPUTER_NAME_MAX_LENGTH,
  ICON_SIZES,
  LIST_VISIBLE_ROWS,
  WALLPAPERS,
  type SettingsPanelState,
  type ToySettings,
} from './apps/settingsPanel.ts';
import { MAX_BROWSER_TABS, MAX_HISTORY_LENGTH, type BrowserState, type BrowserTab } from './apps/toyWeb.ts';
import { isValidBrowserLocation, MAX_VIDEO_HISTORY, VIDEO_TOPICS } from './apps/toyWebPages.ts';
import { TUNE_NOTES, TUNE_STEPS, type Tune } from './apps/tune.ts';
import { COMMAND_IDS } from './commands.ts';
import { repairWindows } from './desktop.ts';
import {
  ancestry,
  getNode,
  HOME_ID,
  MAX_NODES,
  MAX_NOTE_LENGTH,
  SYSTEM_FOLDER_KEYS,
  TRASH_ID,
  type FileSystem,
  type FsNode,
} from './fileSystem.ts';
import { clampDesktopSize, clampWindowRect } from './geometry.ts';
import { checkName, MAX_NAME_LENGTH, sameName } from './names.ts';
import { sampleDesktop } from './sampleContent.ts';
import {
  APP_KINDS,
  MAX_WINDOWS,
  topVisibleWindow,
  type AppState,
  type DesktopState,
  type FileDialog,
  type KeptDraft,
  type WindowState,
} from './state.ts';
import type { TextEditorState } from './textEditor.ts';

const id = z.string().regex(/^[a-z][a-z0-9-]{0,39}$/, 'must be a short lowercase id');

const dimension = z.number().min(-100_000).max(100_000);

/** A note can be up to `MAX_NOTE_LENGTH` characters, and one character is at most two UTF-16 units. */
const noteText = z.string().max(MAX_NOTE_LENGTH * 2);

const nodeName = z.string().refine((name) => {
  const check = checkName(name, []);
  return check.ok && check.name === name;
}, 'must follow the name rules');

const editorSchema = z
  .object({
    text: noteText,
    anchor: z.int().min(0),
    caret: z.int().min(0),
    multiline: z.boolean(),
    maxLength: z.int().min(1).max(MAX_NOTE_LENGTH),
  })
  .refine((editor) => editor.anchor <= editor.text.length && editor.caret <= editor.text.length, {
    error: 'selection must be inside the text',
  })
  // A lone surrogate becomes U+FFFD, the same length, so the editor's caret rules hold.
  .transform((editor): TextEditorState => ({
    ...editor,
    text: editor.text.toWellFormed(),
    undo: [],
    redo: [],
    run: null,
  }));

const tuneSchema = z.object({
  steps: z.array(z.array(z.boolean()).length(TUNE_NOTES)).length(TUNE_STEPS),
}) satisfies z.ZodType<Tune>;

const nodeFields = {
  id,
  name: nodeName,
  parentId: id.nullable(),
  trashedFrom: id.nullable(),
};

const nodeSchema = z
  .discriminatedUnion('kind', [
    z.object({ ...nodeFields, kind: z.literal('folder'), systemFolder: z.enum(SYSTEM_FOLDER_KEYS).optional() }),
    z.object({ ...nodeFields, kind: z.literal('note'), text: noteText }),
    z.object({ ...nodeFields, kind: z.literal('picture'), pictureId: id }),
    z.object({ ...nodeFields, kind: z.literal('tune'), tune: tuneSchema }),
  ])
  .transform((node): FsNode => {
    if (node.kind !== 'folder') return node;
    const { systemFolder, ...rest } = node;
    return systemFolder === undefined ? rest : { ...rest, systemFolder };
  }) satisfies z.ZodType<FsNode>;

/** Every structural rule the file system operations keep. Returns the first one broken. */
function fileSystemProblem(fs: FileSystem): string | null {
  const nodes = Object.entries(fs.nodes);
  if (nodes.length > MAX_NODES) return `more than ${MAX_NODES} items`;
  for (const rootId of [HOME_ID, TRASH_ID]) {
    const root = fs.nodes[rootId];
    if (root?.kind !== 'folder' || root.parentId !== null) return `${rootId} must be a top folder`;
  }
  for (const [key, node] of nodes) {
    if (key !== node.id) return `item ${key} has id ${node.id}`;
    if (node.id === HOME_ID || node.id === TRASH_ID) continue;
    if (getNode(fs, node.parentId)?.kind !== 'folder') return `item ${key} is not in a folder`;
    if (ancestry(fs, key)[0]?.parentId !== null) return `item ${key} is in a loop`;
    if (node.trashedFrom !== null && node.parentId !== TRASH_ID)
      return `item ${key} remembers a trash place outside the trash`;
  }
  for (const [key, node] of nodes) {
    if (node.parentId === null || node.parentId === TRASH_ID) continue;
    const twin = nodes.find(
      ([other, sibling]) => other !== key && sibling.parentId === node.parentId && sameName(sibling.name, node.name),
    );
    if (twin !== undefined) return `two items named ${node.name} in one folder`;
  }
  return null;
}

const fileSystemSchema = z.object({ nodes: z.record(id, nodeSchema) }).superRefine((fs, context) => {
  const problem = fileSystemProblem(fs);
  if (problem !== null) context.addIssue({ code: 'custom', message: problem });
});

const dialogSchema = z
  .object({
    mode: z.enum(['save-as', 'open', 'save-changes']),
    closing: z.boolean().optional(),
    folderId: id,
    selectedId: id.nullable(),
    name: editorSchema,
    replaceId: id.nullable(),
  })
  .transform(({ closing, ...rest }): FileDialog =>
    closing === undefined ? rest : { ...rest, closing },
  ) satisfies z.ZodType<FileDialog>;

const calculatorSchema = z.object({
  kind: z.literal('calculator'),
  display: z
    .string()
    .regex(/^-?\d+(\.\d*)?$/)
    .refine((display) => display.replace(/\D/g, '').length <= CALCULATOR_MAX_DIGITS, 'too many digits'),
  // Desktops saved before results kept their full number have none.
  exact: z.number().nullable().default(null),
  pending: z.object({ operator: z.enum(OPERATORS), left: z.number() }).nullable(),
  fresh: z.boolean(),
  repeat: z.object({ operator: z.enum(OPERATORS), operand: z.number() }).nullable(),
  problem: z.enum(['divide-by-zero', 'too-big']).nullable(),
}) satisfies z.ZodType<CalculatorState>;

const settingsPanelSchema = z.object({
  kind: z.literal('settings'),
  nameField: editorSchema,
  dropdownOpen: z.boolean(),
  listScroll: z
    .int()
    .min(0)
    .max(ALERT_SOUNDS.length - LIST_VISIBLE_ROWS),
}) satisfies z.ZodType<SettingsPanelState>;

const browserTabSchema = z
  .object({
    id,
    history: z
      .array(z.string().refine(isValidBrowserLocation, 'must be a bundled page'))
      .min(1)
      .max(MAX_HISTORY_LENGTH),
    index: z.int().min(0),
  })
  .refine((tab) => tab.index < tab.history.length, {
    error: 'history index must be in range',
  }) satisfies z.ZodType<BrowserTab>;

const browserSchema = z
  .object({
    kind: z.literal('browser'),
    tabs: z
      .array(browserTabSchema)
      .min(1)
      .max(MAX_BROWSER_TABS)
      .refine((tabs) => new Set(tabs.map((tab) => tab.id)).size === tabs.length, 'tab ids must be unique'),
    activeTabId: id,
    address: editorSchema,
    nextTabId: z.int().min(1),
    searchSeed: z.int().optional(),
    preferSearch: z.boolean().optional(),
    videoHistory: z.array(z.enum(VIDEO_TOPICS)).max(MAX_VIDEO_HISTORY).optional(),
  })
  .refine((browser) => browser.tabs.some((tab) => tab.id === browser.activeTabId), {
    error: 'active tab must exist',
  })
  .transform(({ searchSeed, preferSearch, videoHistory, ...rest }): BrowserState => ({
    ...rest,
    ...(searchSeed !== undefined ? { searchSeed } : {}),
    ...(preferSearch !== undefined ? { preferSearch } : {}),
    ...(videoHistory !== undefined ? { videoHistory } : {}),
  })) satisfies z.ZodType<BrowserState>;

const appSchema = z
  .discriminatedUnion('kind', [
    z.object({
      kind: z.literal('notepad'),
      fileId: id.nullable(),
      editor: editorSchema,
      savedText: noteText,
      dialog: dialogSchema.nullable(),
    }),
    z.object({ kind: z.literal('picture-viewer'), fileId: id.nullable(), dialog: dialogSchema.nullable() }),
    z.object({
      kind: z.literal('file-explorer'),
      folderId: id,
      selectedId: id.nullable(),
      search: editorSchema,
      rename: z
        .object({
          nodeId: id,
          field: editorSchema,
          startText: z.string().max(MAX_NAME_LENGTH).optional(),
        })
        .nullable(),
    }),
    z
      .object({
        kind: z.literal('music-box'),
        fileId: id.nullable(),
        tune: tuneSchema,
        savedTune: tuneSchema,
        dialog: dialogSchema.nullable(),
      })
      .transform((app) => ({ ...app, playing: false, position: 0, undo: [], redo: [] })),
    calculatorSchema,
    settingsPanelSchema,
    browserSchema,
  ])
  .transform((app): AppState => {
    if (app.kind !== 'file-explorer') return app;
    if (app.rename === null) return { ...app, rename: null };
    const { startText, ...renameRest } = app.rename;
    return {
      ...app,
      rename: startText === undefined ? renameRest : { ...renameRest, startText },
    };
  }) satisfies z.ZodType<AppState>;

const noteFields = { fileId: id.nullable(), editor: editorSchema, savedText: noteText };

const keptDraftSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('notepad'), ...noteFields }),
  z.object({ kind: z.literal('music-box'), fileId: id.nullable(), tune: tuneSchema, savedTune: tuneSchema }),
]) satisfies z.ZodType<KeptDraft>;

const windowSchema = z
  .object({
    id,
    rect: z.object({ x: dimension, y: dimension, width: dimension, height: dimension }),
    minimized: z.boolean(),
    maximized: z.boolean(),
    frozen: z.boolean().optional(),
    app: appSchema,
  })
  .transform(({ frozen, ...rest }): WindowState =>
    frozen === undefined ? rest : { ...rest, frozen },
  ) satisfies z.ZodType<WindowState>;

const settingsSchema = z
  .object({
    showNames: z.boolean(),
    wallpaper: z.enum(WALLPAPERS),
    wallpaperPictureId: id.nullable().optional(),
    iconSize: z.enum(ICON_SIZES),
    brightness: z
      .int()
      .min(BRIGHTNESS.min)
      .max(BRIGHTNESS.max)
      .refine((value) => value % BRIGHTNESS.step === 0, 'must be on a slider step'),
    computerName: z.string().max(COMPUTER_NAME_MAX_LENGTH * 2),
    alertSound: z.enum(ALERT_SOUNDS),
  })
  .transform(({ wallpaperPictureId, ...rest }): ToySettings =>
    wallpaperPictureId === undefined ? rest : { ...rest, wallpaperPictureId },
  ) satisfies z.ZodType<ToySettings>;

/** The highest number in ids such as "w12" or "n40", so a loaded desktop never reuses one. */
function highestIdNumber(ids: readonly string[]): number {
  return Math.max(0, ...ids.map((value) => Number(/^[a-z](\d+)$/.exec(value)?.[1] ?? 0)));
}

/** Fixes what may drift without being corrupt: places, focus, the id counter, and stale references. */
function repairLoaded(state: DesktopState): DesktopState {
  const size = clampDesktopSize(state.size);
  const windows = state.windows.map((window) => ({ ...window, rect: clampWindowRect(window.rect, size) }));
  const placed = {
    ...state,
    size,
    windows,
    nextId: Math.max(state.nextId, highestIdNumber(Object.keys(state.fs.nodes)) + 1),
    nextWindowId: Math.max(state.nextWindowId, highestIdNumber(state.windows.map((window) => window.id)) + 1),
  };
  // Focus always sits on the front window that is not minimized.
  return repairWindows({ ...placed, focusedWindowId: topVisibleWindow(placed)?.id ?? null });
}

/** @public */
export const desktopStateSchema: z.ZodType<DesktopState> = z
  .object({
    size: z.object({ width: dimension, height: dimension }),
    windows: z
      .array(windowSchema)
      .max(MAX_WINDOWS)
      .refine(
        (windows) => new Set(windows.map((window) => window.id)).size === windows.length,
        'window ids must be unique',
      ),
    focusedWindowId: id.nullable(),
    fs: fileSystemSchema,
    system: z.object({ volume: z.int().min(0).max(100), muted: z.boolean(), batteryLow: z.boolean().optional() }),
    settings: settingsSchema,
    lastCommand: z.object({ command: z.enum(COMMAND_IDS), app: z.enum(APP_KINDS) }).nullable(),
    nextId: z.int().min(1),
    nextWindowId: z.int().min(1),
    // Earlier versions kept one note here and no tune.
    keptNote: z.object(noteFields).nullable().optional(),
    keptDrafts: z.array(keptDraftSchema).max(MAX_WINDOWS).optional(),
    browserDefaults: z
      .object({
        searchSeed: z.int().optional(),
        preferSearch: z.boolean().optional(),
      })
      .optional(),
  })
  .transform(({ keptNote, keptDrafts, browserDefaults, system, ...rest }) => {
    const { batteryLow, ...systemRest } = system;
    const normalizedSystem = batteryLow === undefined ? systemRest : { ...systemRest, batteryLow };
    const normalizedDrafts = keptNote ? [{ kind: 'notepad' as const, ...keptNote }] : keptDrafts;
    const normalizedBrowserDefaults =
      browserDefaults === undefined
        ? undefined
        : {
            ...(browserDefaults.searchSeed !== undefined ? { searchSeed: browserDefaults.searchSeed } : {}),
            ...(browserDefaults.preferSearch !== undefined ? { preferSearch: browserDefaults.preferSearch } : {}),
          };
    return repairLoaded({
      ...rest,
      system: normalizedSystem,
      ...(normalizedDrafts !== undefined ? { keptDrafts: normalizedDrafts } : {}),
      ...(normalizedBrowserDefaults !== undefined ? { browserDefaults: normalizedBrowserDefaults } : {}),
    });
  }) satisfies z.ZodType<DesktopState>;

/** The saved document for the toy desktop's free play, one per profile. */
export const desktopDocument = activityStateDocument<DesktopState>({
  schema: desktopStateSchema,
  defaults: sampleDesktop,
});
