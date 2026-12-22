import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { LESSONS, type Lesson } from './lessons.ts';
import { generateLevel, type TypingLevel } from './level.ts';
import { typingDefaults, typingStateSchema, type TypingState } from './state.ts';
import { strings } from './strings.ts';

export default defineActivity<TypingLevel, TypingState, Lesson>({
  id: 'typing-course',
  area: 'computer-skills',
  order: 190,
  bands: ['band-9-12'],
  goal: strings.goal,
  title: strings.title,
  icon: { emoji: 'keyboard' },
  kind: 'sequence',
  inputs: ['keyboard'],
  steps: LESSONS,
  stepsDirectory: null,
  generateLevel,
  // The keys missed lately, so a lesson can end by practicing them.
  state: { schema: typingStateSchema, defaults: typingDefaults },
  instruction: strings.instruction,
  load: () => import('./TypingCourseActivity.tsx'),
});
