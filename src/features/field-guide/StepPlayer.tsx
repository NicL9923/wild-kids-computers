import { ArrowRight, Check, RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useCarry } from '../../activityShell/carry/useCarry.ts';
import type { SfxName } from '../../audio/sfx/sfxNames.ts';
import { Button } from '../../components/ui/Button.tsx';
import type { Band } from '../../core/bands.ts';
import type { LessonStep } from '../../core/curriculum/catalog/buildTopic.ts';
import { choiceOrder } from '../../core/curriculum/checks.ts';
import { t, type SpokenHandle } from '../../core/strings/defineStrings.ts';
import { CatalogIcon } from './CatalogIcon.tsx';
import { unsolvedOrder } from './DoItStep.tsx';
import { PagedGrid } from './PagedGrid.tsx';
import { strings } from './strings.ts';
import { useGuideCarryKit } from './useGuideCarryKit.ts';
import type { SpeakControlProps } from './useSpeakControl.ts';
import './doIt.css';

interface StepPlayerProps {
  readonly lessonId: string;
  readonly stepIndex: number;
  readonly step: Exclude<LessonStep, { kind: 'try' }>;
  readonly band: Band;
  readonly seed: number;
  readonly misses: number;
  readonly lastWrongReason: SpokenHandle | null;
  readonly speak: (handle: SpokenHandle) => void;
  readonly speakSequence: (handles: readonly SpokenHandle[]) => void;
  readonly speakLabel: (handle: SpokenHandle) => void;
  readonly play: (name: SfxName) => void;
  readonly sayControl: (handle: SpokenHandle) => SpeakControlProps;
  readonly onWrong: (reason?: SpokenHandle, fallbackBecause?: SpokenHandle) => void;
  readonly onAdvance: (solvedBecause?: SpokenHandle) => void;
  readonly checkpoint?: (() => boolean) | undefined;
}

/** What a stepped-lesson screen speaks when it opens and on replay. */
export function stepInstruction(
  lessonId: string,
  stepIndex: number,
  step: Exclude<LessonStep, { kind: 'try' }>,
  seed: number,
  lessonTitle: SpokenHandle,
): { readonly shown: SpokenHandle[]; readonly spoken: SpokenHandle[] } {
  switch (step.kind) {
    case 'say':
      return {
        shown: [lessonTitle],
        spoken: stepIndex === 0 ? [lessonTitle, step.text] : [step.text],
      };
    case 'show': {
      const visualLabels = step.visuals.map((visual) => visual.label);
      return {
        shown: [lessonTitle],
        spoken: stepIndex === 0 ? [lessonTitle, step.text, ...visualLabels] : [step.text, ...visualLabels],
      };
    }
    case 'predict': {
      const labels = step.choices.map((choice) => choice.label);
      return { shown: [step.prompt], spoken: [step.prompt, ...labels] };
    }
    case 'choose': {
      const order = choiceOrder(`${lessonId}:${stepIndex}`, seed, step.choices.length);
      const labels = order.flatMap((index) => step.choices[index]?.label ?? []);
      return { shown: [step.prompt], spoken: [step.prompt, ...labels] };
    }
    case 'sort':
    case 'order':
    case 'place':
    case 'match':
      return { shown: [step.prompt], spoken: [step.prompt] };
  }
}

export function StepPlayer(props: StepPlayerProps) {
  const { step } = props;
  switch (step.kind) {
    case 'say':
      return <SayStepView {...props} step={step} />;
    case 'show':
      return <ShowStepView {...props} step={step} />;
    case 'predict':
      return <PredictStepView {...props} step={step} />;
    case 'choose':
      return <ChooseStepView {...props} step={step} />;
    case 'sort':
      return <SortStepView {...props} step={step} />;
    case 'order':
      return <OrderStepView {...props} step={step} />;
    case 'place':
      return <PlaceStepView {...props} step={step} />;
    case 'match':
      return <MatchStepView {...props} step={step} />;
  }
}

