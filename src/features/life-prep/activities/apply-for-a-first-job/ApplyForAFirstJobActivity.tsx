import { useEffect, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { pairComma, stepText } from '../../shared/format.ts';
import { LifePrepFooter, LifePrepWhy, LifePrepWorkspace } from '../../shared/LifePrepWorkspace.tsx';
import { strings as shared } from '../../shared/strings.ts';
import { useStepChoice } from '../../shared/useStepChoice.ts';
import {
  isBuildBadKey,
  type FirstJobLevel,
  type InterviewChoiceKey,
  type InterviewScenarioId,
  type ResumeBuildBadKey,
  type ResumeBuildKey,
  type ResumeRemoveKey,
} from './level.ts';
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

function whyInterviewWrong(key: InterviewChoiceKey): SpokenHandle {
  switch (key) {
    case 'int-shift-ok':
      return strings['why-int-shift-ok'];
    case 'int-shift-trap':
      return strings['why-int-shift-trap'];
    case 'int-learn-ok':
      return strings['why-int-learn-ok'];
    case 'int-learn-trap':
      return strings['why-int-learn-trap'];
    case 'int-team-ok':
      return strings['why-int-team-ok'];
    case 'int-team-trap':
      return strings['why-int-team-trap'];
    case 'int-shift-best':
    case 'int-learn-best':
    case 'int-team-best':
      return shared.tryAnother;
  }
}

function whyRemoveKeep(key: ResumeRemoveKey): SpokenHandle {
  switch (key) {
    case 'rem-keep-email':
      return strings['why-rem-keep-email'];
    case 'rem-keep-volunteer':
      return strings['why-rem-keep-volunteer'];
    case 'rem-keep-avail':
      return strings['why-rem-keep-avail'];
    case 'rem-drop-privacy':
    case 'rem-drop-email':
    case 'rem-drop-vague':
      return shared.tryAnother;
  }
}

function whyBuildBad(key: ResumeBuildBadKey): SpokenHandle {
  return strings[`why-${key}`];
}

export default function ApplyForAFirstJobActivity({ level, kit }: ActivityProps<FirstJobLevel>) {
  const startsWithInterview = level.mode === 'interview';
  const hasBothSteps = level.mode === 'two-step';
  const [phase, setPhase] = useState<'resume' | 'interview'>(startsWithInterview ? 'interview' : 'resume');

  // Build-resume state: live bullets assembled on the résumé page.
  const [pickedLines, setPickedLines] = useState<readonly ResumeBuildKey[]>([]);
  const [buildMisses, setBuildMisses] = useState(0);
  const [buildWhy, setBuildWhy] = useState<SpokenHandle | null>(null);
  const [buildSolved, setBuildSolved] = useState(false);

  const removeChoice = useStepChoice<ResumeRemoveKey>(kit, {
    answer: level.removeAnswer,
    choiceCount: level.removeLines.length,
    onRight: [strings.explainRemove],
    onHint: [shared.hereItIs, strings.explainRemove],
    whyWrong: (picked) => whyRemoveKeep(picked),
  });

  const interviewChoice = useStepChoice<InterviewChoiceKey>(kit, {
    answer: level.interviewAnswer,
    choiceCount: level.interviewChoices.length,
    onRight: [strings.explainInterview],
    onHint: [shared.hereItIs, strings.explainInterview],
    whyWrong: (picked) => whyInterviewWrong(picked),
  });

  const activeQuestion =
    phase === 'interview'
      ? interviewQuestion(level.interviewScenario)
      : level.resumeStepKind === 'build'
        ? strings.qBuildResume
        : strings.qRemoveResume;

  useEffect(() => {
    kit.setInstruction([strings.instruction, activeQuestion], { shown: [strings.instruction] });
  }, [kit, activeQuestion]);

  const buildHinted = !buildSolved && buildMisses >= 2;

  function toggleBuildLine(key: ResumeBuildKey): void {
    if (buildSolved) return;
    kit.play('pop');
    setPickedLines((prev) => (prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]));
  }

  function checkBuild(button: HTMLElement): void {
    if (buildSolved) return;
    const badSelected = pickedLines.find(isBuildBadKey);
    if (badSelected !== undefined) {
      const next = buildMisses + 1;
      setBuildMisses(next);
      const why = whyBuildBad(badSelected);
      setBuildWhy(why);
      kit.feedback.wrong({ at: button });
      if (next >= 2) {
        kit.hint();
        void kit.speakSequence([why, strings.nudgeBuildHint]);
      } else {
        void kit.speak(why);
      }
      return;
    }
    if (pickedLines.length !== level.buildGood.length) {
      const next = buildMisses + 1;
      setBuildMisses(next);
      setBuildWhy(strings.whyBuildCount);
      kit.feedback.wrong({ at: button });
      if (next >= 2) {
        kit.hint();
        void kit.speakSequence([strings.whyBuildCount, strings.nudgeBuildHint]);
      } else {
        void kit.speak(strings.whyBuildCount);
      }
      return;
    }
    setBuildSolved(true);
    setBuildWhy(null);
    kit.feedback.correct({ at: button });
    void kit.speak(strings.explainBuild);
  }

  const isBuildMode = phase === 'resume' && level.resumeStepKind === 'build';
  const isRemoveMode = phase === 'resume' && level.resumeStepKind === 'remove';
  const showFinishedBadge =
    (isBuildMode && buildSolved) || (isRemoveMode && removeChoice.answered) || phase === 'interview';

  const finishedLines =
    level.resumeStepKind === 'build'
      ? buildSolved
        ? level.buildGood
        : pickedLines
      : level.removeLines.filter((line) => line !== level.removeAnswer);

  const docPane = (
    <div className='lp-doc' data-paper='resume'>
      <div className='lp-doc-head'>
        <div className='lp-doc-title-row'>
          <h2 className='lp-doc-title'>{level.person.name}</h2>
          {showFinishedBadge && (
            <span className='lp-pill' data-tone='ok' data-resume-ready='true'>
              {t(strings.finishedTag)}
            </span>
          )}
        </div>
        <p className='lp-doc-sub'>{t(strings.docTitle)}</p>
      </div>
      <div className='lp-resume-meta'>
        <span>
          <strong>{t(strings.applyingForLabel)}</strong> {pairComma(level.employer.role, level.employer.name)}
        </span>
        <span>{level.person.email}</span>
      </div>

      <div className='lp-clause-list'>
        <h3 className='lp-card-title'>{t(strings.skillsLabel)}</h3>
        {isRemoveMode ? (
          <fieldset className='lp-clause-list' aria-label={t(strings.skillsLabel)}>
            {level.removeLines.map((key) => (
              <button
                key={key}
                type='button'
                className='lp-clause'
                data-choice={key}
                {...removeChoice.buttonProps(key)}
              >
                <span>{t(strings[key])}</span>
              </button>
            ))}
          </fieldset>
        ) : isBuildMode ? (
          pickedLines.length === 0 ? (
            <p className='lp-note'>{t(strings.emptyResumeHint)}</p>
          ) : (
            <ul className='lp-resume-list' data-live-resume='true'>
              {pickedLines.map((key) => (
                <li key={key} data-resume-line={key}>
                  {t(strings[key])}
                </li>
              ))}
            </ul>
          )
        ) : (
          <ul className='lp-resume-list' data-live-resume='true'>
            {(finishedLines.length > 0 ? finishedLines : level.buildGood).map((key) => (
              <li key={key}>{t(strings[key])}</li>
            ))}
          </ul>
        )}
      </div>
      <p className='lp-note'>{t(strings.privacyNote)}</p>
    </div>
  );

  const taskPane =
    phase === 'interview' ? (
      <div className='lp-task-card'>
        {hasBothSteps && (
          <div className='lp-step-bar'>
            <span>{stepText(2, 2)}</span>
          </div>
        )}
        <p className='lp-question'>{t(interviewQuestion(level.interviewScenario))}</p>
        <fieldset className='lp-choices' aria-label={t(shared.answersLabel)}>
          {level.interviewChoices.map((key) => (
            <button
              key={key}
              type='button'
              className='lp-choice'
              data-choice={key}
              {...interviewChoice.buttonProps(key)}
            >
              <span>{t(strings[key])}</span>
            </button>
          ))}
        </fieldset>
        {!interviewChoice.answered && <LifePrepWhy handle={interviewChoice.lastWhy} />}
        {(interviewChoice.answered || interviewChoice.hinted) && (
          <LifePrepFooter
            explanation={t(strings.explainInterview)}
            officialSource={strings.officialSource}
            ready={interviewChoice.answered}
            isLastStep
            onNext={() => kit.roundComplete({ choices: level.interviewChoices.length })}
          />
        )}
      </div>
    ) : isBuildMode ? (
      <div className='lp-task-card'>
        {hasBothSteps && (
          <div className='lp-step-bar'>
            <span>{stepText(1, 2)}</span>
          </div>
        )}
        <p className='lp-question'>{t(strings.qBuildResume)}</p>
        <fieldset className='lp-choices' aria-label={t(shared.answersLabel)}>
          {level.buildCandidates.map((key) => {
            const selected = pickedLines.includes(key);
            const isGood = !isBuildBadKey(key);
            return (
              <button
                key={key}
                type='button'
                className='lp-choice'
                data-build-line={key}
                aria-pressed={selected}
                data-hint={buildHinted && isGood && !selected}
                data-answer={buildSolved && isGood}
                disabled={buildSolved}
                onClick={() => toggleBuildLine(key)}
              >
                <span>{t(strings[key])}</span>
              </button>
            );
          })}
        </fieldset>
        {!buildSolved && <LifePrepWhy handle={buildWhy} />}
        {!buildSolved ? (
          <div className='lp-footer'>
            <div className='lp-callout'>{buildHinted && <p className='lp-explain'>{t(strings.nudgeBuildHint)}</p>}</div>
            <button
              type='button'
              className='lp-primary-btn'
              data-action='check-resume'
              onClick={(event) => checkBuild(event.currentTarget)}
            >
              {t(strings.checkResume)}
            </button>
          </div>
        ) : (
          <LifePrepFooter
            explanation={t(strings.explainBuild)}
            officialSource={hasBothSteps ? undefined : strings.officialSource}
            ready={buildSolved}
            isLastStep={!hasBothSteps}
            onNext={() => {
              if (hasBothSteps) setPhase('interview');
              else kit.roundComplete();
            }}
          />
        )}
      </div>
    ) : (
      <div className='lp-task-card'>
        {hasBothSteps && (
          <div className='lp-step-bar'>
            <span>{stepText(1, 2)}</span>
          </div>
        )}
        <p className='lp-question'>{t(strings.qRemoveResume)}</p>
        {!removeChoice.answered && removeChoice.lastWhy === null && (
          <p className='lp-note'>{t(strings.tapWeakLineHint)}</p>
        )}
        {!removeChoice.answered && <LifePrepWhy handle={removeChoice.lastWhy} />}
        {(removeChoice.answered || removeChoice.hinted) && (
          <LifePrepFooter
            explanation={t(strings.explainRemove)}
            officialSource={hasBothSteps ? undefined : strings.officialSource}
            ready={removeChoice.answered}
            isLastStep={!hasBothSteps}
            onNext={() => {
              if (hasBothSteps) setPhase('interview');
              else kit.roundComplete({ choices: level.removeLines.length });
            }}
          />
        )}
      </div>
    );

  return <LifePrepWorkspace document={docPane} task={taskPane} />;
}
