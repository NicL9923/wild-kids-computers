import { useEffect, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { pairComma, stepText } from '../../shared/format.ts';
import { LifePrepFooter, LifePrepWorkspace } from '../../shared/LifePrepWorkspace.tsx';
import { strings as shared } from '../../shared/strings.ts';
import { useStepChoice } from '../../shared/useStepChoice.ts';
import type { FirstJobLevel, InterviewChoiceKey, InterviewScenarioId, ResumeAddKey, ResumeRemoveKey } from './level.ts';
import { strings } from './strings.ts';

function interviewQuestion(id: InterviewScenarioId): SpokenHandle {
  switch (id) {
    case 'shift':
      return strings.qInterviewShift;
    case 'learn':
      return strings.qInterviewLearn;
    case 'team':
      return strings.qInterviewTeam;
  }
}

function ResumeStep({
  level,
  kit,
  hasSecondStep,
  onDone,
}: {
  level: FirstJobLevel;
  kit: ActivityProps<FirstJobLevel>['kit'];
  hasSecondStep: boolean;
  onDone: () => void;
}) {
  const question = level.resumeStepKind === 'add' ? strings.qAddResume : strings.qRemoveResume;
  const explanation = level.resumeStepKind === 'add' ? strings.explainAdd : strings.explainRemove;
  const choice = useStepChoice<ResumeAddKey | ResumeRemoveKey>(kit, {
    answer: level.resumeAnswer,
    choiceCount: level.resumeChoices.length,
    onRight: [explanation],
    onHint: [shared.hereItIs, explanation],
  });

  useEffect(() => {
    kit.setInstruction([strings.instruction, question], { shown: [strings.instruction] });
  }, [kit, question]);

  return (
    <div className='lp-task-card'>
      {hasSecondStep && (
        <div className='lp-step-bar'>
          <span>{stepText(1, 2)}</span>
        </div>
      )}
      <p className='lp-question'>{t(question)}</p>
      <fieldset className='lp-choices' aria-label={t(shared.answersLabel)}>
        {level.resumeChoices.map((key) => (
          <button key={key} type='button' className='lp-choice' data-choice={key} {...choice.buttonProps(key)}>
            <span>{t(strings[key])}</span>
          </button>
        ))}
      </fieldset>
      {(choice.answered || choice.hinted) && (
        <LifePrepFooter
          explanation={t(explanation)}
          officialSource={hasSecondStep ? undefined : strings.officialSource}
          ready={choice.answered}
          isLastStep={!hasSecondStep}
          onNext={onDone}
        />
      )}
    </div>
  );
}

function InterviewStep({
  level,
  kit,
  hasFirstStep,
  onDone,
}: {
  level: FirstJobLevel;
  kit: ActivityProps<FirstJobLevel>['kit'];
  hasFirstStep: boolean;
  onDone: () => void;
}) {
  const question = interviewQuestion(level.interviewScenario);
  const choice = useStepChoice<InterviewChoiceKey>(kit, {
    answer: level.interviewAnswer,
    choiceCount: level.interviewChoices.length,
    onRight: [strings.explainInterview],
    onHint: [shared.hereItIs, strings.explainInterview],
  });

  useEffect(() => {
    kit.setInstruction([question], { shown: [strings.instruction] });
  }, [kit, question]);

  return (
    <div className='lp-task-card'>
      {hasFirstStep && (
        <div className='lp-step-bar'>
          <span>{stepText(2, 2)}</span>
        </div>
      )}
      <p className='lp-question'>{t(question)}</p>
      <fieldset className='lp-choices' aria-label={t(shared.answersLabel)}>
        {level.interviewChoices.map((key) => (
          <button key={key} type='button' className='lp-choice' data-choice={key} {...choice.buttonProps(key)}>
            <span>{t(strings[key])}</span>
          </button>
        ))}
      </fieldset>
      {(choice.answered || choice.hinted) && (
        <LifePrepFooter
          explanation={t(strings.explainInterview)}
          officialSource={strings.officialSource}
          ready={choice.answered}
          isLastStep
          onNext={onDone}
        />
      )}
    </div>
  );
}

export default function ApplyForAFirstJobActivity({ level, kit }: ActivityProps<FirstJobLevel>) {
  const startsWithInterview = level.mode === 'interview';
  const hasBothSteps = level.mode === 'two-step';
  const [phase, setPhase] = useState<'resume' | 'interview'>(startsWithInterview ? 'interview' : 'resume');

  const docPane = (
    <div className='lp-doc'>
      <div className='lp-doc-head'>
        <h2 className='lp-doc-title'>{t(strings.docTitle)}</h2>
        <p className='lp-doc-sub'>{level.person.name}</p>
      </div>
      <div className='lp-meta-grid'>
        <div className='lp-meta-item'>
          <span className='lp-meta-label'>{t(strings.applyingForLabel)}</span>
          <span className='lp-meta-value'>{pairComma(level.employer.role, level.employer.name)}</span>
        </div>
        <div className='lp-meta-item'>
          <span className='lp-meta-label'>{t(strings.contactLabel)}</span>
          <span className='lp-meta-value'>{level.person.email}</span>
        </div>
      </div>
      <div className='lp-card'>
        <h3 className='lp-card-title'>{t(strings.skillsLabel)}</h3>
        <p className='lp-note'>{t(strings.draftBullet1)}</p>
        <p className='lp-note'>{t(strings.draftBullet2)}</p>
        <p className='lp-note'>{t(strings.draftBullet3)}</p>
      </div>
      <p className='lp-note'>{t(strings.privacyNote)}</p>
    </div>
  );

  const taskPane =
    phase === 'resume' ? (
      <ResumeStep
        level={level}
        kit={kit}
        hasSecondStep={hasBothSteps}
        onDone={() => {
          if (hasBothSteps) setPhase('interview');
          else kit.roundComplete({ choices: level.resumeChoices.length });
        }}
      />
    ) : (
      <InterviewStep
        level={level}
        kit={kit}
        hasFirstStep={hasBothSteps}
        onDone={() => kit.roundComplete({ choices: level.interviewChoices.length })}
      />
    );

  return <LifePrepWorkspace document={docPane} task={taskPane} />;
}