function StepClue({
  prompt,
  because,
  misses,
  lastWrongReason,
}: {
  readonly prompt: SpokenHandle;
  readonly because: SpokenHandle;
  readonly misses: number;
  readonly lastWrongReason: SpokenHandle | null;
}) {
  return (
    <output className='fg-clue'>
      {misses === 1 && (
        <>
          <span>{t(strings.retry)}</span> <span>{t(lastWrongReason ?? prompt)}</span>
        </>
      )}
      {misses >= 2 && (
        <>
          <span>{t(strings.retry)}</span> <span>{t(because)}</span>
        </>
      )}
    </output>
  );
}

function SayStepView({
  step,
  sayControl,
  onAdvance,
}: StepPlayerProps & { readonly step: Extract<LessonStep, { kind: 'say' }> }) {
  return (
    <div className='fg-center' data-step-kind='say'>
      <div className='fg-example' aria-hidden='true'>
        <CatalogIcon id={step.icon} />
      </div>
      <p className='fg-lesson-text'>{t(step.text)}</p>
      <Button variant='primary' {...sayControl(strings.next)} onClick={() => onAdvance()}>
        {t(strings.next)}
        <ArrowRight />
      </Button>
    </div>
  );
}

function ShowStepView({
  step,
  band,
  speak,
  sayControl,
  onAdvance,
}: StepPlayerProps & { readonly step: Extract<LessonStep, { kind: 'show' }> }) {
  return (
    <div className='fg-center' data-step-kind='show'>
      <div className='fg-visuals'>
        {step.visuals.map((visual) => (
          <button
            key={visual.label.id}
            type='button'
            className='fg-visual-card'
            aria-label={t(visual.label)}
            {...sayControl(visual.label)}
            onClick={() => speak(visual.label)}
          >
            <CatalogIcon id={visual.icon} />
            {band !== 'band-3-5' && <span className='fg-visual-label'>{t(visual.label)}</span>}
          </button>
        ))}
      </div>
      <p className='fg-lesson-text'>{t(step.text)}</p>
      <Button variant='primary' {...sayControl(strings.next)} onClick={() => onAdvance()}>
        {t(strings.next)}
        <ArrowRight />
      </Button>
    </div>
  );
}

function PredictStepView({
  step,
  play,
  speakSequence,
  sayControl,
  onAdvance,
}: StepPlayerProps & { readonly step: Extract<LessonStep, { kind: 'predict' }> }) {
  const [picked, setPicked] = useState<number | null>(null);

  if (picked !== null) {
    return (
      <div className='fg-center' data-step-kind='predict' data-revealed='true'>
        <div className='fg-example' aria-hidden='true'>
          <CatalogIcon id={step.revealIcon} />
        </div>
        <p className='fg-lesson-text'>{t(step.reveal)}</p>
        <Button variant='primary' {...sayControl(strings.next)} onClick={() => onAdvance()}>
          {t(strings.next)}
          <ArrowRight />
        </Button>
      </div>
    );
  }

  return (
    <div className='fg-paged' data-step-kind='predict' data-revealed='false'>
      <PagedGrid
        page={0}
        onPage={() => undefined}
        sayControl={sayControl}
        items={step.choices.map((choice, index) => ({
          key: choice.label.id,
          node: (
            <Button
              className='fg-tile'
              {...sayControl(choice.label)}
              onClick={() => {
                play('chime');
                setPicked(index);
                speakSequence([strings.predicted, step.reveal]);
              }}
            >
              <span className='fg-picture' aria-hidden='true'>
                <CatalogIcon id={choice.icon} />
              </span>
              {t(choice.label)}
            </Button>
          ),
        }))}
      />
    </div>
  );
}

