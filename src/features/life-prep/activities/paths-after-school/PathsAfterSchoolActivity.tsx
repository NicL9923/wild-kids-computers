import { useEffect, useState } from 'react';
import type { ActivityProps, KitState } from '../../../../activityShell/kit.ts';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { LifePrepFooter, LifePrepWorkspace } from '../../shared/LifePrepWorkspace.tsx';
import { strings as shared } from '../../shared/strings.ts';
import { useStepChoice } from '../../shared/useStepChoice.ts';
import { POST_SCHOOL_PATHS, type PostSchoolPathId } from '../../town/cedarCreek.ts';
import { formatDollars } from '../../town/money.ts';
import type { PathsShortlistState } from './activity.ts';
import type { PathsLevel } from './level.ts';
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

  const choice = useStepChoice<PostSchoolPathId>(kit, {
    answer: level.targetPath,
    choiceCount: level.choices.length,
    onRight: [strings.explainNeutral],
    onHint: [shared.hereItIs, strings.explainNeutral],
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
    <div className='lp-doc'>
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
            aria-pressed={selectedId === item.id}
            onClick={() => {
              kit.play('pop');
              setSelectedId(item.id);
            }}
          >
            {t(strings[`path-${item.id}-name`])}
          </button>
        ))}
      </fieldset>

      {activePath !== undefined && (
        <div className='lp-card' data-active-path={activePath.id}>
          <div className='lp-doc-head'>
            <h3 className='lp-card-title'>{t(strings[`path-${activePath.id}-name`])}</h3>
            <button
              type='button'
              className='lp-secondary-btn'
              data-shortlist-toggle={activePath.id}
              aria-pressed={inShortlist}
              onClick={() => toggleShortlist(activePath.id)}
            >
              {t(inShortlist ? strings.removeFromShortlist : strings.addToShortlist)}
            </button>
          </div>
          <div className='lp-kv'>
            <span className='lp-kv-label'>{t(strings.fieldTime)}</span>
            <span className='lp-kv-val'>{activePath.yearsRange}</span>
          </div>
          <div className='lp-kv'>
            <span className='lp-kv-label'>{t(strings.fieldCost)}</span>
            <span className='lp-kv-val'>{costText}</span>
          </div>
          <div className='lp-kv'>
            <span className='lp-kv-label'>{t(strings.fieldPay)}</span>
            <span className='lp-kv-val'>{t(activePath.earnsWhileStarting ? strings.earnsYes : strings.earnsNo)}</span>
          </div>
          <div className='lp-kv'>
            <span className='lp-kv-label'>{t(strings.fieldDaily)}</span>
            <span className='lp-kv-val'>{t(strings[`path-${activePath.id}-daily`])}</span>
          </div>
          <div className='lp-kv'>
            <span className='lp-kv-label'>{t(strings.fieldRisks)}</span>
            <span className='lp-kv-val'>{t(strings[`path-${activePath.id}-risks`])}</span>
          </div>
        </div>
      )}
    </div>
  );

  const taskPane = (
    <div className='lp-task-card'>
      <p className='lp-question'>{t(question)}</p>
      <fieldset className='lp-choices' data-cols='2' aria-label={t(shared.answersLabel)}>
        {level.choices.map((id) => (
          <button key={id} type='button' className='lp-choice' data-choice={id} {...choice.buttonProps(id)}>
            <span>{t(strings[`path-${id}-name`])}</span>
          </button>
        ))}
      </fieldset>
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
          onNext={() => kit.roundComplete({ choices: level.choices.length })}
        />
      )}
    </div>
  );

  return <LifePrepWorkspace document={docPane} task={taskPane} />;
}
