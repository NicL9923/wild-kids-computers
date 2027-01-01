import { useEffect, useState } from 'react';
import { FindEveryWayControls, useFindEveryWay } from '../../../../activityShell/deeper/index.ts';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { canonicalPairKey } from '../../../../core/activityKit/deeper/findEveryWay.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { numberHandle } from '../../../../core/strings/shared/index.ts';
import type { WaysToMakeTenLevel } from './level.ts';
import { strings } from './strings.ts';
import './waysToMakeTen.css';

const PLUS = '+';
const EQUALS = '=';
const BLANK = '?';

/**
 * All the ways to make ten: the child taps two number cards to build each pair that adds to the
 * target sum, collects every distinct pair, and decides when they are done. Checking early offers
 * a gentle hint ("Try starting with 4") without ever showing a count of what is left.
 */
export default function WaysToMakeTenActivity({ level, kit }: ActivityProps<WaysToMakeTenLevel>) {
  const [first, setFirst] = useState<number | null>(null);

  useEffect(() => {
    kit.setInstruction([strings.targetPrefix, numberHandle(level.target), strings.instruction], {
      shown: [strings.instruction],
    });
  }, [kit, level.target]);

  const ctrl = useFindEveryWay(kit, {
    expectedIds: level.expectedPairs.map((pair) => pair.key),
    hintFor: (missingKey) => {
      const pair = level.expectedPairs.find((p) => p.key === missingKey);
      return pair === undefined ? strings.tryStartingWith : [strings.tryStartingWith, numberHandle(pair.a)];
    },
    onInvalidSay: () => strings.notTargetSum,
  });

  const revealedPair =
    ctrl.state.revealedId === null ? null : (level.expectedPairs.find((p) => p.key === ctrl.state.revealedId) ?? null);

  function pickNumber(value: number, element: HTMLElement): void {
    if (ctrl.state.completed) return;
    if (first === null) {
      setFirst(value);
      kit.play('tap');
      return;
    }
    // Pressing the already-picked card again clears the pick unless doubling it makes the target
    // (for example, 5 + 5 = 10). The Clear pick button always clears any pick.
    if (first === value && value + value !== level.target) {
      setFirst(null);
      kit.play('tap');
      return;
    }
    const key = canonicalPairKey(first, value);
    ctrl.submitWay(key, element);
    setFirst(null);
  }

  return (
    <div className='wmt-stage' data-target={level.target}>
      <div className='wmt-equation-row'>
        <div className='wmt-equation' aria-live='polite'>
          <span className='wmt-slot' data-filled={first !== null} aria-label={t(strings.firstPickedLabel)}>
            {first === null ? BLANK : String(first)}
          </span>
          <span aria-hidden='true'>{PLUS}</span>
          <span className='wmt-slot' data-filled='false'>
            {BLANK}
          </span>
          <span aria-hidden='true'>{EQUALS}</span>
          <span className='wmt-target' data-target-value={level.target}>
            {String(level.target)}
          </span>
        </div>
        <button
          type='button'
          className='dp-btn dp-btn-secondary dp-btn-compact'
          data-cancel-pick='true'
          disabled={first === null || ctrl.state.completed}
          onClick={() => {
            setFirst(null);
            kit.play('tap');
          }}
        >
          {t(strings.cancelPick)}
        </button>
      </div>

      <section className='wmt-cards' aria-label={t(strings.pickNumbersLabel)}>
        {level.cards.map((value) => {
          const lit = revealedPair !== null && (revealedPair.a === value || revealedPair.b === value);
          return (
            <button
              key={value}
              type='button'
              className='wmt-card'
              data-number={value}
              data-lit={lit}
              aria-pressed={first === value}
              aria-label={t(numberHandle(value))}
              onPointerEnter={() => void kit.speakLabel(numberHandle(value))}
              onFocus={() => void kit.speakLabel(numberHandle(value))}
              onClick={(event) => pickNumber(value, event.currentTarget)}
            >
              {String(value)}
            </button>
          );
        })}
      </section>

      <FindEveryWayControls
        controller={ctrl}
        renderFound={(key) => {
          const [a = '', b = ''] = key.split('+');
          return `${a} + ${b} = ${String(level.target)}`;
        }}
      />
    </div>
  );
}