function ChooseStepView({
  lessonId,
  stepIndex,
  step,
  seed,
  misses,
  lastWrongReason,
  play,
  sayControl,
  onWrong,
  onAdvance,
}: StepPlayerProps & { readonly step: Extract<LessonStep, { kind: 'choose' }> }) {
  const [tried, setTried] = useState<ReadonlySet<number>>(() => new Set());
  const order = useMemo(
    () => choiceOrder(`${lessonId}:${stepIndex}`, seed, step.choices.length),
    [lessonId, stepIndex, seed, step.choices.length],
  );

  const choose = (index: number) => {
    if (index !== step.answer) {
      setTried((prev) => new Set(prev).add(index));
      onWrong(step.choices[index]?.whyWrong, step.because);
      return;
    }
    play('chime');
    onAdvance(step.because);
  };

  return (
    <div className='fg-paged' data-step-kind='choose'>
      <PagedGrid
        page={0}
        onPage={() => undefined}
        sayControl={sayControl}
        items={order.flatMap((index) => {
          const choice = step.choices[index];
          if (choice === undefined) return [];
          return [
            {
              key: choice.label.id,
              node: (
                <Button
                  className='fg-tile'
                  data-tried={tried.has(index)}
                  data-hint={misses >= 2 && index === step.answer}
                  {...sayControl(choice.label)}
                  onClick={() => choose(index)}
                >
                  <span className='fg-picture' aria-hidden='true'>
                    <CatalogIcon id={choice.icon} />
                  </span>
                  {t(choice.label)}
                </Button>
              ),
            },
          ];
        })}
      />
      <StepClue prompt={step.prompt} because={step.because} misses={misses} lastWrongReason={lastWrongReason} />
    </div>
  );
}

function SortStepView({
  lessonId,
  stepIndex,
  step,
  band,
  seed,
  misses,
  lastWrongReason,
  speak,
  speakLabel,
  play,
  sayControl,
  onWrong,
  onAdvance,
  checkpoint,
}: StepPlayerProps & { readonly step: Extract<LessonStep, { kind: 'sort' }> }) {
  const kit = useGuideCarryKit({ speak, speakLabel, play, checkpoint });
  const [placed, setPlaced] = useState<Readonly<Record<string, string>>>({});
  const orderedItems = useMemo(
    () =>
      choiceOrder(`${lessonId}:${stepIndex}`, seed, step.items.length).flatMap((index) => {
        const item = step.items[index];
        return item ? [item] : [];
      }),
    [lessonId, stepIndex, seed, step.items],
  );
  const trayItems = orderedItems.filter((item) => placed[item.id] === undefined);

  const carry = useCarry<string, string>(kit, {
    kind: 'targets',
    accepts: () => true,
    onDrop: (itemId, groupId) => {
      const item = step.items.find((entry) => entry.id === itemId);
      if (item === undefined) return;
      if (item.group !== groupId) {
        play('nudge');
        onWrong(item.whyWrong, step.because);
        return;
      }
      const next = { ...placed, [itemId]: groupId };
      setPlaced(next);
      if (Object.keys(next).length === step.items.length) {
        play('chime');
        onAdvance(step.because);
      }
    },
    onMiss: () => {
      play('nudge');
      onWrong(undefined, step.because);
    },
  });

  const hintActive = misses >= 2;
  const carriedItem = carry.carried !== null ? step.items.find((entry) => entry.id === carry.carried) : undefined;
  const hintItem = hintActive ? (carriedItem ?? trayItems[0]) : undefined;
  const hintGroupId = hintItem?.group;
  const hideText = band === 'band-3-5';

  return (
    <div className='fg-doit' data-doit-kind='sort' data-step-kind='sort'>
      <div className='fg-doit-targets' data-count={step.groups.length}>
        {step.groups.map((group) => {
          const seated = orderedItems.filter((item) => placed[item.id] === group.id);
          return (
            <fieldset
              key={group.id}
              className='fg-doit-target'
              data-target-id={group.id}
              data-hint={hintActive && group.id === hintGroupId}
              {...carry.target(group.id)}
              {...sayControl(group.label)}
            >
              <legend className='wk-visually-hidden'>{t(group.label)}</legend>
              <span className='fg-doit-target-art' aria-hidden='true'>
                <CatalogIcon id={group.icon} />
              </span>
              {!hideText && <span className='fg-doit-target-label'>{t(group.label)}</span>}
              <div className='fg-doit-seated'>
                {seated.map((item) => (
                  <span key={item.id} className='fg-doit-placed-chip' data-placed-item={item.id}>
                    <CatalogIcon id={item.icon} />
                    <span className='fg-doit-check' aria-hidden='true'>
                      <Check />
                    </span>
                  </span>
                ))}
              </div>
            </fieldset>
          );
        })}
      </div>

      <div className='fg-doit-tray'>
        {trayItems.map((item) => {
          const carryProps = carry.item(item.id);
          const speakProps = sayControl(item.label);
          return (
            <button
              key={item.id}
              type='button'
              className='fg-doit-item'
              data-item-id={item.id}
              data-hint={hintActive && item.id === hintItem?.id}
              aria-label={t(item.label)}
              {...carryProps}
              onPointerMove={speakProps.onPointerMove}
              onPointerLeave={speakProps.onPointerLeave}
              onFocus={speakProps.onFocus}
              onBlur={(event) => {
                carryProps.onBlur();
                speakProps.onBlur(event);
              }}
              onClickCapture={speakProps.onClickCapture}
            >
              <span className='fg-doit-item-art' aria-hidden='true'>
                <CatalogIcon id={item.icon} />
              </span>
              {!hideText && <span className='fg-doit-item-label'>{t(item.label)}</span>}
            </button>
          );
        })}
      </div>

      <StepClue prompt={step.prompt} because={step.because} misses={misses} lastWrongReason={lastWrongReason} />
    </div>
  );
}

