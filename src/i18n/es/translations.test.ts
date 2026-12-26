import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { checkTranslationCatalogs, formatProblems } from '../../core/strings/checkCatalogs.ts';
import { clearLocaleOverlay, setLocaleOverlay, tIn } from '../../core/strings/defineStrings.ts';
import { resolveActivityLocale } from '../../core/strings/localeSupport.ts';
import { allActivityModules } from '../../registry/activities.ts';
import { spanishCatalogs, spanishNamespaces, spanishOverlay } from '../../registry/spanishBundle.ts';
import { catalogs as englishCatalogs } from '../../registry/strings.ts';
import { findSpanishHashProblems, formatHashProblems, indexEnglishHandles } from '../../../tools/spanishHashes.ts';
import { namespacesForActivity, resolvePlaceLocale } from '../../app/i18n/LocaleProvider.tsx';
import { strings as controls } from '../../core/strings/shared/controls.ts';
import { strings as seedPods } from '../../features/computer-skills/activities/pop-the-seed-pods/strings.ts';

const PHASE_1_NAMESPACES = [
  'screen-controls',
  'feedback',
  'colors',
  'i18n',
  'shell',
  'start',
  'first-launch',
  'profile-choice',
  'profiles',
  'home',
  'closing',
  'captions',
  'parent-gate',
  'parent-corner',
  'platform',
  'activity-shell',
  'pop-the-seed-pods',
  'finish-computer-skills',
  'together-computer-skills',
] as const;

describe('Spanish translations', () => {
  it('passes duplicate, key-parity, silent-kind, and Spanish content rules', () => {
    const problems = checkTranslationCatalogs(spanishCatalogs, englishCatalogs);
    expect(formatProblems(problems)).toBe('');
  });

  it('has an up-to-date English source hash for every Spanish line', () => {
    const saved = JSON.parse(readFileSync('src/i18n/es/englishHashes.json', 'utf8')) as Record<string, string>;
    const problems = findSpanishHashProblems(
      saved,
      spanishCatalogs.map((s) => s.catalog),
      indexEnglishHandles(englishCatalogs),
    );
    expect(formatHashProblems(problems)).toBe('');
  });

  it('covers every Phase 1 namespace', () => {
    for (const namespace of PHASE_1_NAMESPACES) {
      expect(spanishNamespaces.has(namespace), `missing Spanish namespace: ${namespace}`).toBe(true);
    }
  });

  it('returns Spanish when the overlay is active and keeps English unchanged', () => {
    setLocaleOverlay('es', spanishOverlay);
    try {
      expect(tIn(controls.replay, 'en')).toBe('Hear it again');
      expect(tIn(controls.replay, 'es')).toBe('Escuchar otra vez');
      expect(tIn(seedPods.title, 'en')).toBe('Pop the seed pods');
      expect(tIn(seedPods.title, 'es')).toBe('Revienta las cápsulas de semillas');
    } finally {
      clearLocaleOverlay('es');
    }
  });

  it('derives Spanish place and activity support from existing translations', () => {
    const defs = allActivityModules.map((m) => m.definition);
    expect(resolvePlaceLocale('computer-skills', 'band-3-5', 'es', spanishNamespaces, defs)).toBe('es');
    expect(resolvePlaceLocale('computer-skills', 'band-6-8', 'es', spanishNamespaces, defs)).toBe('es');
    expect(resolvePlaceLocale('computer-skills', 'band-9-12', 'es', spanishNamespaces, defs)).toBe('es');
    expect(resolvePlaceLocale('toy-desktop', 'band-3-5', 'es', spanishNamespaces, defs)).toBe('es');
    expect(resolvePlaceLocale('toy-desktop', 'band-6-8', 'es', spanishNamespaces, defs)).toBe('es');
    expect(resolvePlaceLocale('toy-desktop', 'band-9-12', 'es', spanishNamespaces, defs)).toBe('es');
    expect(resolvePlaceLocale('early-learning', 'band-3-5', 'es', spanishNamespaces, defs)).toBe('en');
    expect(resolvePlaceLocale('robot-painter', 'band-3-5', 'es', spanishNamespaces, defs)).toBe('en');
    expect(resolvePlaceLocale('paint-studio', 'band-3-5', 'es', spanishNamespaces, defs)).toBe('en');
    expect(resolvePlaceLocale('field-guide', 'band-3-5', 'es', spanishNamespaces, defs)).toBe('en');

    const pods = allActivityModules.find((m) => m.definition.id === 'pop-the-seed-pods')?.definition;
    const typing = allActivityModules.find((m) => m.definition.id === 'typing-course')?.definition;
    if (pods === undefined || typing === undefined) throw new Error('Expected pop-the-seed-pods and typing-course.');
    expect(resolveActivityLocale('es', namespacesForActivity(pods), spanishNamespaces)).toBe('es');
    expect(resolveActivityLocale('es', namespacesForActivity(typing), spanishNamespaces)).toBe('en');
  });
});
