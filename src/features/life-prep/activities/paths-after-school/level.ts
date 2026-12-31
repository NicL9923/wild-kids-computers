import { createRandom } from '../../../../core/activityKit/random.ts';
import type { ContentBand, LookBand } from '../../../../core/bands.ts';
import { POST_SCHOOL_PATH_IDS, type PostSchoolPathId } from '../../town/cedarCreek.ts';

export interface PathsLevel {
  readonly difficulty: number;
  readonly targetPath: PostSchoolPathId;
  readonly choices: readonly PostSchoolPathId[];
  readonly initialSelectedPath: PostSchoolPathId;
}

const EASY_TARGETS: readonly PostSchoolPathId[] = ['apprenticeship', 'college', 'work', 'trade-school'];
const ALL_TARGETS: readonly PostSchoolPathId[] = POST_SCHOOL_PATH_IDS;

/**
 * Generates a pure post-school paths comparison level.
 * All seven paths are always shown with equal space in the explorer; the scenario prompt asks the
 * teen to match one stated goal to its path using the comparison cards.
 * - L1: 3 answer options from core contrasts.
 * - L2-L3: 4 answer options across all 7 paths (including community college, military, time to decide).
 * - L4-L5: 4 closely related distractors (e.g. trade school vs apprenticeship vs community college).
 */
export function generateLevel(
  seed: number,
  difficulty: number,
  _contentBand?: ContentBand,
  _lookBand?: LookBand,
): PathsLevel {
  const rng = createRandom(seed);
  const level = Math.max(1, Math.min(5, Math.round(difficulty)));
  const pool = level === 1 ? EASY_TARGETS : ALL_TARGETS;
  const targetPath = rng.pick(pool);

  const count = level === 1 ? 3 : 4;
  const closePeers: Readonly<Record<PostSchoolPathId, readonly PostSchoolPathId[]>> = {
    college: ['community-college', 'trade-school', 'apprenticeship'],
    'community-college': ['college', 'trade-school', 'time-to-decide'],
    'trade-school': ['apprenticeship', 'community-college', 'work'],
    apprenticeship: ['trade-school', 'work', 'military'],
    military: ['apprenticeship', 'work', 'college'],
    work: ['apprenticeship', 'time-to-decide', 'military'],
    'time-to-decide': ['work', 'community-college', 'college'],
  };

  const distractorPool = level >= 4 ? closePeers[targetPath] : POST_SCHOOL_PATH_IDS.filter((id) => id !== targetPath);
  const distractors = rng.sample(distractorPool, count - 1);
  const choices = rng.shuffle<PostSchoolPathId>([targetPath, ...distractors]);
  const initialSelectedPath = POST_SCHOOL_PATH_IDS[0];

  return {
    difficulty: level,
    targetPath,
    choices,
    initialSelectedPath,
  };
}