function PlaceStepView({
  lessonId,
  stepIndex,
  step,
  band,
  seed,
  misses,
  lastWrongReason,
  speak,
  speakLabel,
  play,
  sayControl,
  onWrong,
  onAdvance,
  checkpoint,
}: StepPlayerProps & { readonly step: Extract<LessonStep, { kind: 'place' }> }) {
  const kit = useGuideCarryKit({ speak, speakLabel, play, checkpoint });
  const [placed, setPlaced] = useState<Readonly<Record<string, string>>>({});
  const orderedItems = useMemo(
    () =>
      choiceOrder(`${lessonId}:${stepIndex}`, seed, step.items.length).flatMap((index) => {
        const item = step.items[index];
        return item ? [item] : [];
      }),
    [lessonId, stepIndex, seed, step.items],
  );
  const trayItems = orderedItems.filter((item) => placed[item.id] === undefined);
  const itemsInTarget = (targetId: string) => orderedItems.filter((item) => placed[item.id] === targetId);
  const hasRoom = (targetId: string) => {
    const target = step.targets.find((entry) => entry.id === targetId);
    return target !== undefined && itemsInTarget(targetId).length < target.capacity;
  };

  const carry = useCarry<string, string>(kit, {
    kind: 'targets',
    accepts: (_itemId, targetId) => hasRoom(targetId),
    onDrop: (itemId, targetId) => {
      const item = step.items.find((entry) => entry.id === itemId);
      if (item === undefined || !hasRoom(targetId)) return;
      if (!item.fits.includes(targetId)) {
        play('nudge');
        onWrong(item.whyWrong, step.because);
        return;
      }
      const next = { ...placed, [itemId]: targetId };
      setPlaced(next);
      if (Object.keys(next).length === step.items.length) {
        play('chime');
        onAdvance(step.because);
      }
    },
    onMiss: () => {
      play('nudge');
      onWrong(undefined, step.because);
    },
  });

  const hintActive = misses >= 2;
  const carriedItem = carry.carried !== null ? step.items.find((entry) => entry.id === carry.carried) : undefined;
  const hintItem = hintActive ? (carriedItem ?? trayItems[0]) : undefined;
  const hintTargetId = hintItem?.fits.find((targetId) => hasRoom(targetId));
  const hideText = band === 'band-3-5';

  return (
    <div
      className='fg-doit'
      data-doit-kind='place'
      data-step-kind='place'
      data-has-board={step.board !== undefined ? 'true' : undefined}
    >
      {step.board !== undefined ? (
        <div className='fg-doit-board-wrap'>
          <div className='fg-doit-board' data-board-icon={step.board}>
            <span className='fg-doit-board-art' aria-hidden='true'>
              <CatalogIcon id={step.board} />
            </span>
            {step.targets.map((target) => {
              const seated = itemsInTarget(target.id);
              const area = target.area;
              return (
                <fieldset
                  key={target.id}
                  className='fg-doit-board-zone'
                  data-target-id={target.id}
                  data-full={seated.length >= target.capacity}
                  data-hint={hintActive && target.id === hintTargetId}
                  style={
                    area !== undefined
                      ? {
                          left: `${String(area.x)}%`,
                          top: `${String(area.y)}%`,
                          width: `${String(area.width)}%`,
                          height: `${String(area.height)}%`,
                        }
                      : undefined
                  }
                  {...carry.target(target.id)}
                  {...sayControl(target.label)}
                >
                  <legend className='wk-visually-hidden'>{t(target.label)}</legend>
                  {!hideText && <span className='fg-doit-board-label'>{t(target.label)}</span>}
                  <div className='fg-doit-board-seated'>
                    {seated.map((item) => (
                      <span key={item.id} className='fg-doit-placed-chip' data-placed-item={item.id}>
                        <CatalogIcon id={item.icon} />
                        <span className='fg-doit-check' aria-hidden='true'>
                          <Check />
                        </span>
                      </span>
                    ))}
                  </div>
                </fieldset>
              );
            })}
          </div>
        </div>
      ) : (
        <div className='fg-doit-targets' data-count={step.targets.length}>
          {step.targets.map((target) => {
            const seated = itemsInTarget(target.id);
            return (
              <fieldset
                key={target.id}
                className='fg-doit-target'
                data-target-id={target.id}
                data-full={seated.length >= target.capacity}
                data-hint={hintActive && target.id === hintTargetId}
                {...carry.target(target.id)}
                {...sayControl(target.label)}
              >
                <legend className='wk-visually-hidden'>{t(target.label)}</legend>
                <span className='fg-doit-target-art' aria-hidden='true'>
                  <CatalogIcon id={target.icon} />
                </span>
                {!hideText && <span className='fg-doit-target-label'>{t(target.label)}</span>}
                <div className='fg-doit-seated'>
                  {seated.map((item) => (
                    <span key={item.id} className='fg-doit-placed-chip' data-placed-item={item.id}>
                      <CatalogIcon id={item.icon} />
                      <span className='fg-doit-check' aria-hidden='true'>
                        <Check />
                      </span>
                    </span>
                  ))}
                </div>
              </fieldset>
            );
          })}
        </div>
      )}

      <div className='fg-doit-tray'>
        {trayItems.map((item) => {
          const carryProps = carry.item(item.id);
          const speakProps = sayControl(item.label);
          return (
            <button
              key={item.id}
              type='button'
              className='fg-doit-item'
              data-item-id={item.id}
              data-hint={hintActive && item.id === hintItem?.id}
              aria-label={t(item.label)}
              {...carryProps}
              onPointerMove={speakProps.onPointerMove}
              onPointerLeave={speakProps.onPointerLeave}
              onFocus={speakProps.onFocus}
              onBlur={(event) => {
                carryProps.onBlur();
                speakProps.onBlur(event);
              }}
              onClickCapture={speakProps.onClickCapture}
            >
              <span className='fg-doit-item-art' aria-hidden='true'>
                <CatalogIcon id={item.icon} />
              </span>
              {!hideText && <span className='fg-doit-item-label'>{t(item.label)}</span>}
            </button>
          );
        })}
      </div>

      <StepClue prompt={step.prompt} because={step.because} misses={misses} lastWrongReason={lastWrongReason} />
    </div>
  );
}

