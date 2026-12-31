import { createRandom } from '../../../../core/activityKit/random.ts';
import type { ContentBand, LookBand } from '../../../../core/bands.ts';
import { PRETEND_EMPLOYERS, PRETEND_PEOPLE, type PretendEmployer, type PretendPerson } from '../../town/cedarCreek.ts';

export type ResumeAddKey =
  | 'add-good-action'
  | 'add-good-tools'
  | 'add-bad-ssn'
  | 'add-bad-exaggerate'
  | 'add-bad-hobby';
export type ResumeRemoveKey =
  | 'rem-keep-email'
  | 'rem-keep-volunteer'
  | 'rem-keep-avail'
  | 'rem-drop-ssn'
  | 'rem-drop-email'
  | 'rem-drop-boss';
export type InterviewScenarioId = 'shift' | 'learn' | 'team';
export type InterviewChoiceKey =
  | 'int-shift-good'
  | 'int-shift-a'
  | 'int-shift-b'
  | 'int-shift-c'
  | 'int-learn-good'
  | 'int-learn-a'
  | 'int-learn-b'
  | 'int-learn-c'
  | 'int-team-good'
  | 'int-team-a'
  | 'int-team-b'
  | 'int-team-c';

export interface FirstJobLevel {
  readonly difficulty: number;
  readonly person: PretendPerson;
  readonly employer: PretendEmployer;
  readonly mode: 'add-resume' | 'remove-resume' | 'interview' | 'two-step';
  readonly resumeStepKind: 'add' | 'remove';
  readonly resumeAnswer: ResumeAddKey | ResumeRemoveKey;
  readonly resumeChoices: readonly (ResumeAddKey | ResumeRemoveKey)[];
  readonly interviewScenario: InterviewScenarioId;
  readonly interviewAnswer: InterviewChoiceKey;
  readonly interviewChoices: readonly InterviewChoiceKey[];
}

const INTERVIEW_MAP: Readonly<
  Record<
    InterviewScenarioId,
    { readonly answer: InterviewChoiceKey; readonly distractors: readonly InterviewChoiceKey[] }
  >
> = {
  shift: { answer: 'int-shift-good', distractors: ['int-shift-a', 'int-shift-b', 'int-shift-c'] },
  learn: { answer: 'int-learn-good', distractors: ['int-learn-a', 'int-learn-b', 'int-learn-c'] },
  team: { answer: 'int-team-good', distractors: ['int-team-a', 'int-team-b', 'int-team-c'] },
};

/**
 * Generates a pure Cedar Creek first-job application level (pretend applicant, structured choices only).
 * - L1: Choose what strengthens a one-page first résumé.
 * - L2: Spot what should be removed from a draft résumé (private SSN, unprofessional email, complaining).
 * - L3: Choose a strong, honest interview answer.
 * - L4 & L5 (past): Two-step round — audit the pretend résumé, then answer the interview question for that job.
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
    level === 1 ? 'add-resume' : level === 2 ? 'remove-resume' : level === 3 ? 'interview' : 'two-step';

  const resumeStepKind: 'add' | 'remove' =
    mode === 'add-resume' ? 'add' : mode === 'remove-resume' ? 'remove' : level === 4 ? 'add' : 'remove';

  let resumeAnswer: ResumeAddKey | ResumeRemoveKey;
  let resumeChoices: (ResumeAddKey | ResumeRemoveKey)[];

  if (resumeStepKind === 'add') {
    const good = rng.pick<ResumeAddKey>(['add-good-action', 'add-good-tools']);
    resumeAnswer = good;
    resumeChoices = rng.shuffle<ResumeAddKey>([good, 'add-bad-ssn', 'add-bad-exaggerate', 'add-bad-hobby']);
  } else {
    const drop = rng.pick<ResumeRemoveKey>(['rem-drop-ssn', 'rem-drop-email', 'rem-drop-boss']);
    resumeAnswer = drop;
    resumeChoices = rng.shuffle<ResumeRemoveKey>([drop, 'rem-keep-email', 'rem-keep-volunteer', 'rem-keep-avail']);
  }

  const interviewScenario = rng.pick<InterviewScenarioId>(['shift', 'learn', 'team']);
  const interviewPack = INTERVIEW_MAP[interviewScenario];
  const interviewChoices = rng.shuffle<InterviewChoiceKey>([interviewPack.answer, ...interviewPack.distractors]);

  return {
    difficulty: level,
    person,
    employer,
    mode,
    resumeStepKind,
    resumeAnswer,
    resumeChoices,
    interviewScenario,
    interviewAnswer: interviewPack.answer,
    interviewChoices,
  };
}
