import { useEffect, useState } from 'react';
import type { ActivityProps, KitState } from '../../../../activityShell/kit.ts';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { LifePrepFooter, LifePrepWhy, LifePrepWorkspace } from '../../shared/LifePrepWorkspace.tsx';
import { strings as shared } from '../../shared/strings.ts';
import { useStepChoice } from '../../shared/useStepChoice.ts';
import { POST_SCHOOL_PATHS, type PostSchoolPathId } from '../../town/cedarCreek.ts';
import { formatDollars } from '../../town/money.ts';
import type { PathsShortlistState } from './activity.ts';
import type { PathsLevel } from './level.ts';
import { PathIllustration } from './PathIllustration.tsx';
import './pathsAfterSchool.css';
import { strings } from './strings.ts';

function pathQuestion(id: PostSchoolPathId): SpokenHandle {
  switch (id) {
    case 'college':
      return strings.qCollege;
    case 'community-college':
      return strings.qCommunityCollege;
    case 'trade-school':
      return strings.qTradeSchool;
    case 'apprenticeship':
      return strings.qApprenticeship;
    case 'military':
      return strings.qMilitary;
    case 'work':
      return strings.qWork;
    case 'time-to-decide':
      return strings.qTimeToDecide;
  }
}

function tryKitState(kit: ActivityProps<PathsLevel, PathsShortlistState>['kit']): KitState<PathsShortlistState> | null {
  try {
    return kit.state;
  } catch {
    return null;
  }
}

