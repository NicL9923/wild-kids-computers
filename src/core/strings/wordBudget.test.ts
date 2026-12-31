import { describe, expect, it } from 'vitest';
import { visualBand } from '../bands.ts';
import { modules, type LessonStep } from '../curriculum/catalog/index.ts';
import { WORD_BUDGETS } from '../curriculum/wordBudget.ts';
import type { SpokenHandle } from './defineStrings.ts';

const words = (text: string): number => text.split(/\s+/).filter(Boolean).length;
const sentences = (text: string): string[] => text.split(/(?<=[.?!]"?)\s+/);

type BudgetPart = 'demo' | 'question' | 'choice' | 'because' | 'practice' | 'say' | 'reveal' | 'whyWrong';

function stepParts(step: LessonStep): readonly (readonly [BudgetPart, SpokenHandle])[] {
  switch (step.kind) {
    case 'say':
      return [['say', step.text]];
    case 'show':
      return [['say', step.text], ...step.visuals.map((visual) => ['choice', visual.label] as const)];
    case 'predict':
      return [
        ['question', step.prompt],
        ...step.choices.map((choice) => ['choice', choice.label] as const),
        ['reveal', step.reveal],
      ];
    case 'choose':
      return [
        ['question', step.prompt],
        ...step.choices.flatMap((choice) => [
          ['choice', choice.label] as const,
          ...(choice.whyWrong !== undefined ? ([['whyWrong', choice.whyWrong] as const] as const) : []),
        ]),
        ['because', step.because],
      ];
    case 'sort':
      return [
        ['question', step.prompt],
        ...step.groups.map((group) => ['choice', group.label] as const),
        ...step.items.flatMap((item) => [
          ['choice', item.label] as const,
          ...(item.whyWrong !== undefined ? ([['whyWrong', item.whyWrong] as const] as const) : []),
        ]),
        ['because', step.because],
      ];
    case 'order':
      return [
        ['question', step.prompt],
        ...step.items.map((item) => ['choice', item.label] as const),
        ['because', step.because],
      ];
    case 'place':
      return [
        ['question', step.prompt],
        ...step.items.flatMap((item) => [
          ['choice', item.label] as const,
          ...(item.whyWrong !== undefined ? ([['whyWrong', item.whyWrong] as const] as const) : []),
        ]),
        ...step.targets.map((target) => ['choice', target.label] as const),
        ['because', step.because],
      ];
    case 'match':
      return [
        ['question', step.prompt],
        ...step.pairs.flatMap((pair) => [
          ['choice', pair.leftLabel] as const,
          ['choice', pair.rightLabel] as const,
          ...(pair.whyWrong !== undefined ? ([['whyWrong', pair.whyWrong] as const] as const) : []),
        ]),
        ['because', step.because],
      ];
    case 'try':
      return [
        ['practice', step.text],
        ...(step.because !== undefined ? ([['because', step.because] as const] as const) : []),
      ];
  }
}

// `npm run check:strings` runs this file.
describe('field guide word budgets', () => {
  it('keeps every lesson within the words its age band can follow', () => {
    const over: string[] = [];
    for (const lesson of modules.flatMap((topic) => topic.lessons)) {
      const budget = WORD_BUDGETS[visualBand(lesson.band)];
      const parts: (readonly [BudgetPart, SpokenHandle])[] =
        lesson.steps !== undefined
          ? [['because', lesson.because], ...lesson.steps.flatMap(stepParts)]
          : [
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
                            ...lesson.doIt.items.flatMap((item) => [
                              ['choice', item.label] as const,
                              ...(item.whyWrong !== undefined ? ([['whyWrong', item.whyWrong] as const] as const) : []),
                            ]),
                            ...lesson.doIt.targets.map((target) => ['choice', target.label] as const),
                          ] as const)
                        : lesson.doIt.items.map((item) => ['choice', item.label] as const)),
                  ]
                : [
                    ['question', lesson.question] as const,
                    ...lesson.choices.flatMap((choice) => [
                      ['choice', choice.label] as const,
                      ...(choice.whyWrong !== undefined ? ([['whyWrong', choice.whyWrong] as const] as const) : []),
                    ]),
                  ]),
            ];

      for (const [part, handle] of parts) {
        const total = words(handle.text);
        if (total > budget[part]) over.push(`${handle.id}: ${total} words, ${part} allows ${budget[part]}`);
        for (const sentence of sentences(handle.text)) {
          if (words(sentence) > budget.sentence) {
            over.push(`${handle.id}: a sentence has ${words(sentence)} words, allows ${budget.sentence}`);
          }
        }
      }

      if (lesson.steps !== undefined) {
        const stepWordTotal = lesson.steps
          .flatMap(stepParts)
          .filter(([part]) => part !== 'whyWrong')
          .reduce((sum, [, handle]) => sum + words(handle.text), 0);
        if (stepWordTotal > budget.lessonTotal) {
          over.push(`${lesson.id}: ${stepWordTotal} total words across steps, allows ${budget.lessonTotal}`);
        }
      }
    }
    expect(over).toEqual([]);
  });
});
