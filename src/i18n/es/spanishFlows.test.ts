import { afterEach, describe, expect, it } from 'vitest';
import { createToyClipboard } from '../../app/inputGuards.ts';
import { clearLocaleOverlay, setActiveLocale, setLocaleOverlay, t, tIn } from '../../core/strings/defineStrings.ts';
import { resolveActivityLocale } from '../../core/strings/localeSupport.ts';
import { namespacesForActivity } from '../../app/i18n/LocaleProvider.tsx';
import { allActivityModules } from '../../registry/activities.ts';
import { spanishNamespaces, spanishOverlay } from '../../registry/spanishBundle.ts';
import { createBrowser, downloadForPage } from '../../features/toy-desktop/model/apps/toyWeb.ts';
import {
  DOWNLOADABLE_PAGES,
  formatToyAddress,
  resolveToyAddress,
  searchPageId,
} from '../../features/toy-desktop/model/apps/toyWebPages.ts';
import { buildDesktop, note } from '../../features/toy-desktop/model/build.ts';
import { reduce } from '../../features/toy-desktop/model/desktop.ts';
import {
  createFolder,
  displayNodeLabel,
  getNode,
  HOME_ID,
  renameNode,
  restoreNode,
  searchByName,
  trashNode,
} from '../../features/toy-desktop/model/fileSystem.ts';
import { startSteps, stepAfter } from '../../features/toy-desktop/lessons/harness/stepWalk.ts';
import type { Band } from '../../core/bands.ts';
import { parseDocument } from '../../core/storage/document.ts';
import { desktopDocument } from '../../features/toy-desktop/model/schema.ts';
import { forSaving, withPaintings } from '../../features/toy-desktop/activities/toy-desktop-free-play/saving.ts';
import { sampleDesktop } from '../../features/toy-desktop/model/sampleContent.ts';
import { displayNodeName } from '../../features/toy-desktop/desktop/labels.ts';
import { windowTitle } from '../../features/toy-desktop/desktop/windowTitle.ts';
import {
  COMPUTER_NAME_HANDLES,
  generateLevel as generateControlsLevel,
  isMatched as isControlMatched,
} from '../../features/toy-desktop/lessons/controls/level.ts';
import { generateLevel as generateCopyPasteLevel } from '../../features/toy-desktop/lessons/copy-and-paste/level.ts';
import { generateLevel as generateFilesLevel } from '../../features/toy-desktop/lessons/files-and-folders/level.ts';
import { generateLevel as generateFindItLevel } from '../../features/toy-desktop/lessons/find-it/level.ts';
import { TARGETS_ES } from '../../features/toy-desktop/lessons/find-it/targets.ts';
import { LESSON_PICTURES, LESSON_TUNES, filesOfKind } from '../../features/toy-desktop/lessons/harness/lessonFiles.ts';
import { generateLevel as generateMenusLevel } from '../../features/toy-desktop/lessons/menus/level.ts';
import { generateLevel as generateMoveResizeLevel } from '../../features/toy-desktop/lessons/move-and-resize/level.ts';
import { generateLevel as generateOneClickLevel } from '../../features/toy-desktop/lessons/one-click-or-two/level.ts';
import { oneClickSteps } from '../../features/toy-desktop/lessons/one-click-or-two/steps.ts';
import { generateLevel as generateOpenCloseLevel } from '../../features/toy-desktop/lessons/open-and-close/level.ts';
import {
  generateLevel as generateSaveOpenLevel,
  WORK,
} from '../../features/toy-desktop/lessons/save-and-open/level.ts';
import { generateLevel as generateSwitchLevel } from '../../features/toy-desktop/lessons/switch-windows/level.ts';
import { generateLevel as generateToyWebLevel } from '../../features/toy-desktop/lessons/the-toy-web/level.ts';
import { toyWebSteps } from '../../features/toy-desktop/lessons/the-toy-web/steps.ts';
import { generateLevel as generateJobLevel } from '../../features/toy-desktop/lessons/toy-computer-jobs/level.ts';
import { jobSteps } from '../../features/toy-desktop/lessons/toy-computer-jobs/steps.ts';
import { generateLevel as generateTrashLevel } from '../../features/toy-desktop/lessons/trash/level.ts';
import { generateLevel as generateUndoRedoLevel } from '../../features/toy-desktop/lessons/undo-and-redo/level.ts';
import { generateLevel as generateNameLevel } from '../../features/computer-skills/activities/type-your-name/level.ts';
import { generateLevel as generateShortcutLevel } from '../../features/computer-skills/activities/shortcut-workshop/level.ts';

afterEach(() => {
  setActiveLocale('en');
  clearLocaleOverlay('es');
});

const ENGLISH_FILE_NAMES = new Set([
  ...LESSON_PICTURES.map((each) => each.name),
  ...LESSON_TUNES.map((each) => each.name),
  ...filesOfKind('note', 'en').map((each) => each.name),
  'Fox',
  'Owl',
  'Frog',
  'Bee',
  'Song',
  'Frogs',
  'My painting',
  'Old note',
  'New note',
  'Frog song',
  'Clue',
  'Answer',
  'Seeds',
  'Boat',
  'Sunflower',
  'Butterfly',
  'Rainbow',
]);

const withComputerName = (computerName: string) => {
  const base = generateControlsLevel(7, 6, 'band-6-8').desktop;
  return { ...base, settings: { ...base.settings, computerName } };
};

