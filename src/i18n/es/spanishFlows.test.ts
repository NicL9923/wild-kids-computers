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
  searchByName,
} from '../../features/toy-desktop/model/fileSystem.ts';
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

    // Child-created "Notas" beside built-in "Notes" keeps "Notas" and disambiguates the built-in.
    const childNotas = createFolder(desktop.fs, HOME_ID, 'Notas', 'c1');
    if (!childNotas.ok) throw new Error('Could not create Notas');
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

    // Downloading and reopening in Spanish finds the saved node even if the language switches or a sibling shares the name.
    const webLevel = generateToyWebLevel(2, 6, 'band-9-12');
    const steps = toyWebSteps(webLevel, false);
    const saved = reduce(webLevel.desktop, { type: 'browser', windowId: 'w1', action: { type: 'download' } }, env);
    const dlEvent = saved.events.find((e) => e.type === 'browser-downloaded');
    if (dlEvent === undefined || dlEvent.type !== 'browser-downloaded') throw new Error('Expected browser-downloaded');
    expect(steps[0]?.done(saved.state, saved.events)).toBe(true);
    setActiveLocale('en');
    const opened = reduce(saved.state, { type: 'open-file', fileId: dlEvent.nodeId }, env);
    expect(steps[1]?.done(opened.state, opened.events)).toBe(true);
    setActiveLocale('es');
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

    for (const band of ['band-3-5', 'band-6-8', 'band-9-12'] as const) {
      for (const seed of seeds) {
        for (let d = 1; d <= 8; d += 1) {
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

          if (d <= 4) {
            const cp = generateCopyPasteLevel(seed, d, band);
            for (const win of cp.desktop.windows) {
              if (win.app.kind === 'notepad' && win.app.editor.text.includes('The answer is')) {
                leaked.push(`copy-and-paste ${band} d${d} s${seed}: "${win.app.editor.text}"`);
              }
            }
          }

          const files = generateFilesLevel(seed, d, band);
          checkNames(`files-and-folders ${band} d${d} s${seed}`, files.desktop.fs.nodes);

          if (d <= 6) {
            const findIt = generateFindItLevel(seed, d, band);
            checkNames(`find-it ${band} d${d} s${seed}`, findIt.desktop.fs.nodes);
            const targetNode = getNode(findIt.desktop.fs, findIt.fileId);
            if (!TARGETS_ES.some((item) => item.name === targetNode?.name)) {
              leaked.push(`find-it ${band} d${d} s${seed}: target "${targetNode?.name}"`);
            }
          }

          if (d <= 7) {
            const menus = generateMenusLevel(seed, d, band);
            checkNames(`menus ${band} d${d} s${seed}`, menus.desktop.fs.nodes);
            for (const win of menus.desktop.windows) {
              if (win.app.kind === 'notepad' && win.app.editor.text.includes('Frogs can jump far.')) {
                leaked.push(`menus ${band} d${d} s${seed}: note text`);
              }
            }
          }

          const mr = generateMoveResizeLevel(seed, d, band);
          checkNames(`move-and-resize ${band} d${d} s${seed}`, mr.desktop.fs.nodes);

          if (d <= 4) {
            const oc = generateOneClickLevel(seed, d, band);
            checkNames(`one-click-or-two ${band} d${d} s${seed}`, oc.desktop.fs.nodes);
            const ocSteps = oneClickSteps(oc, false);
            if (ocSteps.length !== 2) {
              leaked.push(`one-click-or-two ${band} d${d} s${seed}: expected 2 steps, got ${ocSteps.length}`);
            }
          }

          const openClose = generateOpenCloseLevel(seed, d, band);
          checkNames(`open-and-close ${band} d${d} s${seed}`, openClose.desktop.fs.nodes);

          const saveOpen = generateSaveOpenLevel(seed, d, band);
          checkNames(`save-and-open ${band} d${d} s${seed}`, saveOpen.desktop.fs.nodes);
          if ((WORK as readonly string[]).includes(saveOpen.text)) {
            leaked.push(`save-and-open ${band} d${d} s${seed}: "${saveOpen.text}"`);
          }

          if (d <= 7) {
            const sw = generateSwitchLevel(seed, d, band);
            checkNames(`switch-windows ${band} d${d} s${seed}`, sw.desktop.fs.nodes);
          }

          if (d <= 6) {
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

          if (band !== 'band-3-5' && d <= 5) {
            const job = generateJobLevel(seed, d, band);
            checkNames(`toy-computer-jobs ${band} d${d} s${seed}`, job.desktop.fs.nodes);
            if (jobSteps(job).length === 0) {
              leaked.push(`toy-computer-jobs ${band} d${d} s${seed}: no steps`);
            }
          }

          const tr = generateTrashLevel(seed, d, band);
          checkNames(`trash ${band} d${d} s${seed}`, tr.desktop.fs.nodes);

          if (d <= 6) {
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
