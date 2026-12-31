import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { BACKSPACE, ENTER, LESSONS, SHIFT, type Lesson } from './lessons.ts';
import { generateLevel, type TypingLevel } from './level.ts';
import { typingDefaults, typingStateSchema, type TypingState } from './state.ts';
import { strings } from './strings.ts';

function keyLabel(key: string): string {
  if (key === SHIFT) return 'Shift';
  if (key === ENTER) return 'Enter';
  if (key === BACKSPACE) return 'Backspace';
  return key.toUpperCase();
}

/** Short label for each lesson tile: its new keys, writing prompt, or the first word of its line. */
export function lessonLabel(lesson: Lesson): string {
  if (lesson.id === 'digits') return '0-9';
  if (lesson.id === 'write-pond') return 'Write 1';
  if (lesson.id === 'write-picnic') return 'Write 2';
  if (lesson.newKeys.length > 0) return lesson.newKeys.map(keyLabel).join(' ');
  const firstWord = (lesson.lines[0] ?? '').split(/\s+/)[0] ?? '';
  return firstWord.replaceAll(/[^A-Za-z0-9]/g, '');
}

export default defineActivity<TypingLevel, TypingState, Lesson>({
  id: 'typing-course',
  area: 'computer-skills',
  order: 190,
  bands: ['band-9-12'],
  follows: ['home-row-bridge'],
  goal: strings.goal,
  title: strings.title,
  icon: { emoji: 'keyboard' },
  kind: 'sequence',
  inputs: ['keyboard'],
  steps: LESSONS,
  stepsDirectory: null,
  stepLabel: (step) => lessonLabel(step),
  generateLevel,
  // The keys missed lately, so a lesson can end by practicing them.
  state: { schema: typingStateSchema, defaults: typingDefaults },
  instruction: strings.instruction,
  load: () => import('./TypingCourseActivity.tsx'),
});
