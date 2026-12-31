import { useEffect, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t, type StringHandle } from '../../../../core/strings/defineStrings.ts';
import { pairColon, unitCount, withParen } from '../../shared/format.ts';
import { LifePrepFooter, LifePrepWorkspace } from '../../shared/LifePrepWorkspace.tsx';
import { strings as shared } from '../../shared/strings.ts';
import { useStepChoice } from '../../shared/useStepChoice.ts';
import { formatCents, formatUnitPrice } from '../../town/money.ts';
import {
  planTotalCents,
  type HomeWeekLevel,
  type PackSizeId,
  type RepairId,
  type ShelfItemId,
  type WeekPlanSelections,
} from './level.ts';
import { strings } from './strings.ts';

function shelfItemLabel(id: ShelfItemId): StringHandle {
  return strings[`item-${id}`];
}

function packLabel(id: PackSizeId): StringHandle {
  switch (id) {
    case 'small':
      return strings.packSmall;
    case 'medium':
      return strings.packMedium;
    case 'family':
      return strings.packFamily;
  }
}

function repairLabel(id: RepairId): StringHandle {
  switch (id) {
    case 'washer':
      return strings.repairWasher;
    case 'filter':
      return strings.repairFilter;
    case 'bulbs':
      return strings.repairBulbs;
    case 'draft':
      return strings.repairDraft;
  }
}

