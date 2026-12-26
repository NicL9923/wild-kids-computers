import { afterEach, describe, expect, it } from 'vitest';
import { clearLocaleOverlay, setActiveLocale, setLocaleOverlay, tIn } from '../../core/strings/defineStrings.ts';
import { resolveActivityLocale } from '../../core/strings/localeSupport.ts';
import { namespacesForActivity } from '../../app/i18n/LocaleProvider.tsx';
import { allActivityModules } from '../../registry/activities.ts';
import { spanishNamespaces, spanishOverlay } from '../../registry/spanishBundle.ts';
import { resolveToyAddress, searchPageId } from '../../features/toy-desktop/model/apps/toyWebPages.ts';
import { buildDesktop, note } from '../../features/toy-desktop/model/build.ts';
import { searchByName } from '../../features/toy-desktop/model/fileSystem.ts';
import { generateLevel as generateFindItLevel } from '../../features/toy-desktop/lessons/find-it/level.ts';
import { TARGETS_ES } from '../../features/toy-desktop/lessons/find-it/targets.ts';
import { generateLevel as generateJobLevel } from '../../features/toy-desktop/lessons/toy-computer-jobs/level.ts';
import { jobSteps } from '../../features/toy-desktop/lessons/toy-computer-jobs/steps.ts';
import { generateLevel as generateNameLevel } from '../../features/computer-skills/activities/type-your-name/level.ts';
import { generateLevel as generateShortcutLevel } from '../../features/computer-skills/activities/shortcut-workshop/level.ts';
import { getNode } from '../../features/toy-desktop/model/fileSystem.ts';

afterEach(() => {
  setActiveLocale('en');
  clearLocaleOverlay('es');
});

describe('Spanish end-to-end flows and accent folding', () => {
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
  });

  it('matches Spanish file names in search without accents', () => {
    const desktop = buildDesktop({
      size: { width: 1000, height: 600 },
      files: {
        Notas: {
          'Datos de búho': note('vuelan de noche'),
          'Canción de rana': note('croac'),
        },
      },
    });
    expect(searchByName(desktop.fs, 'buho').map((n) => n.name)).toEqual(['Datos de búho']);
    expect(searchByName(desktop.fs, 'cancion').map((n) => n.name)).toEqual(['Canción de rana']);
  });

  it('generates Spanish data for find-it, type-your-name, shortcut-workshop, and toy-computer-jobs', () => {
    setActiveLocale('es');
    const findIt = generateFindItLevel(1, 3, 'band-6-8');
    const targetNode = getNode(findIt.desktop.fs, findIt.fileId);
    expect(TARGETS_ES.some((t) => t.name === targetNode?.name)).toBe(true);

    const nameLevel = generateNameLevel(1, 1, 'band-3-5');
    expect(['Zorro', 'Oso', 'Venado', 'Nutria', 'Pato', 'Rana', 'Panda', 'Lobo']).toContain(nameLevel.sampleName);

    const shortcut = generateShortcutLevel(1, 1, 'band-6-8');
    expect(shortcut.text).toContain('Lista del jardín');

    const job = generateJobLevel(1, 5, 'band-9-12');
    const steps = jobSteps(job);
    expect(steps.length).toBeGreaterThan(0);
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
        // Every translated activity handle must exist in the Spanish overlay (never silently falling back).
        expect(spanishOverlay.has(handle.id), `${definition.id}: missing overlay entry for ${handle.id}`).toBe(true);
      }
    }
    expect(spanishCount.value).toBeGreaterThanOrEqual(45);
  });
});