function servedRounds(activityId: string): { band: Band; difficulty: number }[] {
  const mod = allActivityModules.find(({ definition }) => definition.id === activityId);
  if (mod === undefined || mod.definition.kind !== 'rounds') {
    throw new Error(`Missing rounds activity ${activityId}`);
  }
  const rounds: { band: Band; difficulty: number }[] = [];
  for (const band of mod.definition.bands) {
    const range = mod.definition.difficulty[band];
    if (range === undefined) continue;
    for (let d = range.min; d <= range.max; d += 1) {
      rounds.push({ band, difficulty: d });
    }
  }
  return rounds;
}

describe('Spanish end-to-end flows, localization, and accent folding', () => {
  it('resolves Spanish toy web pages and searches with or without accents', () => {
    expect(resolveToyAddress('ranas')).toBe('frogs');
    expect(resolveToyAddress('ranas', { preferSearch: true })).toBe(searchPageId('frogs'));
    expect(resolveToyAddress('pinguinos')).toBe('penguins');
    expect(resolveToyAddress('pingüinos')).toBe('penguins');
    expect(resolveToyAddress('pinguinos', { preferSearch: true })).toBe(searchPageId('penguins'));
    expect(resolveToyAddress('arcoiris')).toBe('rainbow');
    expect(resolveToyAddress('arcoíris')).toBe('rainbow');
    expect(resolveToyAddress('arcoiris', { preferSearch: true })).toBe(searchPageId('rainbows'));
    expect(resolveToyAddress('buhos')).toBe('owls');
    expect(resolveToyAddress('búhos')).toBe('owls');
    expect(resolveToyAddress('cometas')).toBe('kites');
    expect(resolveToyAddress('buscar:abejas')).toBe(searchPageId('bees'));
    expect(resolveToyAddress('buscar:pinguinos')).toBe(searchPageId('penguins'));
    expect(resolveToyAddress('inicio')).toBe('start');
  });

  it('shows readable Spanish toy web addresses and keeps internal ids unchanged', () => {
    setActiveLocale('es');
    expect(formatToyAddress('start', 'es')).toBe('inicio');
    expect(formatToyAddress('frogs', 'es')).toBe('ranas');
    expect(formatToyAddress('search:bees', 'es')).toBe('buscar:abejas');
    expect(formatToyAddress('search:rainbows', 'es')).toBe('buscar:arcoíris');
    expect(createBrowser('start').address.text).toBe('inicio');
    expect(createBrowser('search:bees').address.text).toBe('buscar:abejas');
    expect(createBrowser('search:bees').tabs[0]?.history[0]).toBe('search:bees');
    expect(formatToyAddress('start', 'en')).toBe('start');
    expect(formatToyAddress('search:bees', 'en')).toBe('search:bees');
  });

  it('localizes only marked built-in folders, disambiguates collisions, and searches visible names', () => {
    setActiveLocale('es');
    const desktop = buildDesktop({
      size: { width: 1000, height: 600 },
      files: {
        Notes: { 'Lista de compras': note('leche') },
        Pictures: {},
        Music: {},
        Downloads: {},
        Paintings: {},
      },
      windows: [{ app: 'file-explorer', folder: 'Downloads' }],
    });
    const pairs: readonly [string, string][] = [
      ['Notes', 'Notas'],
      ['Pictures', 'Imágenes'],
      ['Music', 'Música'],
      ['Downloads', 'Descargas'],
      ['Paintings', 'Pinturas'],
    ];
    for (const [internal, expected] of pairs) {
      const node = Object.values(desktop.fs.nodes).find((each) => each.name === internal);
      if (node === undefined) throw new Error(`Missing folder node ${internal}`);
      expect(node.name).toBe(internal);
      expect(displayNodeName(node, desktop.fs)).toBe(expected);
    }
    const downloadsWindow = desktop.windows[0];
    if (downloadsWindow === undefined) throw new Error('Missing Downloads window');
    expect(windowTitle(desktop, downloadsWindow).text).toBe('Descargas');

    // Creating "Notas" in Spanish beside built-in "Notas" is rejected as duplicate so built-in stays "Notas".
    expect(createFolder(desktop.fs, HOME_ID, 'Notas', 'c1', undefined, 'es')).toEqual({
      ok: false,
      problem: 'duplicate',
    });
    // If the child created "Notas" in English (no collision with "Notes") and then switched to Spanish,
    // the child's "Notas" keeps its name and the built-in disambiguates to "Notas 2".
    const childNotas = createFolder(desktop.fs, HOME_ID, 'Notas', 'c1', undefined, 'en');
    if (!childNotas.ok) throw new Error('Could not create Notas in English');
    const notesNode = Object.values(childNotas.fs.nodes).find((each) => each.name === 'Notes');
    if (notesNode === undefined) throw new Error('Missing Notes');
    expect(displayNodeLabel(childNotas.fs, childNotas.node, 'es')).toBe('Notas');
    expect(displayNodeLabel(childNotas.fs, notesNode, 'es')).toBe('Notas 2');

    // Child-created nested "Music" is NOT translated.
    const nested = createFolder(childNotas.fs, notesNode.id, 'Music', 'c2');
    if (!nested.ok) throw new Error('Could not create nested Music');
    expect(displayNodeLabel(nested.fs, nested.node, 'es')).toBe('Music');

    // Renaming a built-in folder turns it into the child's own folder (strips systemFolder).
    const soloDesktop = buildDesktop({ size: { width: 1000, height: 600 }, files: { Notes: {} } });
    const soloNotes = Object.values(soloDesktop.fs.nodes).find((each) => each.name === 'Notes');
    if (soloNotes === undefined) throw new Error('Missing solo Notes');
    const renamed = renameNode(soloDesktop.fs, soloNotes.id, 'Pictures');
    if (!renamed.ok) throw new Error('Could not rename built-in');
    expect(renamed.node.kind === 'folder' && renamed.node.systemFolder).toBeUndefined();
    expect(displayNodeLabel(renamed.fs, renamed.node, 'es')).toBe('Pictures');

    // Search matches visible names in the active language only ("Pictures" and "Downloads" do not match "Imágenes"/"Descargas").
    expect(searchByName(desktop.fs, 'imagenes', 'es').map((n) => n.name)).toEqual(['Pictures']);
    expect(searchByName(desktop.fs, 'descargas', 'es').map((n) => n.name)).toEqual(['Downloads']);
    expect(searchByName(desktop.fs, 'Downloads', 'es')).toEqual([]);
    expect(searchByName(desktop.fs, 'Pictures', 'es')).toEqual([]);
    expect(searchByName(desktop.fs, 'Notas', 'en')).toEqual([]);
    expect(searchByName(desktop.fs, 'Notes', 'en').map((n) => n.name)).toEqual(['Notes']);
  });

  it('creates New folder as Nueva carpeta in Spanish and localizes all 8 toy web downloads', () => {
    setLocaleOverlay('es', spanishOverlay);
    setActiveLocale('es');
    const env = { clipboard: createToyClipboard() };
    const desktop = buildDesktop({
      size: { width: 1000, height: 600 },
      windows: [{ app: 'file-explorer' }],
    });
    const made = reduce(desktop, { type: 'command', windowId: 'w1', command: 'new-folder' }, env);
    expect(made.events.find((e) => e.type === 'folder-created')).toMatchObject({ name: 'Nueva carpeta' });

    for (const pageId of DOWNLOADABLE_PAGES) {
      const esDownload = downloadForPage(pageId);
      setActiveLocale('en');
      const enDownload = downloadForPage(pageId);
      setActiveLocale('es');
      expect(esDownload, pageId).toBeDefined();
      expect(enDownload, pageId).toBeDefined();
      expect(esDownload?.name, `${pageId} download name`).not.toBe(enDownload?.name);
      expect(esDownload?.text, `${pageId} download text`).not.toBe(enDownload?.text);
    }

    // Downloading and reopening in Spanish tracks the saved node by ID across language switches.
    const webLevel = generateToyWebLevel(2, 6, 'band-9-12');
    const steps = toyWebSteps(webLevel, false);
    const saved = reduce(webLevel.desktop, { type: 'browser', windowId: 'w1', action: { type: 'download' } }, env);
    const dlEvent = saved.events.find((e) => e.type === 'browser-downloaded');
    if (dlEvent === undefined || dlEvent.type !== 'browser-downloaded') throw new Error('Expected browser-downloaded');
    let progress = startSteps(webLevel.desktop);
    progress = stepAfter(
      steps,
      progress,
      saved,
      { type: 'browser', windowId: 'w1', action: { type: 'download' } },
      env.clipboard,
    ).progress;
    expect(progress.step).toBe(1);
    setActiveLocale('en');
    const opened = reduce(saved.state, { type: 'open-file', fileId: dlEvent.nodeId }, env);
    progress = stepAfter(
      steps,
      progress,
      opened,
      { type: 'open-file', fileId: dlEvent.nodeId },
      env.clipboard,
    ).progress;
    expect(progress.step).toBe(2);
    setActiveLocale('es');
  });

  it('prevents duplicate Descargas collisions after trash + re-download + restore (finding 3)', () => {
    setLocaleOverlay('es', spanishOverlay);
    setActiveLocale('es');
    const env = { clipboard: createToyClipboard() };
    const start = buildDesktop({ windows: [{ app: 'browser', page: 'frogs' }] });
    const first = reduce(start, { type: 'browser', windowId: 'w1', action: { type: 'download' } }, env);
    const dl1 = first.events.find((e) => e.type === 'browser-downloaded');
    if (dl1 === undefined || dl1.type !== 'browser-downloaded') throw new Error('Expected first download');
    const trashed = trashNode(first.state.fs, dl1.folderId);
    if (!trashed.ok) throw new Error(trashed.problem);
    const second = reduce(
      { ...first.state, fs: trashed.fs },
      { type: 'browser', windowId: 'w1', action: { type: 'download' } },
      env,
    );
    const dl2 = second.events.find((e) => e.type === 'browser-downloaded');
    if (dl2 === undefined || dl2.type !== 'browser-downloaded') throw new Error('Expected second download');
    const restored = restoreNode(second.state.fs, dl1.folderId);
    if (!restored.ok) throw new Error(restored.problem);
    const f1 = getNode(restored.fs, dl1.folderId);
    const f2 = getNode(restored.fs, dl2.folderId);
    if (f1 === undefined || f2 === undefined) throw new Error('Missing restored folders');
    const labels = [displayNodeLabel(restored.fs, f1, 'es'), displayNodeLabel(restored.fs, f2, 'es')].toSorted();
    expect(labels).toEqual(['Descargas', 'Descargas 2']);
    expect(
      searchByName(restored.fs, 'descargas', 'es')
        .map((n) => displayNodeLabel(restored.fs, n, 'es'))
        .toSorted(),
    ).toEqual(['Descargas', 'Descargas 2']);
  });

  it('rejects spoofing a download via Save As in both Spanish and English (finding 4)', () => {
    setLocaleOverlay('es', spanishOverlay);
    for (const locale of ['es', 'en'] as const) {
      setActiveLocale(locale);
      const env = { clipboard: createToyClipboard() };
      const level = generateToyWebLevel(2, 6, 'band-9-12');
      expect(level.targetPage).toBe('kites');
      const steps = toyWebSteps(level, false);
      let state = level.desktop;
      let progress = startSteps(state);
      const goFrogs = {
        type: 'browser' as const,
        windowId: 'w1',
        action: { type: 'navigate' as const, pageId: 'frogs', how: 'link' as const },
      };
      let tr = reduce(state, goFrogs, env);
      progress = stepAfter(steps, progress, tr, goFrogs, env.clipboard).progress;
      state = tr.state;
      const dlFrog = { type: 'browser' as const, windowId: 'w1', action: { type: 'download' as const } };
      tr = reduce(state, dlFrog, env);
      progress = stepAfter(steps, progress, tr, dlFrog, env.clipboard).progress;
      state = tr.state;
      const frogDl = tr.events.find((e) => e.type === 'browser-downloaded');
      if (frogDl === undefined || frogDl.type !== 'browser-downloaded') throw new Error('Expected frog download');
      const openFrog = { type: 'open-file' as const, fileId: frogDl.nodeId };
      tr = reduce(state, openFrog, env);
      progress = stepAfter(steps, progress, tr, openFrog, env.clipboard).progress;
      state = tr.state;
      const notepadWin = state.windows.find((w) => w.app.kind === 'notepad');
      if (notepadWin === undefined) throw new Error('Expected notepad');
      const saveAs = { type: 'command' as const, windowId: notepadWin.id, command: 'save-as' as const };
      tr = reduce(state, saveAs, env);
      progress = stepAfter(steps, progress, tr, saveAs, env.clipboard).progress;
      state = tr.state;
      const openDl = {
        type: 'dialog' as const,
        windowId: notepadWin.id,
        action: { type: 'open-folder' as const, folderId: frogDl.folderId },
      };
      tr = reduce(state, openDl, env);
      progress = stepAfter(steps, progress, tr, openDl, env.clipboard).progress;
      state = tr.state;
      const spoofName = locale === 'es' ? 'Kite tips' : 'Consejos para cometas';
      const selectAll = {
        type: 'text' as const,
        windowId: notepadWin.id,
        field: 'file-name' as const,
        op: { type: 'select' as const, anchor: 0, caret: 99 },
      };
      tr = reduce(state, selectAll, env);
      state = tr.state;
      const typeName = {
        type: 'text' as const,
        windowId: notepadWin.id,
        field: 'file-name' as const,
        op: { type: 'insert' as const, text: spoofName },
      };
      tr = reduce(state, typeName, env);
      state = tr.state;
      const confirm = { type: 'dialog' as const, windowId: notepadWin.id, action: { type: 'confirm' as const } };
      tr = reduce(state, confirm, env);
      progress = stepAfter(steps, progress, tr, confirm, env.clipboard).progress;
      expect(progress.step, `${locale} spoofed download credited`).toBe(0);
    }
  });

  it('reuses unmarked pre-mark Downloads folder on download in English (finding 5)', () => {
    setActiveLocale('en');
    const env = { clipboard: createToyClipboard() };
    const base = buildDesktop({
      files: { Downloads: { 'Kite tips': note('Fly a kite in open space.\nStay far from trees and wires.') } },
      windows: [{ app: 'browser', page: 'kites' }],
    });
    const oldFolder = Object.values(base.fs.nodes).find((n) => n.name === 'Downloads');
    if (oldFolder?.kind !== 'folder') throw new Error('Missing Downloads');
    const unmarked = {
      id: oldFolder.id,
      name: 'Downloads',
      parentId: HOME_ID,
      trashedFrom: null,
      kind: 'folder' as const,
    };
    const start = { ...base, fs: { nodes: { ...base.fs.nodes, [oldFolder.id]: unmarked } } };
    const res = reduce(start, { type: 'browser', windowId: 'w1', action: { type: 'download' } }, env);
    const homeFolders = Object.values(res.state.fs.nodes).filter((n) => n.parentId === HOME_ID && n.kind === 'folder');
    expect(homeFolders.map((n) => n.name)).toEqual(['Downloads']);
    const notesInDl = Object.values(res.state.fs.nodes).filter((n) => n.parentId === oldFolder.id);
    expect(notesInDl).toHaveLength(1);
    expect(res.events.find((e) => e.type === 'browser-downloaded')).toMatchObject({ folderId: oldFolder.id });
  });

  it('starts rename from the displayed Spanish name and keeps the mark when unchanged (finding 6)', () => {
    setLocaleOverlay('es', spanishOverlay);
    setActiveLocale('es');
    const env = { clipboard: createToyClipboard() };
    const start = buildDesktop({
      files: { Pictures: {} },
      windows: [{ app: 'file-explorer', folder: '' }],
    });
    const pics = Object.values(start.fs.nodes).find((n) => n.name === 'Pictures');
    if (pics === undefined) throw new Error('Missing Pictures');
    const started = reduce(
      start,
      { type: 'explorer', windowId: 'w1', action: { type: 'start-rename', nodeId: pics.id } },
      env,
    );
    const exp = started.state.windows[0]?.app;
    if (exp?.kind !== 'file-explorer' || exp.rename === null) throw new Error('Expected rename field');
    expect(exp.rename.field.text).toBe('Imágenes');
    const committed = reduce(
      started.state,
      { type: 'explorer', windowId: 'w1', action: { type: 'commit-rename' } },
      env,
    );
    expect(committed.events).toContainEqual({ type: 'name-kept', nodeId: pics.id });
    const after = getNode(committed.state.fs, pics.id);
    expect(after?.kind === 'folder' && after.systemFolder).toBe('pictures');
  });

  it('tracks moved/re-downloaded target copies and rejects Save As overwrite without open event (L1f)', () => {
    setLocaleOverlay('es', spanishOverlay);
    for (const locale of ['en', 'es'] as const) {
      setActiveLocale(locale);
      const env = { clipboard: createToyClipboard() };
      const level = generateToyWebLevel(2, 6, 'band-9-12');
      expect(level.targetPage).toBe('kites');
      const steps = toyWebSteps(level, false);
      let state = level.desktop;
      let progress = startSteps(state);
      const apply = (action: Parameters<typeof reduce>[1]) => {
        const tr = reduce(state, action, env);
        const res = stepAfter(steps, progress, tr, action, env.clipboard);
        state = res.kind === 'restore' || (res.kind === 'done' && res.putBack) ? res.progress.start : tr.state;
        progress = res.progress;
        return tr;
      };

      // Save Kite tips -> step 1.
      const dl1Tr = apply({ type: 'browser', windowId: 'w1', action: { type: 'download' } });
      const dl1 = dl1Tr.events.find((e) => e.type === 'browser-downloaded');
      if (dl1?.type !== 'browser-downloaded') throw new Error('Expected dl1');
      expect(progress.step, `${locale} after dl1`).toBe(1);

      // Open Files, move it from Downloads to Home, close Files -> back to step 0 (not stranded on Home copy).
      apply({ type: 'open-app', app: 'file-explorer' });
      const explorerWin = state.windows.find((w) => w.app.kind === 'file-explorer');
      if (explorerWin === undefined) throw new Error('Expected file-explorer window');
      apply({
        type: 'explorer',
        windowId: explorerWin.id,
        action: { type: 'move', nodeId: dl1.nodeId, toId: HOME_ID },
      });
      expect(progress.step, `${locale} after move to Home`).toBe(0);
      apply({ type: 'close-window', windowId: explorerWin.id });

      // Save again -> new copy n_new in Downloads -> step 1.
      const dl2Tr = apply({ type: 'browser', windowId: 'w1', action: { type: 'download' } });
      const dl2 = dl2Tr.events.find((e) => e.type === 'browser-downloaded');
      if (dl2?.type !== 'browser-downloaded') throw new Error('Expected dl2');
      expect(dl2.nodeId).not.toBe(dl1.nodeId);
      expect(progress.step, `${locale} after dl2`).toBe(1);

      // Open the new copy in Downloads -> step 2.
      apply({ type: 'open-file', fileId: dl2.nodeId });
      expect(progress.step, `${locale} after open dl2`).toBe(2);
    }

    // Overwriting Kite tips via Save As from Frog facts must NOT finish step 1.
    for (const locale of ['en', 'es'] as const) {
      setActiveLocale(locale);
      const env = { clipboard: createToyClipboard() };
      const level = generateToyWebLevel(2, 6, 'band-9-12');
      const steps = toyWebSteps(level, false);
      let state = level.desktop;
      let progress = startSteps(state);
      const apply = (action: Parameters<typeof reduce>[1]) => {
        const tr = reduce(state, action, env);
        const res = stepAfter(steps, progress, tr, action, env.clipboard);
        state = res.kind === 'restore' || (res.kind === 'done' && res.putBack) ? res.progress.start : tr.state;
        progress = res.progress;
        return tr;
      };

      const kiteDl = apply({ type: 'browser', windowId: 'w1', action: { type: 'download' } }).events.find(
        (e) => e.type === 'browser-downloaded',
      );
      if (kiteDl?.type !== 'browser-downloaded') throw new Error('Expected kiteDl');
      expect(progress.step).toBe(1);

      apply({ type: 'browser', windowId: 'w1', action: { type: 'navigate', pageId: 'frogs', how: 'link' } });
      const frogDl = apply({ type: 'browser', windowId: 'w1', action: { type: 'download' } }).events.find(
        (e) => e.type === 'browser-downloaded',
      );
      if (frogDl?.type !== 'browser-downloaded') throw new Error('Expected frogDl');
      apply({ type: 'open-file', fileId: frogDl.nodeId });
      const notepadWin = state.windows.find((w) => w.app.kind === 'notepad');
      if (notepadWin === undefined) throw new Error('Expected notepad');
      apply({ type: 'command', windowId: notepadWin.id, command: 'save-as' });
      apply({ type: 'dialog', windowId: notepadWin.id, action: { type: 'open-folder', folderId: kiteDl.folderId } });
      apply({
        type: 'text',
        windowId: notepadWin.id,
        field: 'file-name',
        op: { type: 'select', anchor: 0, caret: 99 },
      });
      apply({
        type: 'text',
        windowId: notepadWin.id,
        field: 'file-name',
        op: { type: 'insert', text: kiteDl.name },
      });
      apply({ type: 'dialog', windowId: notepadWin.id, action: { type: 'confirm' } });
      // Confirm replace.
      apply({ type: 'dialog', windowId: notepadWin.id, action: { type: 'confirm' } });
      expect(progress.step, `${locale} Save As overwrite must not complete round`).toBe(0);
    }
  });

  it('starts toy-web download lessons with marked Downloads already in Home (L1f)', () => {
    setLocaleOverlay('es', spanishOverlay);
    setActiveLocale('es');
    const env = { clipboard: createToyClipboard() };
    const level = generateToyWebLevel(2, 6, 'band-9-12');
    const dlFolder = Object.values(level.desktop.fs.nodes).find(
      (node) => node.kind === 'folder' && node.systemFolder === 'downloads' && node.parentId === HOME_ID,
    );
    expect(dlFolder, 'Downloads should exist at lesson start').toBeDefined();
    if (dlFolder === undefined) return;
    expect(displayNodeLabel(level.desktop.fs, dlFolder, 'es')).toBe('Descargas');

    // Trying to create "Descargas" beside it is rejected as duplicate.
    expect(createFolder(level.desktop.fs, HOME_ID, 'Descargas', 'c-dup')).toEqual({ ok: false, problem: 'duplicate' });

    // Downloading Cometas saves directly into that Descargas folder.
    const saved = reduce(level.desktop, { type: 'browser', windowId: 'w1', action: { type: 'download' } }, env);
    expect(saved.events.find((e) => e.type === 'browser-downloaded')).toMatchObject({ folderId: dlFolder.id });
  });

  it('preserves built-in mark when an untouched rename draft reloads in another language (L1f)', () => {
    setLocaleOverlay('es', spanishOverlay);
    setActiveLocale('es');
    const env = { clipboard: createToyClipboard() };
    const start = buildDesktop({
      files: { Paintings: {}, Pictures: {} },
      windows: [{ app: 'file-explorer', folder: '' }],
    });
    const paintings = Object.values(start.fs.nodes).find((n) => n.name === 'Paintings');
    if (paintings === undefined) throw new Error('Missing Paintings');

    // Start rename in Spanish without typing, autosave, reload in English, press Enter.
    const started = reduce(
      start,
      { type: 'explorer', windowId: 'w1', action: { type: 'start-rename', nodeId: paintings.id } },
      env,
    );
    const savedJson = JSON.stringify({ version: 1, state: forSaving(started.state) });
    const parsed = parseDocument(savedJson, desktopDocument);
    if (!parsed.ok) throw new Error(parsed.detail);

    setActiveLocale('en');
    const committed = reduce(
      parsed.value.state,
      { type: 'explorer', windowId: 'w1', action: { type: 'commit-rename' } },
      env,
    );
    expect(committed.events).toContainEqual({ type: 'name-kept', nodeId: paintings.id });
    const after = getNode(committed.state.fs, paintings.id);
    expect(after?.name).toBe('Paintings');
    expect(after?.kind === 'folder' && after.systemFolder).toBe('paintings');

    // Next gallery import must reuse the same Paintings folder instead of creating a second one.
    const imported = withPaintings(committed.state, ['3f2a9c1e-0000-4000-8000-000000000099']);
    const homePaintings = Object.values(imported.fs.nodes).filter(
      (n) => n.parentId === HOME_ID && n.kind === 'folder' && n.name.startsWith('Paintings'),
    );
    expect(homePaintings.map((n) => n.id)).toEqual([paintings.id]);

    // A real edit in the draft is kept as typed and strips the mark.
    setActiveLocale('es');
    const startedReal = reduce(
      start,
      { type: 'explorer', windowId: 'w1', action: { type: 'start-rename', nodeId: paintings.id } },
      env,
    );
    const typed = reduce(
      startedReal.state,
      { type: 'text', windowId: 'w1', field: 'rename', op: { type: 'insert', text: 'Arte' } },
      env,
    );
    setActiveLocale('en');
    const committedReal = reduce(
      typed.state,
      { type: 'explorer', windowId: 'w1', action: { type: 'commit-rename' } },
      env,
    );
    const afterReal = getNode(committedReal.state.fs, paintings.id);
    expect(afterReal?.name).toBe('Arte');
    expect(afterReal?.kind === 'folder' && afterReal.systemFolder).toBeUndefined();
  });

  it('does not fold accents in English Controls answers (finding 9)', () => {
    setActiveLocale('en');
    const owlTarget = { kind: 'text' as const, value: 'Owl' as const };
    expect(isControlMatched(withComputerName('Owl'), owlTarget)).toBe(true);
    expect(isControlMatched(withComputerName('owl'), owlTarget)).toBe(true);
    expect(isControlMatched(withComputerName('Öwl'), owlTarget)).toBe(false);
    expect(isControlMatched(withComputerName('Búho'), owlTarget)).toBe(false);
  });

  it('matches localized Controls computer names ignoring accents and rejects English', () => {
    setLocaleOverlay('es', spanishOverlay);
    setActiveLocale('es');
    const owlTarget = { kind: 'text' as const, value: 'Owl' as const };
    expect(t(COMPUTER_NAME_HANDLES.Owl)).toBe('Búho');
    expect(isControlMatched(withComputerName('Búho'), owlTarget)).toBe(true);
    expect(isControlMatched(withComputerName('Buho'), owlTarget)).toBe(true);
    expect(isControlMatched(withComputerName('buho'), owlTarget)).toBe(true);
    expect(isControlMatched(withComputerName('Owl'), owlTarget)).toBe(false);
  });

  it('enforces original round name only when renaming in toy-computer-jobs', () => {
    setLocaleOverlay('es', spanishOverlay);
    setActiveLocale('es');
    const env = { clipboard: createToyClipboard() };
    let level = generateJobLevel(1, 1, 'band-6-8');
    for (let seed = 0; seed < 80 && level.job !== 'my-picture-go'; seed += 1) {
      level = generateJobLevel(seed, 1, 'band-6-8');
    }
    expect(level.job).toBe('my-picture-go');
    const targetId = level.copyNodeId;
    if (targetId === undefined) throw new Error('Missing copyNodeId');
    expect(getNode(level.desktop.fs, targetId)?.name).toBe('Mi pintura');
    const steps = jobSteps(level);
    const opened = reduce(level.desktop, { type: 'open-file', fileId: targetId }, env);
    const renamed = renameNode(opened.state.fs, targetId, 'My painting');
    if (!renamed.ok) throw new Error('Could not rename to My painting');
    expect(steps[0]?.done({ ...opened.state, fs: renamed.fs }, opened.events)).toBe(true);
    expect(steps[0]?.done(opened.state, opened.events)).toBe(false);
  });

  it('opens every served level and band of translated Toy computer lessons in Spanish with no English leaks', () => {
    setLocaleOverlay('es', spanishOverlay);
    setActiveLocale('es');
    const seeds = [0, 1, 2, 7, 14];
    const leaked: string[] = [];
    const checkNames = (
      where: string,
      fsNodes: Record<string, { name: string; kind: string; parentId: string | null; systemFolder?: string }>,
    ) => {
      for (const node of Object.values(fsNodes)) {
        if (node.kind === 'folder' && (node.systemFolder !== undefined || node.parentId === null)) continue;
        if (node.kind === 'folder') {
          if (
            [
              'School',
              'Games',
              'Holiday',
              'Drawings',
              'Songs',
              'Stories',
              'Old things',
              'Projects',
              'Garden',
              'Pets',
            ].includes(node.name)
          ) {
            leaked.push(`${where}: folder "${node.name}"`);
          }
          continue;
        }
        // "Tractor" is spelled the same in English and Spanish.
        if (node.name !== 'Tractor' && ENGLISH_FILE_NAMES.has(node.name)) {
          leaked.push(`${where}: file "${node.name}"`);
        }
      }
    };

    // Free play fresh desktop
    const fresh = sampleDesktop();
    checkNames('sampleDesktop', fresh.fs.nodes);

    for (const seed of seeds) {
      for (const { band, difficulty: d } of servedRounds('controls')) {
        const ctl = generateControlsLevel(seed, d, band);
        for (const target of ctl.targets) {
          if (target.kind === 'text') {
            const shown = t(COMPUTER_NAME_HANDLES[target.value]);
            if (shown === target.value) leaked.push(`controls ${band} d${d} s${seed}: target "${shown}"`);
            if (!isControlMatched(withComputerName(shown), target)) {
              leaked.push(`controls ${band} d${d} s${seed}: rejected Spanish "${shown}"`);
            }
            if (isControlMatched(withComputerName(target.value), target)) {
              leaked.push(`controls ${band} d${d} s${seed}: accepted English "${target.value}"`);
            }
          }
        }
      }

      for (const { band, difficulty: d } of servedRounds('copy-and-paste')) {
        const cp = generateCopyPasteLevel(seed, d, band);
        for (const win of cp.desktop.windows) {
          if (win.app.kind === 'notepad' && win.app.editor.text.includes('The answer is')) {
            leaked.push(`copy-and-paste ${band} d${d} s${seed}: "${win.app.editor.text}"`);
          }
        }
      }

      for (const { band, difficulty: d } of servedRounds('files-and-folders')) {
        checkNames(`files-and-folders ${band} d${d} s${seed}`, generateFilesLevel(seed, d, band).desktop.fs.nodes);
      }

      for (const { band, difficulty: d } of servedRounds('find-it')) {
        const findIt = generateFindItLevel(seed, d, band);
        checkNames(`find-it ${band} d${d} s${seed}`, findIt.desktop.fs.nodes);
        const targetNode = getNode(findIt.desktop.fs, findIt.fileId);
        if (!TARGETS_ES.some((item) => item.name === targetNode?.name)) {
          leaked.push(`find-it ${band} d${d} s${seed}: target "${targetNode?.name}"`);
        }
      }

      for (const { band, difficulty: d } of servedRounds('menus')) {
        const menus = generateMenusLevel(seed, d, band);
        checkNames(`menus ${band} d${d} s${seed}`, menus.desktop.fs.nodes);
        for (const win of menus.desktop.windows) {
          if (win.app.kind === 'notepad' && win.app.editor.text.includes('Frogs can jump far.')) {
            leaked.push(`menus ${band} d${d} s${seed}: note text`);
          }
        }
      }

      for (const { band, difficulty: d } of servedRounds('move-and-resize')) {
        checkNames(`move-and-resize ${band} d${d} s${seed}`, generateMoveResizeLevel(seed, d, band).desktop.fs.nodes);
      }

      for (const { band, difficulty: d } of servedRounds('one-click-or-two')) {
        const oc = generateOneClickLevel(seed, d, band);
        checkNames(`one-click-or-two ${band} d${d} s${seed}`, oc.desktop.fs.nodes);
        const ocSteps = oneClickSteps(oc, false);
        if (ocSteps.length !== 2) {
          leaked.push(`one-click-or-two ${band} d${d} s${seed}: expected 2 steps, got ${ocSteps.length}`);
        }
      }

      for (const { band, difficulty: d } of servedRounds('open-and-close')) {
        checkNames(`open-and-close ${band} d${d} s${seed}`, generateOpenCloseLevel(seed, d, band).desktop.fs.nodes);
      }

      for (const { band, difficulty: d } of servedRounds('save-and-open')) {
        const saveOpen = generateSaveOpenLevel(seed, d, band);
        checkNames(`save-and-open ${band} d${d} s${seed}`, saveOpen.desktop.fs.nodes);
        if ((WORK as readonly string[]).includes(saveOpen.text)) {
          leaked.push(`save-and-open ${band} d${d} s${seed}: "${saveOpen.text}"`);
        }
      }

      for (const { band, difficulty: d } of servedRounds('switch-windows')) {
        checkNames(`switch-windows ${band} d${d} s${seed}`, generateSwitchLevel(seed, d, band).desktop.fs.nodes);
      }

      for (const { band, difficulty: d } of servedRounds('the-toy-web')) {
        const tw = generateToyWebLevel(seed, d, band);
        if (tw.mode === 'download' && tw.downloadName !== null) {
          const esDownload = downloadForPage(tw.targetPage);
          setActiveLocale('en');
          const englishDownload = downloadForPage(tw.targetPage);
          setActiveLocale('es');
          if (esDownload?.name === englishDownload?.name || esDownload?.text === englishDownload?.text) {
            leaked.push(`the-toy-web ${band} d${d} s${seed}: "${tw.downloadName}"`);
          }
        }
        for (const win of tw.desktop.windows) {
          if (win.app.kind === 'browser') {
            const addr = win.app.address.text.toLowerCase();
            if (addr === 'start' || addr.startsWith('search:')) {
              leaked.push(`the-toy-web ${band} d${d} s${seed}: address "${addr}"`);
            }
          }
        }
      }

      for (const { band, difficulty: d } of servedRounds('toy-computer-jobs')) {
        const job = generateJobLevel(seed, d, band);
        checkNames(`toy-computer-jobs ${band} d${d} s${seed}`, job.desktop.fs.nodes);
        if (jobSteps(job).length === 0) {
          leaked.push(`toy-computer-jobs ${band} d${d} s${seed}: no steps`);
        }
      }

      for (const { band, difficulty: d } of servedRounds('trash')) {
        checkNames(`trash ${band} d${d} s${seed}`, generateTrashLevel(seed, d, band).desktop.fs.nodes);
      }

      for (const { band, difficulty: d } of servedRounds('undo-and-redo')) {
        const ur = generateUndoRedoLevel(seed, d, band);
        checkNames(`undo-and-redo ${band} d${d} s${seed}`, ur.desktop.fs.nodes);
        if (
          ur.sentence !== undefined &&
          /I like |We saw a |My dog can |The sun is |Let us go/.test(ur.sentence.after)
        ) {
          leaked.push(`undo-and-redo ${band} d${d} s${seed}: "${ur.sentence.after}"`);
        }
      }
    }

    // Spot-check translated Computer skills generators too.
    const nameLevel = generateNameLevel(1, 1, 'band-3-5');
    expect(['Zorro', 'Oso', 'Venado', 'Nutria', 'Pato', 'Rana', 'Panda', 'Lobo']).toContain(nameLevel.sampleName);
    const shortcut = generateShortcutLevel(1, 1, 'band-6-8');
    expect(shortcut.text).toContain('Lista del jardín');

    expect(leaked).toEqual([]);
  });

  it('returns Spanish text for every Spanish-resolved activity title, goal, and instruction across bands', () => {
    setLocaleOverlay('es', spanishOverlay);
    setActiveLocale('es');
    const spanishCount = { value: 0 };
    for (const { definition } of allActivityModules) {
      const locale = resolveActivityLocale('es', namespacesForActivity(definition), spanishNamespaces);
      if (locale !== 'es') continue;
      spanishCount.value += 1;
      for (const handle of [definition.title, definition.goal, definition.instruction]) {
        const esText = tIn(handle, 'es');
        expect(esText.trim().length, `${definition.id}: ${handle.id} is empty`).toBeGreaterThan(0);
        expect(spanishOverlay.has(handle.id), `${definition.id}: missing overlay entry for ${handle.id}`).toBe(true);
      }
    }
    expect(spanishCount.value).toBeGreaterThanOrEqual(45);
  });
});
