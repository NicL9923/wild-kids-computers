import { describe, expect, it } from 'vitest';
import { modules } from '../curriculum/catalog/index.ts';
import { WORD_BUDGETS } from '../curriculum/wordBudget.ts';

const words = (text: string): number => text.split(/\s+/).filter(Boolean).length;
const sentences = (text: string): string[] => text.split(/(?<=[.?!]"?)\s+/);

// `npm run check:strings` runs this file.
describe('field guide word budgets', () => {
  it('keeps every lesson within the words its age band can follow', () => {
    const over: string[] = [];
    for (const lesson of modules.flatMap((topic) => topic.lessons)) {
      const budget = WORD_BUDGETS[lesson.band];
      const parts = [
        ['demo', lesson.demo],
        ['question', lesson.question],
        ['because', lesson.because],
        ['practice', lesson.practice],
        ...lesson.choices.map((choice) => ['choice', choice.label] as const),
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
