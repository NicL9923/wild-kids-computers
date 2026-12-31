import { describe, expect, it } from 'vitest';
import { visualBand } from '../bands.ts';
import { modules } from '../curriculum/catalog/index.ts';
import { WORD_BUDGETS } from '../curriculum/wordBudget.ts';

const words = (text: string): number => text.split(/\s+/).filter(Boolean).length;
const sentences = (text: string): string[] => text.split(/(?<=[.?!]"?)\s+/);

// `npm run check:strings` runs this file.
describe('field guide word budgets', () => {
  it('keeps every lesson within the words its age band can follow', () => {
    const over: string[] = [];
    for (const lesson of modules.flatMap((topic) => topic.lessons)) {
      const budget = WORD_BUDGETS[visualBand(lesson.band)];
      const parts = [
        ['demo', lesson.demo],
        ['because', lesson.because],
        ['practice', lesson.practice],
        ...(lesson.doIt !== undefined
          ? [
              ['question', lesson.doIt.prompt] as const,
              ...(lesson.doIt.kind === 'split'
                ? ([
                    ['choice', lesson.doIt.itemLabel] as const,
                    ...lesson.doIt.targets.map((target) => ['choice', target.label] as const),
                  ] as const)
                : lesson.doIt.kind === 'place'
                  ? ([
                      ...lesson.doIt.items.map((item) => ['choice', item.label] as const),
                      ...lesson.doIt.targets.map((target) => ['choice', target.label] as const),
                    ] as const)
                  : lesson.doIt.items.map((item) => ['choice', item.label] as const)),
            ]
          : [
              ['question', lesson.question] as const,
              ...lesson.choices.map((choice) => ['choice', choice.label] as const),
            ]),
      ] as const;
      for (const [part, handle] of parts) {
        const total = words(handle.text);
        if (total > budget[part]) over.push(`${handle.id}: ${total} words, ${part} allows ${budget[part]}`);
        for (const sentence of sentences(handle.text)) {
          if (words(sentence) > budget.sentence) {
            over.push(`${handle.id}: a sentence has ${words(sentence)} words, allows ${budget.sentence}`);
          }
        }
      }
    }
    expect(over).toEqual([]);
  });
});