function UnitPriceView({ level, kit }: { level: HomeWeekLevel; kit: ActivityProps<HomeWeekLevel>['kit'] }) {
  const choice = useStepChoice<PackSizeId>(kit, {
    answer: level.shelfAnswer ?? 'family',
    choiceCount: level.shelfOptions.length,
    onRight: [strings.explainUnitPrice],
    onHint: [shared.hereItIs, strings.explainUnitPrice],
  });

  useEffect(() => {
    kit.setInstruction([strings.instructionUnit], { shown: [strings.instructionUnit] });
  }, [kit]);

  const docPane = (
    <div className='lp-doc'>
      <div className='lp-doc-head'>
        <h2 className='lp-doc-title'>{t(strings.shelfTitle)}</h2>
        <p className='lp-doc-sub'>{level.shelfItem !== null ? t(shelfItemLabel(level.shelfItem)) : ''}</p>
      </div>
      <div className='lp-compare-grid'>
        {level.shelfOptions.map((opt) => (
          <div
            key={opt.id}
            className='lp-card'
            data-selected={(choice.answered || choice.hinted) && opt.id === level.shelfAnswer}
          >
            <h3 className='lp-card-title'>{t(packLabel(opt.id))}</h3>
            <div className='lp-kv'>
              <span className='lp-kv-label'>{unitCount(opt.units, opt.unitLabel)}</span>
              <span className='lp-kv-val'>{formatCents(opt.priceCents)}</span>
            </div>
            {(choice.answered || choice.hinted) && (
              <div className='lp-kv'>
                <span className='lp-kv-label'>{formatUnitPrice(opt.priceCents, opt.units, opt.unitLabel)}</span>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );

  const taskPane = (
    <div className='lp-task-card'>
      <p className='lp-question'>{t(strings.qUnitPrice)}</p>
      <fieldset className='lp-choices' aria-label={t(shared.answersLabel)}>
        {level.shelfOptions.map((opt) => (
          <button key={opt.id} type='button' className='lp-choice' data-choice={opt.id} {...choice.buttonProps(opt.id)}>
            <span>
              {withParen(
                pairColon(t(packLabel(opt.id)), formatCents(opt.priceCents)),
                unitCount(opt.units, opt.unitLabel),
              )}
            </span>
          </button>
        ))}
      </fieldset>
      {(choice.answered || choice.hinted) && (
        <LifePrepFooter
          explanation={t(strings.explainUnitPrice)}
          officialSource={strings.officialSource}
          ready={choice.answered}
          onNext={() => kit.roundComplete({ choices: level.shelfOptions.length })}
        />
      )}
    </div>
  );

  return <LifePrepWorkspace document={docPane} task={taskPane} layout='stacked' />;
}

export default function RunAHomeForAWeekActivity({ level, kit }: ActivityProps<HomeWeekLevel>) {
  const [selections, setSelections] = useState<WeekPlanSelections>(() => ({ ...level.starting }));
  const [misses, setMisses] = useState(0);
  const [solved, setSolved] = useState(false);

  useEffect(() => {
    if (level.mode === 'week-plan') {
      kit.setInstruction([strings.instructionPlan], { shown: [strings.instructionPlan] });
    }
  }, [kit, level.mode]);

  if (level.mode === 'unit-price') {
    return <UnitPriceView level={level} kit={kit} />;
  }

  const total = planTotalCents(level, selections);
  const remaining = level.budgetCents - total;
  const hinted = !solved && misses >= 2;
  const explanation = level.difficulty === 5 ? strings.explainWeekSpoil : strings.explainWeekBalanced;

  function handleCheck(button: HTMLElement): void {
    if (solved) return;
    if (remaining >= 0) {
      setSolved(true);
      kit.feedback.correct({ at: button });
      void kit.speak(explanation);
      return;
    }
    const next = misses + 1;
    setMisses(next);
    kit.feedback.wrong({ at: button });
    if (next >= 2) kit.hint(strings.nudgeHint);
    else void kit.speak(strings.nudgeOverBudget);
  }

  const docPane = (
    <div className='lp-doc'>
      <div className='lp-doc-head'>
        <h2 className='lp-doc-title'>{t(strings.docTitle)}</h2>
        {level.repair !== null && (
          <span className='lp-pill' data-tone='alert'>
            {pairColon(t(repairLabel(level.repair.id)), formatCents(level.repair.priceCents))}
          </span>
        )}
      </div>
      <div className='lp-meta-grid'>
        <div className='lp-meta-item'>
          <span className='lp-meta-label'>{t(strings.budgetLabel)}</span>
          <span className='lp-meta-value' data-metric='budget'>
            {formatCents(level.budgetCents)}
          </span>
        </div>
        <div className='lp-meta-item'>
          <span className='lp-meta-label'>{t(strings.spentLabel)}</span>
          <span className='lp-meta-value' data-metric='spent'>
            {formatCents(total)}
          </span>
        </div>
        <div className='lp-meta-item'>
          <span className='lp-meta-label'>{t(strings.leftLabel)}</span>
          <span className='lp-meta-value' data-metric='remaining'>
            {formatCents(remaining)}
          </span>
        </div>
      </div>

      <div className='lp-clause-list'>
        <span className='lp-meta-label'>{t(strings.catMeals)}</span>
        {level.mealOptions.map((opt) => (
          <button
            key={opt.id}
            type='button'
            className='lp-choice'
            data-pick={opt.id}
            data-answer={solved && selections.meal === opt.id}
            data-hint={hinted && opt.id === 'meal-bulk'}
            aria-pressed={selections.meal === opt.id}
            disabled={solved}
            onClick={() => {
              kit.play('pop');
              setSelections((prev) => ({ ...prev, meal: opt.id }));
            }}
          >
            <span>
              {t(strings[opt.id])}
              <span className='lp-choice-detail'>{opt.detail}</span>
            </span>
            <span className='lp-choice-badge'>{formatCents(opt.priceCents)}</span>
          </button>
        ))}
      </div>
    </div>
  );

  const taskPane = (
    <div className='lp-task-card'>
      <div className='lp-clause-list'>
        <span className='lp-meta-label'>{t(strings.catLaundry)}</span>
        <div className='lp-option-grid'>
          {level.laundryOptions.map((opt) => (
            <button
              key={opt.id}
              type='button'
              className='lp-option-card'
              data-pick={opt.id}
              data-answer={solved && selections.laundry === opt.id}
              data-hint={hinted && opt.id === 'laundry-conc'}
              aria-pressed={selections.laundry === opt.id}
              disabled={solved}
              onClick={() => {
                kit.play('pop');
                setSelections((prev) => ({ ...prev, laundry: opt.id }));
              }}
            >
              <span>{t(strings[opt.id])}</span>
              <span className='lp-choice-detail'>{withParen(formatCents(opt.priceCents), opt.detail)}</span>
            </button>
          ))}
        </div>

        <span className='lp-meta-label'>{t(strings.catCleaning)}</span>
        <div className='lp-option-grid'>
          {level.cleaningOptions.map((opt) => (
            <button
              key={opt.id}
              type='button'
              className='lp-option-card'
              data-pick={opt.id}
              data-answer={solved && selections.cleaning === opt.id}
              data-hint={hinted && opt.id === 'clean-basic'}
              aria-pressed={selections.cleaning === opt.id}
              disabled={solved}
              onClick={() => {
                kit.play('pop');
                setSelections((prev) => ({ ...prev, cleaning: opt.id }));
              }}
            >
              <span>{t(strings[opt.id])}</span>
              <span className='lp-choice-detail'>{withParen(formatCents(opt.priceCents), opt.detail)}</span>
            </button>
          ))}
        </div>
      </div>

      {!solved ? (
        <div className='lp-footer'>
          <div className='lp-callout'>{hinted && <p className='lp-explain'>{t(strings.nudgeHint)}</p>}</div>
          <button
            type='button'
            className='lp-primary-btn'
            data-action='check-plan'
            onClick={(event) => handleCheck(event.currentTarget)}
          >
            {t(shared.check)}
          </button>
        </div>
      ) : (
        <LifePrepFooter
          explanation={t(explanation)}
          officialSource={strings.officialSource}
          ready={solved}
          onNext={() => kit.roundComplete()}
        />
      )}
    </div>
  );

  return <LifePrepWorkspace document={docPane} task={taskPane} />;
}
