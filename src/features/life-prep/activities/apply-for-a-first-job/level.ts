import { createRandom } from '../../../../core/activityKit/random.ts';
import type { ContentBand, LookBand } from '../../../../core/bands.ts';
import { PRETEND_EMPLOYERS, PRETEND_PEOPLE, type PretendEmployer, type PretendPerson } from '../../town/cedarCreek.ts';

type ResumeBuildGoodKey =
  | 'build-good-library'
  | 'build-good-cashbox'
  | 'build-good-tutor'
  | 'build-good-shop'
  | 'build-good-avail';
export type ResumeBuildBadKey = 'build-bad-vague' | 'build-bad-privacy' | 'build-bad-old-award' | 'build-bad-overstate';
export type ResumeBuildKey = ResumeBuildGoodKey | ResumeBuildBadKey;

type ResumeRemoveKeepKey = 'rem-keep-email' | 'rem-keep-volunteer' | 'rem-keep-avail';
type ResumeRemoveDropKey = 'rem-drop-privacy' | 'rem-drop-email' | 'rem-drop-vague';
export type ResumeRemoveKey = ResumeRemoveKeepKey | ResumeRemoveDropKey;

export type InterviewScenarioId = 'shift' | 'learn' | 'team';
export type InterviewChoiceKey =
  | 'int-shift-best'
  | 'int-shift-ok'
  | 'int-shift-trap'
  | 'int-learn-best'
  | 'int-learn-ok'
  | 'int-learn-trap'
  | 'int-team-best'
  | 'int-team-ok'
  | 'int-team-trap';

export interface FirstJobLevel {
  readonly difficulty: number;
  readonly person: PretendPerson;
  readonly employer: PretendEmployer;
  readonly mode: 'build-resume' | 'remove-resume' | 'interview' | 'two-step';
  readonly resumeStepKind: 'build' | 'remove';
  /** For build mode: 3 strong lines + 2 believable weak lines, shuffled. */
  readonly buildGood: readonly ResumeBuildGoodKey[];
  readonly buildBad: readonly ResumeBuildBadKey[];
  readonly buildCandidates: readonly ResumeBuildKey[];
  /** For remove mode: 4 lines printed on the draft résumé; tap the 1 weak line to remove it. */
  readonly removeLines: readonly ResumeRemoveKey[];
  readonly removeAnswer: ResumeRemoveDropKey;
  /** For interview mode: 3 options (1 best, 1 reasonable-but-weaker, 1 believable trap). */
  readonly interviewScenario: InterviewScenarioId;
  readonly interviewAnswer: InterviewChoiceKey;
  readonly interviewChoices: readonly InterviewChoiceKey[];
}

const ALL_BUILD_GOOD: readonly ResumeBuildGoodKey[] = [
  'build-good-library',
  'build-good-cashbox',
  'build-good-tutor',
  'build-good-shop',
  'build-good-avail',
];

const ALL_BUILD_BAD: readonly ResumeBuildBadKey[] = [
  'build-bad-vague',
  'build-bad-privacy',
  'build-bad-old-award',
  'build-bad-overstate',
];

const INTERVIEW_MAP: Readonly<
  Record<
    InterviewScenarioId,
    { readonly answer: InterviewChoiceKey; readonly distractors: readonly InterviewChoiceKey[] }
  >
> = {
  shift: { answer: 'int-shift-best', distractors: ['int-shift-ok', 'int-shift-trap'] },
  learn: { answer: 'int-learn-best', distractors: ['int-learn-ok', 'int-learn-trap'] },
  team: { answer: 'int-team-best', distractors: ['int-team-ok', 'int-team-trap'] },
};

export function isBuildBadKey(key: ResumeBuildKey): key is ResumeBuildBadKey {
  return key.startsWith('build-bad-');
}

/**
 * Generates a pure first-job application level (sample applicant, structured choices only).
 * - L1: Build a one-page résumé from 3 strong lines and 2 believable mistakes, seeing the finished page live.
 * - L2: Tap the 1 believable weak line directly on a draft résumé to take it off.
 * - L3: Compare two reasonable interview answers plus one realistic trap, learning why the best answer is stronger.
 * - L4: Two-step round — build the one-page résumé, then answer an interview question.
 * - L5 (past): Two-step round — edit a draft résumé on the page, then answer an interview question.
 */
export function generateLevel(
  seed: number,
  difficulty: number,
  _contentBand?: ContentBand,
  _lookBand?: LookBand,
): FirstJobLevel {
  const rng = createRandom(seed);
  const level = Math.max(1, Math.min(5, Math.round(difficulty)));
  const person = rng.pick(PRETEND_PEOPLE);
  const employer = rng.pick(PRETEND_EMPLOYERS);

  const mode: FirstJobLevel['mode'] =
    level === 1 ? 'build-resume' : level === 2 ? 'remove-resume' : level === 3 ? 'interview' : 'two-step';

  const resumeStepKind: 'build' | 'remove' =
    mode === 'build-resume' ? 'build' : mode === 'remove-resume' ? 'remove' : level === 4 ? 'build' : 'remove';

  const buildGood = rng.sample(ALL_BUILD_GOOD, 3);
  const buildBad = rng.sample(ALL_BUILD_BAD, 2);
  const buildCandidates = rng.shuffle<ResumeBuildKey>([...buildGood, ...buildBad]);

  const removeAnswer = rng.pick<ResumeRemoveDropKey>(['rem-drop-privacy', 'rem-drop-email', 'rem-drop-vague']);
  const removeLines = rng.shuffle<ResumeRemoveKey>([
    removeAnswer,
    'rem-keep-email',
    'rem-keep-volunteer',
    'rem-keep-avail',
  ]);

  const interviewScenario = rng.pick<InterviewScenarioId>(['shift', 'learn', 'team']);
  const interviewPack = INTERVIEW_MAP[interviewScenario];
  const interviewChoices = rng.shuffle<InterviewChoiceKey>([interviewPack.answer, ...interviewPack.distractors]);

  return {
    difficulty: level,
    person,
    employer,
    mode,
    resumeStepKind,
    buildGood,
    buildBad,
    buildCandidates,
    removeLines,
    removeAnswer,
    interviewScenario,
    interviewAnswer: interviewPack.answer,
    interviewChoices,
  };
}
