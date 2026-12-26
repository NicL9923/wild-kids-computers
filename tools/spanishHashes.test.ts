import { describe, expect, it } from 'vitest';
import { defineStrings } from '../src/core/strings/defineStrings.ts';
import { defineTranslations } from '../src/core/strings/defineTranslations.ts';
import {
  englishSourceHash,
  findSpanishHashProblems,
  formatHashProblems,
  indexEnglishHandles,
  updateSavedHashes,
} from './spanishHashes.ts';

describe('Spanish source hash guard', () => {
  it('flags a stale translation with both English and Spanish text', () => {
    const enOld = defineStrings('demo', {
      hello: { text: 'Hello friend.' },
      bye: { text: 'See you soon.' },
    });
    const es = defineTranslations('es', enOld, {
      hello: { text: 'Hola.' },
      bye: { text: 'Hasta pronto.' },
    });
    const saved = {
      [enOld.hello.id]: englishSourceHash(enOld.hello),
      [enOld.bye.id]: englishSourceHash(enOld.bye),
    };

    const enNew = defineStrings('demo', {
      hello: { text: 'Hello, neighbor.' },
      bye: { text: 'See you later.' },
    });
    const problems = findSpanishHashProblems(saved, [es], indexEnglishHandles([{ handles: Object.values(enNew) }]));
    expect(problems.stale).toHaveLength(2);
    const formatted = formatHashProblems(problems);
    expect(formatted).toContain('EN: Hello, neighbor.');
    expect(formatted).toContain('ES: Hola.');
    expect(formatted).toContain('EN: See you later.');
    expect(formatted).toContain('ES: Hasta pronto.');

    // Updating only one named line leaves the other stale line flagged.
    const partial = updateSavedHashes(saved, indexEnglishHandles([{ handles: Object.values(enNew) }]), ['demo.hello']);
    const after = findSpanishHashProblems(partial, [es], indexEnglishHandles([{ handles: Object.values(enNew) }]));
    expect(after.stale.map((item) => item.id)).toEqual(['demo.bye']);
  });

  it('flags missing and orphaned hashes', () => {
    const en = defineStrings('demo', {
      one: { text: 'One' },
      two: { text: 'Two' },
    });
    const es = defineTranslations('es', en, {
      one: { text: 'Uno' },
      two: { text: 'Dos' },
    });
    const saved = {
      [en.one.id]: englishSourceHash(en.one),
      'demo.removed': '000000000000',
    };
    const problems = findSpanishHashProblems(saved, [es], indexEnglishHandles([{ handles: Object.values(en) }]));
    expect(problems.missing).toEqual(['demo.two']);
    expect(problems.orphaned).toEqual(['demo.removed']);
  });
});