function OrderStepView({
  lessonId,
  stepIndex,
  step,
  band,
  seed,
  misses,
  lastWrongReason,
  speak,
  speakLabel,
  play,
  sayControl,
  onWrong,
  onAdvance,
  checkpoint,
}: StepPlayerProps & { readonly step: Extract<LessonStep, { kind: 'order' }> }) {
  const kit = useGuideCarryKit({ speak, speakLabel, play, checkpoint });
  const [slots, setSlots] = useState<readonly (string | null)[]>(() => step.items.map(() => null));
  const [checked, setChecked] = useState(false);

  const trayOrder = useMemo(
    () =>
      unsolvedOrder(`${lessonId}:${stepIndex}`, seed, step.items.length).flatMap((index) => {
        const item = step.items[index];
        return item ? [item] : [];
      }),
    [lessonId, stepIndex, seed, step.items],
  );

  const placedSet = new Set(slots.filter((entry): entry is string => entry !== null));
  const trayItems = trayOrder.filter((item) => !placedSet.has(item.id));
  const itemById = (id: string) => step.items.find((entry) => entry.id === id);

  const carry = useCarry<string, string>(kit, {
    kind: 'targets',
    accepts: () => true,
    onDrop: (itemId, targetId) => {
      const slotIndex = Number(targetId.replace('slot-', ''));
      if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= step.items.length) return;
      const fromIndex = slots.indexOf(itemId);
      const occupant = slots[slotIndex] ?? null;
      const next = [...slots];
      next[slotIndex] = itemId;
      if (fromIndex !== -1 && fromIndex !== slotIndex) next[fromIndex] = occupant;
      setSlots(next);
      setChecked(false);
      if (next.every((entry) => entry !== null)) {
        const right = next.every((entry, index) => entry === step.items[index]?.id);
        if (right) {
          play('chime');
          onAdvance(step.because);
        } else {
          setChecked(true);
          play('nudge');
          onWrong(undefined, step.because);
        }
      }
    },
    onMiss: () => {
      play('nudge');
      onWrong(undefined, step.because);
    },
  });

  const hintActive = misses >= 2;
  const hintSlotIndex = hintActive ? step.items.findIndex((item, index) => slots[index] !== item.id) : -1;
  const hintItemId = hintSlotIndex >= 0 ? step.items[hintSlotIndex]?.id : undefined;

  const renderItem = (itemId: string) => {
    const item = itemById(itemId);
    if (item === undefined) return null;
    const carryProps = carry.item(item.id);
    const speakProps = sayControl(item.label);
    return (
      <button
        key={item.id}
        type='button'
        className='fg-doit-item'
        data-item-id={item.id}
        data-hint={hintActive && item.id === hintItemId}
        aria-label={t(item.label)}
        {...carryProps}
        onPointerMove={speakProps.onPointerMove}
        onPointerLeave={speakProps.onPointerLeave}
        onFocus={speakProps.onFocus}
        onBlur={(event) => {
          carryProps.onBlur();
          speakProps.onBlur(event);
        }}
        onClickCapture={speakProps.onClickCapture}
      >
        <span className='fg-doit-item-art' aria-hidden='true'>
          <CatalogIcon id={item.icon} />
        </span>
        {band !== 'band-3-5' && <span className='fg-doit-item-label'>{t(item.label)}</span>}
      </button>
    );
  };

  return (
    <div className='fg-doit' data-doit-kind='order' data-step-kind='order'>
      <div className='fg-doit-slots' data-count={step.items.length}>
        {slots.map((itemId, index) => {
          const isWrong = checked && itemId !== null && itemId !== step.items[index]?.id;
          const legend = `${t(strings.step)} ${index + 1}`;
          return (
            <fieldset
              key={index}
              className='fg-doit-slot'
              data-slot-index={index}
              data-wrong-slot={isWrong}
              data-hint={hintActive && index === hintSlotIndex}
              {...carry.target(`slot-${index}`)}
            >
              <legend className='wk-visually-hidden'>{legend}</legend>
              <span className='fg-doit-slot-num' aria-hidden='true'>
                {index + 1}
              </span>
              <div className='fg-doit-slot-body'>{itemId !== null && renderItem(itemId)}</div>
            </fieldset>
          );
        })}
      </div>

      <div className='fg-doit-tray'>
        {trayItems.map((item) => renderItem(item.id))}
        {placedSet.size > 0 && (
          <Button
            className='fg-doit-reset'
            {...sayControl(strings.putBack)}
            onClick={() => {
              setSlots(step.items.map(() => null));
              setChecked(false);
            }}
          >
            <RotateCcw className='wk-lucide' aria-hidden='true' />
            {t(strings.putBack)}
          </Button>
        )}
      </div>

      <StepClue prompt={step.prompt} because={step.because} misses={misses} lastWrongReason={lastWrongReason} />
    </div>
  );
}

