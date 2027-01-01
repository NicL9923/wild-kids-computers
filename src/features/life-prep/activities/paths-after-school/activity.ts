import { z } from 'zod';
import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { POST_SCHOOL_PATH_IDS, type PostSchoolPathId } from '../../town/cedarCreek.ts';
import { generateLevel, type PathsLevel } from './level.ts';
import { strings } from './strings.ts';

export interface PathsShortlistState {
  readonly shortlist: readonly PostSchoolPathId[];
}

const stateSchema = z.object({
  shortlist: z.array(z.enum(POST_SCHOOL_PATH_IDS)).max(POST_SCHOOL_PATH_IDS.length),
});

export default defineActivity<PathsLevel, PathsShortlistState>({
  id: 'paths-after-school',
  area: 'life-prep',
  order: 1540,
  bands: ['band-13-17'],
  goal: strings.goal,
  title: strings.title,
  finishLine: strings.finishLine,
  togetherLine: strings.togetherLine,
  icon: { emoji: 'map' },
  kind: 'rounds',
  inputs: ['click'],
  difficulty: { 'band-13-17': { min: 1, max: 4, past: 5 } },
  roundsPerSession: 4,
  generateLevel,
  questionKey: (level) => `${String(level.difficulty)}-${level.targetPath}`,
  state: {
    schema: stateSchema,
    defaults: () => ({ shortlist: [] }),
  },
  instruction: strings.instruction,
  load: () => import('./PathsAfterSchoolActivity.tsx'),
});