export default function PathsAfterSchoolActivity({ level, kit }: ActivityProps<PathsLevel, PathsShortlistState>) {
  const [selectedId, setSelectedId] = useState<PostSchoolPathId>(level.initialSelectedPath);
  const [fallbackList, setFallbackList] = useState<readonly PostSchoolPathId[]>([]);
  const question = pathQuestion(level.targetPath);

  const choiceCount = level.directPick ? POST_SCHOOL_PATHS.length : level.choices.length;
  const choice = useStepChoice<PostSchoolPathId>(kit, {
    answer: level.targetPath,
    choiceCount,
    onRight: [strings.explainNeutral],
    onHint: [shared.hereItIs, strings.explainNeutral],
    whyWrong: (picked) => strings[`why-${picked}`],
  });

  useEffect(() => {
    kit.setInstruction([strings.instruction, question], { shown: [strings.instruction] });
  }, [kit, question]);

  const savedState = tryKitState(kit);
  const shortlist = savedState !== null ? savedState.value.shortlist : fallbackList;
  const activePath = POST_SCHOOL_PATHS.find((item) => item.id === selectedId) ?? POST_SCHOOL_PATHS[0];
  const inShortlist = shortlist.includes(selectedId);

  function toggleShortlist(id: PostSchoolPathId): void {
    kit.play('pop');
    const nextOf = (current: readonly PostSchoolPathId[]) =>
      current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id];
    if (savedState !== null) {
      savedState.update((current) => ({ shortlist: nextOf(current.shortlist) }));
    } else {
      setFallbackList(nextOf);
    }
  }

  function clearShortlist(): void {
    kit.play('pop');
    if (savedState !== null) {
      savedState.update(() => ({ shortlist: [] }));
    } else {
      setFallbackList([]);
    }
  }

  const costText =
    activePath !== undefined
      ? activePath.annualTuitionRangeCents[1] === 0
        ? '$0'
        : `${formatDollars(activePath.annualTuitionRangeCents[0])} - ${formatDollars(activePath.annualTuitionRangeCents[1])}`
      : '$0';

  const docPane = (
    <div className='lp-doc' data-paper='notebook'>
      <div className='lp-doc-head'>
        <h2 className='lp-doc-title'>{t(strings.explorerHeading)}</h2>
      </div>
      <fieldset className='lp-paths-tabs' aria-label={t(strings.explorerHeading)}>
        {POST_SCHOOL_PATHS.map((item) => (
          <button
            key={item.id}
            type='button'
            className='lp-path-tab'
            data-path-tab={item.id}
            data-hint={level.directPick && choice.hinted && item.id === level.targetPath}
            aria-pressed={selectedId === item.id}
            onClick={() => {
              kit.play('pop');
              setSelectedId(item.id);
            }}
          >
            <PathIllustration id={item.id} size='tab' />
            <span>{t(strings[`path-${item.id}-name`])}</span>
          </button>
        ))}
      </fieldset>

      {activePath !== undefined && (
        <div className='lp-card' data-active-path={activePath.id}>
          <div className='lp-doc-head'>
            <div className='lp-doc-title-row'>
              <PathIllustration id={activePath.id} size='card' />
              <h3 className='lp-card-title'>{t(strings[`path-${activePath.id}-name`])}</h3>
            </div>
            <div className='lp-path-card-actions'>
              <button
                type='button'
                className='lp-secondary-btn'
                data-shortlist-toggle={activePath.id}
                aria-pressed={inShortlist}
                onClick={() => toggleShortlist(activePath.id)}
              >
                {t(inShortlist ? strings.removeFromShortlist : strings.addToShortlist)}
              </button>
              {level.directPick && (
                <button
                  type='button'
                  className='lp-primary-btn'
                  data-choice={activePath.id}
                  {...choice.buttonProps(activePath.id)}
                >
                  {t(strings.chooseThisPath)}
                </button>
              )}
            </div>
          </div>

          <div className='lp-path-facts'>
            <div className='lp-path-fact'>
              <span className='lp-meta-label'>{t(strings.fieldTime)}</span>
              <span className='lp-meta-value'>{activePath.yearsRange}</span>
            </div>
            <div className='lp-path-fact'>
              <span className='lp-meta-label'>{t(strings.fieldCost)}</span>
              <span className='lp-meta-value'>{costText}</span>
            </div>
            <div className='lp-path-fact'>
              <span className='lp-meta-label'>{t(strings.fieldPay)}</span>
              <span className='lp-meta-value'>
                {t(activePath.earnsWhileStarting ? strings.earnsYes : strings.earnsNo)}
              </span>
            </div>
          </div>

          <div className='lp-path-desc-row'>
            <span className='lp-meta-label'>{t(strings.fieldDaily)}</span>
            <span>{t(strings[`path-${activePath.id}-daily`])}</span>
          </div>
          <div className='lp-path-desc-row'>
            <span className='lp-meta-label'>{t(strings.fieldRisks)}</span>
            <span>{t(strings[`path-${activePath.id}-risks`])}</span>
          </div>
        </div>
      )}
    </div>
  );

  const taskPane = (
    <div className='lp-task-card'>
      <p className='lp-question'>{t(question)}</p>
      {level.directPick ? (
        !choice.answered && choice.lastWhy === null && <p className='lp-note'>{t(strings.directPickHint)}</p>
      ) : (
        <fieldset className='lp-choices' data-cols='2' aria-label={t(shared.answersLabel)}>
          {level.choices.map((id) => (
            <button key={id} type='button' className='lp-choice' data-choice={id} {...choice.buttonProps(id)}>
              <span>{t(strings[`path-${id}-name`])}</span>
            </button>
          ))}
        </fieldset>
      )}
      {!choice.answered && <LifePrepWhy handle={choice.lastWhy} />}
      <div className='lp-shortlist-bar' data-shortlist-bar='true'>
        <div className='lp-shortlist-info'>
          <strong>{t(strings.shortlistHeading)}</strong>
          <span className='lp-pill'>{t(shared.savedOnDevice)}</span>
          {shortlist.length === 0 ? (
            <span className='lp-note'>{t(strings.shortlistEmpty)}</span>
          ) : (
            shortlist.map((id) => (
              <span key={id} className='lp-pill' data-shortlisted={id}>
                {t(strings[`path-${id}-name`])}
              </span>
            ))
          )}
        </div>
        <button
          type='button'
          className='lp-secondary-btn'
          data-action='clear-shortlist'
          disabled={shortlist.length === 0}
          onClick={clearShortlist}
        >
          {t(shared.clearShortlist)}
        </button>
      </div>
      {(choice.answered || choice.hinted) && (
        <LifePrepFooter
          explanation={t(strings.explainNeutral)}
          officialSource={strings.officialSource}
          ready={choice.answered}
          onNext={() => kit.roundComplete({ choices: choiceCount })}
        />
      )}
    </div>
  );

  return <LifePrepWorkspace document={docPane} task={taskPane} />;
}