function MatchStepView({
  lessonId,
  stepIndex,
  step,
  band,
  seed,
  misses,
  lastWrongReason,
  speak,
  speakLabel,
  play,
  sayControl,
  onWrong,
  onAdvance,
  checkpoint,
}: StepPlayerProps & { readonly step: Extract<LessonStep, { kind: 'match' }> }) {
  const kit = useGuideCarryKit({ speak, speakLabel, play, checkpoint });
  const [matched, setMatched] = useState<ReadonlySet<string>>(() => new Set());

  const rightOrder = useMemo(
    () =>
      unsolvedOrder(`${lessonId}:${stepIndex}:match`, seed, step.pairs.length).flatMap((index) => {
        const pair = step.pairs[index];
        return pair ? [pair] : [];
      }),
    [lessonId, stepIndex, seed, step.pairs],
  );
  const trayPairs = rightOrder.filter((pair) => !matched.has(pair.id));

  const carry = useCarry<string, string>(kit, {
    kind: 'targets',
    accepts: (_itemId, targetId) => !matched.has(targetId),
    onDrop: (itemId, targetId) => {
      const pair = step.pairs.find((entry) => entry.id === itemId);
      if (pair === undefined || matched.has(targetId)) return;
      if (itemId !== targetId) {
        play('nudge');
        onWrong(pair.whyWrong, step.because);
        return;
      }
      const next = new Set(matched).add(pair.id);
      setMatched(next);
      if (next.size === step.pairs.length) {
        play('chime');
        onAdvance(step.because);
      }
    },
    onMiss: () => {
      play('nudge');
      onWrong(undefined, step.because);
    },
  });

  const hintActive = misses >= 2;
  const carriedPair = carry.carried !== null ? step.pairs.find((entry) => entry.id === carry.carried) : undefined;
  const hintPair = hintActive ? (carriedPair ?? trayPairs[0]) : undefined;
  const hideText = band === 'band-3-5';

  return (
    <div className='fg-doit' data-doit-kind='match' data-step-kind='match'>
      <div className='fg-doit-targets' data-count={step.pairs.length}>
        {step.pairs.map((pair) => {
          const isMatched = matched.has(pair.id);
          return (
            <fieldset
              key={pair.id}
              className='fg-doit-target'
              data-target-id={pair.id}
              data-full={isMatched}
              data-hint={hintActive && pair.id === hintPair?.id}
              {...carry.target(pair.id)}
              {...sayControl(pair.leftLabel)}
            >
              <legend className='wk-visually-hidden'>{t(pair.leftLabel)}</legend>
              <span className='fg-doit-target-art' aria-hidden='true'>
                <CatalogIcon id={pair.leftIcon} />
              </span>
              {!hideText && <span className='fg-doit-target-label'>{t(pair.leftLabel)}</span>}
              <div className='fg-doit-seated'>
                {isMatched && (
                  <span className='fg-doit-placed-chip' data-placed-item={pair.id}>
                    <CatalogIcon id={pair.rightIcon} />
                    <span className='fg-doit-check' aria-hidden='true'>
                      <Check />
                    </span>
                  </span>
                )}
              </div>
            </fieldset>
          );
        })}
      </div>

      <div className='fg-doit-tray'>
        {trayPairs.map((pair) => {
          const carryProps = carry.item(pair.id);
          const speakProps = sayControl(pair.rightLabel);
          return (
            <button
              key={pair.id}
              type='button'
              className='fg-doit-item'
              data-item-id={pair.id}
              data-hint={hintActive && pair.id === hintPair?.id}
              aria-label={t(pair.rightLabel)}
              {...carryProps}
              onPointerMove={speakProps.onPointerMove}
              onPointerLeave={speakProps.onPointerLeave}
              onFocus={speakProps.onFocus}
              onBlur={(event) => {
                carryProps.onBlur();
                speakProps.onBlur(event);
              }}
              onClickCapture={speakProps.onClickCapture}
            >
              <span className='fg-doit-item-art' aria-hidden='true'>
                <CatalogIcon id={pair.rightIcon} />
              </span>
              {!hideText && <span className='fg-doit-item-label'>{t(pair.rightLabel)}</span>}
            </button>
          );
        })}
      </div>

      <StepClue prompt={step.prompt} because={step.because} misses={misses} lastWrongReason={lastWrongReason} />
    </div>
  );
}
