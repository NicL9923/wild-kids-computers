import { Check, RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useCarry } from '../../activityShell/carry/useCarry.ts';
import type { SfxName } from '../../audio/sfx/sfxNames.ts';
import { Button } from '../../components/ui/Button.tsx';
import type { Band } from '../../core/bands.ts';
import type { DoIt, DoItLesson } from '../../core/curriculum/catalog/index.ts';
import { choiceOrder } from '../../core/curriculum/checks.ts';
import { t, type SpokenHandle } from '../../core/strings/defineStrings.ts';
import { CatalogIcon } from './CatalogIcon.tsx';
import { strings } from './strings.ts';
import { useGuideCarryKit } from './useGuideCarryKit.ts';
import type { SpeakControlProps } from './useSpeakControl.ts';
import './doIt.css';

interface DoItStepProps {
  readonly lesson: DoItLesson;
  readonly band: Band;
  readonly seed: number;
  readonly misses: number;
  readonly lastWrongReason?: SpokenHandle | null;
  readonly speak: (handle: SpokenHandle) => void;
  readonly speakLabel: (handle: SpokenHandle) => void;
  readonly play: (name: SfxName) => void;
  readonly sayControl: (handle: SpokenHandle) => SpeakControlProps;
  readonly onWrong: (reason?: SpokenHandle) => void;
  readonly onComplete: () => void;
  readonly checkpoint?: (() => boolean) | undefined;
}

export function unsolvedOrder(lessonId: string, seed: number, count: number): number[] {
  const order = choiceOrder(lessonId, seed, count);
  if (count >= 2 && order.every((value, index) => value === index)) {
    return [order[1] ?? 1, order[0] ?? 0, ...order.slice(2)];
  }
  return order;
}

export function DoItStep(props: DoItStepProps) {
  const { doIt } = props.lesson;
  switch (doIt.kind) {
    case 'place':
      return <PlaceStep {...props} doIt={doIt} />;
    case 'order':
      return <OrderStep {...props} doIt={doIt} />;
    case 'split':
      return <SplitStep {...props} doIt={doIt} />;
  }
}

function ClueOutput({
  demo,
  because,
  misses,
  lastWrongReason,
}: {
  readonly demo: SpokenHandle;
  readonly because: SpokenHandle;
  readonly misses: number;
  readonly lastWrongReason?: SpokenHandle | null | undefined;
}) {
  return (
    <output className='fg-clue'>
      {misses === 1 && (
        <>
          <span>{t(strings.retry)}</span> <span>{t(lastWrongReason ?? demo)}</span>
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

function PlaceStep({
  lesson,
  doIt,
  band,
  seed,
  misses,
  lastWrongReason,
  speak,
  speakLabel,
  play,
  sayControl,
  onWrong,
  onComplete,
  checkpoint,
}: DoItStepProps & { readonly doIt: Extract<DoIt, { kind: 'place' }> }) {
  const kit = useGuideCarryKit({ speak, speakLabel, play, checkpoint });
  const [placed, setPlaced] = useState<Readonly<Record<string, string>>>({});
  const orderedItems = useMemo(
    () =>
      choiceOrder(lesson.id, seed, doIt.items.length).flatMap((index) => {
        const item = doIt.items[index];
        return item ? [item] : [];
      }),
    [lesson.id, seed, doIt.items],
  );
  const trayItems = orderedItems.filter((item) => placed[item.id] === undefined);

  const itemsInTarget = (targetId: string) => orderedItems.filter((item) => placed[item.id] === targetId);
  const hasRoom = (targetId: string) => {
    const target = doIt.targets.find((entry) => entry.id === targetId);
    return target !== undefined && itemsInTarget(targetId).length < target.capacity;
  };

  const carry = useCarry<string, string>(kit, {
    kind: 'targets',
    // Every open target looks equally available so the highlight never gives away the match.
    accepts: (_itemId, targetId) => hasRoom(targetId),
    onDrop: (itemId, targetId) => {
      const item = doIt.items.find((entry) => entry.id === itemId);
      if (!item || !hasRoom(targetId)) return;
      if (!item.fits.includes(targetId)) {
        play('nudge');
        onWrong(item.whyWrong);
        return;
      }
      const next = { ...placed, [itemId]: targetId };
      setPlaced(next);
      if (Object.keys(next).length === doIt.items.length) onComplete();
    },
    onMiss: () => {
      play('nudge');
      onWrong();
    },
  });

  // After the second miss, light up the carried (or next unplaced) item and a fitting open target.
  const hintActive = misses >= 2;
  const carriedItem = carry.carried !== null ? doIt.items.find((entry) => entry.id === carry.carried) : undefined;
  const hintItem = hintActive ? (carriedItem ?? trayItems[0]) : undefined;
  const hintTargetId = hintItem?.fits.find((targetId) => hasRoom(targetId));

  const hideTextForYoungest = band === 'band-3-5';

  return (
    <div className='fg-doit' data-doit-kind='place'>
      <div className='fg-doit-targets' data-count={doIt.targets.length}>
        {doIt.targets.map((target) => {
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
              {!hideTextForYoungest && <span className='fg-doit-target-label'>{t(target.label)}</span>}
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
              {!hideTextForYoungest && <span className='fg-doit-item-label'>{t(item.label)}</span>}
            </button>
          );
        })}
      </div>

      <ClueOutput demo={lesson.demo} because={lesson.because} misses={misses} lastWrongReason={lastWrongReason} />
    </div>
  );
}

function OrderStep({
  lesson,
  doIt,
  band,
  seed,
  misses,
  lastWrongReason,
  speak,
  speakLabel,
  play,
  sayControl,
  onWrong,
  onComplete,
  checkpoint,
}: DoItStepProps & { readonly doIt: Extract<DoIt, { kind: 'order' }> }) {
  const kit = useGuideCarryKit({ speak, speakLabel, play, checkpoint });
  const [slots, setSlots] = useState<readonly (string | null)[]>(() => doIt.items.map(() => null));
  const [checked, setChecked] = useState(false);

  const trayOrder = useMemo(
    () =>
      unsolvedOrder(lesson.id, seed, doIt.items.length).flatMap((index) => {
        const item = doIt.items[index];
        return item ? [item] : [];
      }),
    [lesson.id, seed, doIt.items],
  );

  const placedSet = new Set(slots.filter((entry): entry is string => entry !== null));
  const trayItems = trayOrder.filter((item) => !placedSet.has(item.id));
  const itemById = (id: string) => doIt.items.find((entry) => entry.id === id);

  const carry = useCarry<string, string>(kit, {
    kind: 'targets',
    accepts: () => true,
    onDrop: (itemId, targetId) => {
      const slotIndex = Number(targetId.replace('slot-', ''));
      if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= doIt.items.length) return;
      const fromIndex = slots.indexOf(itemId);
      const occupant = slots[slotIndex] ?? null;
      const next = [...slots];
      next[slotIndex] = itemId;
      if (fromIndex !== -1 && fromIndex !== slotIndex) next[fromIndex] = occupant;
      setSlots(next);
      setChecked(false);
      if (next.every((entry) => entry !== null)) {
        const right = next.every((entry, index) => entry === doIt.items[index]?.id);
        if (right) {
          onComplete();
        } else {
          setChecked(true);
          play('nudge');
          onWrong();
        }
      }
    },
    onMiss: () => {
      play('nudge');
      onWrong();
    },
  });

  // After the second miss, light up the first unsolved slot and the item that belongs in it.
  const hintActive = misses >= 2;
  const hintSlotIndex = hintActive ? doIt.items.findIndex((item, index) => slots[index] !== item.id) : -1;
  const hintItemId = hintSlotIndex >= 0 ? doIt.items[hintSlotIndex]?.id : undefined;

  const reset = () => {
    setSlots(doIt.items.map(() => null));
    setChecked(false);
  };

  const renderItem = (itemId: string) => {
    const item = itemById(itemId);
    if (!item) return null;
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
    <div className='fg-doit' data-doit-kind='order'>
      <div className='fg-doit-slots' data-count={doIt.items.length}>
        {slots.map((itemId, index) => {
          const isWrong = checked && itemId !== null && itemId !== doIt.items[index]?.id;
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
          <Button className='fg-doit-reset' {...sayControl(strings.putBack)} onClick={reset}>
            <RotateCcw className='wk-lucide' aria-hidden='true' />
            {t(strings.putBack)}
          </Button>
        )}
      </div>

      <ClueOutput demo={lesson.demo} because={lesson.because} misses={misses} lastWrongReason={lastWrongReason} />
    </div>
  );
}

function SplitStep({
  lesson,
  doIt,
  misses,
  lastWrongReason,
  speak,
  speakLabel,
  play,
  sayControl,
  onWrong,
  onComplete,
  checkpoint,
}: DoItStepProps & { readonly doIt: Extract<DoIt, { kind: 'split' }> }) {
  const kit = useGuideCarryKit({ speak, speakLabel, play, checkpoint });
  const unitIds = useMemo(() => Array.from({ length: doIt.total }, (_, index) => `unit-${index}`), [doIt.total]);
  const [placed, setPlaced] = useState<Readonly<Record<string, string>>>({});
  const [checked, setChecked] = useState(false);

  const trayUnits = unitIds.filter((unitId) => placed[unitId] === undefined);
  const unitsIn = (targetId: string) => unitIds.filter((unitId) => placed[unitId] === targetId);

  const carry = useCarry<string, string>(kit, {
    kind: 'targets',
    accepts: () => true,
    onDrop: (unitId, targetId) => {
      if (!doIt.targets.some((target) => target.id === targetId)) return;
      const next = { ...placed, [unitId]: targetId };
      setPlaced(next);
      setChecked(false);
      if (Object.keys(next).length === doIt.total) {
        const right = doIt.targets.every(
          (target) => unitIds.filter((id) => next[id] === target.id).length === target.count,
        );
        if (right) {
          onComplete();
        } else {
          setChecked(true);
          play('nudge');
          onWrong();
        }
      }
    },
    onMiss: () => {
      play('nudge');
      onWrong();
    },
  });

  // After the second miss, light up a jar that still needs units and a unit to move into it.
  const hintActive = misses >= 2;
  const underTarget = hintActive ? doIt.targets.find((target) => unitsIn(target.id).length < target.count) : undefined;
  const overTarget = hintActive ? doIt.targets.find((target) => unitsIn(target.id).length > target.count) : undefined;
  const hintUnitId = hintActive ? (trayUnits[0] ?? (overTarget ? unitsIn(overTarget.id)[0] : undefined)) : undefined;

  const reset = () => {
    setPlaced({});
    setChecked(false);
  };

  const renderUnit = (unitId: string) => {
    const carryProps = carry.item(unitId);
    const speakProps = sayControl(doIt.itemLabel);
    return (
      <button
        key={unitId}
        type='button'
        className='fg-doit-unit'
        data-unit-id={unitId}
        data-hint={hintActive && unitId === hintUnitId}
        aria-label={t(doIt.itemLabel)}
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
        <CatalogIcon id={doIt.itemIcon} />
      </button>
    );
  };

  return (
    <div className='fg-doit' data-doit-kind='split'>
      <div className='fg-doit-jars' data-count={doIt.targets.length}>
        {doIt.targets.map((target) => {
          const inside = unitsIn(target.id);
          const off = checked && inside.length !== target.count;
          const legend = `${t(target.label)}: ${inside.length}`;
          return (
            <fieldset
              key={target.id}
              className='fg-doit-jar'
              data-target-id={target.id}
              data-wrong-count={off}
              data-hint={hintActive && target.id === underTarget?.id}
              {...carry.target(target.id)}
              {...sayControl(target.label)}
            >
              <legend className='wk-visually-hidden'>{legend}</legend>
              <div className='fg-doit-jar-head'>
                <span className='fg-doit-jar-art' aria-hidden='true'>
                  <CatalogIcon id={target.icon} />
                </span>
                <span className='fg-doit-jar-label'>{t(target.label)}</span>
                <span className='fg-doit-jar-count' data-count-value={inside.length}>
                  {inside.length}
                </span>
              </div>
              <div className='fg-doit-jar-units'>{inside.map((unitId) => renderUnit(unitId))}</div>
            </fieldset>
          );
        })}
      </div>

      <div className='fg-doit-tray fg-doit-tray-units'>
        {trayUnits.map((unitId) => renderUnit(unitId))}
        {Object.keys(placed).length > 0 && (
          <Button className='fg-doit-reset' {...sayControl(strings.putBack)} onClick={reset}>
            <RotateCcw className='wk-lucide' aria-hidden='true' />
            {t(strings.putBack)}
          </Button>
        )}
      </div>

      <ClueOutput demo={lesson.demo} because={lesson.because} misses={misses} lastWrongReason={lastWrongReason} />
    </div>
  );
}
