import { useEffect, useState } from 'react';
import { useCarry } from '../../../../activityShell/carry/useCarry.ts';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { feedback, numberHandle } from '../../../../core/strings/shared/index.ts';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { ANSWER_PAUSE_MS, TRIES_BEFORE_HINT } from '../../choice/rules.ts';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import { numberItems } from '../../math/numberItems.ts';
import type { TensAndOnesLevel } from './level.ts';
import { strings } from './strings.ts';
import './tensAndOnes.css';

type BlockKind = 'ten' | 'one';
type MatZone = 'tens' | 'ones';

const MAX_TENS = 9;
const MAX_ONES = 19;

/** A single ten-stick drawn as ten stacked unit blocks. */
function TenStick({ decorative = false }: { decorative?: boolean }) {
  return (
    <svg
      viewBox='0 0 24 120'
      className='to-stick-svg'
      aria-hidden='true'
      focusable='false'
      data-decorative={decorative}
    >
      {Array.from({ length: 10 }, (_, index) => (
        <rect key={index} x='2' y={2 + index * 11.6} width='20' height='10' rx='2' className='to-stick-unit' />
      ))}
    </svg>
  );
}

/** A single unit cube dot. */
function OneDot() {
  return (
    <svg viewBox='0 0 28 28' className='to-dot-svg' aria-hidden='true' focusable='false'>
      <rect x='3' y='3' width='22' height='22' rx='5' className='to-dot-unit' />
    </svg>
  );
}

function speakTensOnes(tens: number, ones: number): SpokenHandle[] {
  const parts: SpokenHandle[] = [numberHandle(tens), tens === 1 ? strings.tenWord : strings.tensWord];
  if (ones > 0) parts.push(numberHandle(ones), ones === 1 ? strings.oneWord : strings.onesWord);
  return parts;
}

function BuildRound({ level, kit }: { level: TensAndOnesLevel; kit: ActivityProps<TensAndOnesLevel>['kit'] }) {
  const [tens, setTens] = useState(0);
  const [ones, setOnes] = useState(0);
  const [tries, setTries] = useState(0);
  const [done, setDone] = useState(false);

  const total = tens * 10 + ones;
  const canTrade = ones >= 10 && tens < MAX_TENS;

  useEffect(() => {
    kit.setInstruction([strings.makeNumber, numberHandle(level.target)]);
  }, [kit, level.target]);

  function addBlock(kind: BlockKind): void {
    if (done) return;
    if (kind === 'ten' && tens < MAX_TENS) {
      const next = tens + 1;
      setTens(next);
      kit.play('put-down');
      const nextTotal = next * 10 + ones;
      void kit.speakSequence(nextTotal <= 100 ? [numberHandle(nextTotal)] : speakTensOnes(next, ones));
    } else if (kind === 'one' && ones < MAX_ONES) {
      const next = ones + 1;
      setOnes(next);
      kit.play('put-down');
      const nextTotal = tens * 10 + next;
      void kit.speakSequence(nextTotal <= 100 ? [numberHandle(nextTotal)] : speakTensOnes(tens, next));
    }
  }

  function removeBlock(kind: BlockKind): void {
    if (done) return;
    if (kind === 'ten' && tens > 0) {
      setTens(tens - 1);
      kit.play('tap');
    } else if (kind === 'one' && ones > 0) {
      setOnes(ones - 1);
      kit.play('tap');
    }
  }

  function trade(): void {
    if (done || !canTrade) return;
    setTens(tens + 1);
    setOnes(ones - 10);
    kit.play('pop');
    void kit.speakSequence(speakTensOnes(tens + 1, ones - 10));
  }

  function check(element: HTMLElement): void {
    if (done) return;
    if (total === level.target && ones < 10) {
      setDone(true);
      kit.feedback.correct({ at: element });
      void kit.speakSequence([...speakTensOnes(tens, ones), strings.equalsWord, numberHandle(level.target)]);
      kit.scope.setTimeout(() => kit.roundComplete(), ANSWER_PAUSE_MS);
      return;
    }
    if (total === level.target && ones >= 10) {
      void kit.speak(strings.tradeInstruction);
      return;
    }
    const nextTries = tries + 1;
    setTries(nextTries);
    kit.feedback.wrong({ at: element });
    if (nextTries === TRIES_BEFORE_HINT) {
      kit.hint();
      void kit.speakSequence([strings.makeNumber, numberHandle(level.target)]);
    } else {
      const spokenTotal = total <= 100 ? [numberHandle(total)] : speakTensOnes(tens, ones);
      void kit.speakSequence([...spokenTotal, feedback.tryAnother]);
    }
  }

  const carry = useCarry<BlockKind, MatZone>(kit, {
    kind: 'targets',
    accepts: (item, place) => (item === 'ten' && place === 'tens') || (item === 'one' && place === 'ones'),
    onDrop: (item) => addBlock(item),
  });

  const hintTen = !done && tries >= TRIES_BEFORE_HINT && tens < level.tens;
  const hintOne = !done && tries >= TRIES_BEFORE_HINT && tens === level.tens && ones < level.ones;

  return (
    <div className='to-stage' data-mode='build'>
      <div className='to-header'>
        <button
          type='button'
          className='to-goal-card'
          onClick={() => void kit.speakSequence([strings.makeNumber, numberHandle(level.target)])}
        >
          <span className='to-goal-number' data-target={level.target}>
            {t(numberHandle(level.target))}
          </span>
        </button>
        <div className='to-total-readout' data-total={total} aria-live='polite'>
          <span className='to-total-eq'>{total <= 100 ? t(numberHandle(total)) : String(total)}</span>
        </div>
      </div>

      <div className='to-workspace'>
        <fieldset className='to-tray' aria-label={t(strings.trayLabel)}>
          <button
            type='button'
            className='to-supply'
            data-supply='ten'
            data-hint={hintTen}
            aria-label={t(strings.addTen)}
            disabled={done || tens >= MAX_TENS}
            {...carry.item('ten')}
          >
            <TenStick decorative />
            <span className='to-supply-label'>{t(strings.addTen)}</span>
          </button>
          <button
            type='button'
            className='to-supply'
            data-supply='one'
            data-hint={hintOne}
            aria-label={t(strings.addOne)}
            disabled={done || ones >= MAX_ONES}
            {...carry.item('one')}
          >
            <OneDot />
            <span className='to-supply-label'>{t(strings.addOne)}</span>
          </button>
        </fieldset>

        <fieldset className='to-mat' aria-label={t(strings.matLabel)}>
          <div className='to-column' data-zone='tens' {...carry.target('tens')}>
            <div className='to-col-head'>
              <span className='to-col-title'>
                {t(strings.tensLabel)} <strong data-tens={tens}>{t(numberHandle(tens))}</strong>
              </span>
              {tens > 0 && (
                <button
                  type='button'
                  className='to-remove-btn'
                  data-remove='ten'
                  aria-label={t(strings.removeTen)}
                  disabled={done}
                  onClick={() => removeBlock('ten')}
                >
                  {t(strings.minusSymbol)}
                </button>
              )}
            </div>
            <div className='to-blocks to-sticks'>
              {Array.from({ length: tens }, (_, index) => (
                <span key={index} className='to-placed-block to-static'>
                  <TenStick />
                </span>
              ))}
            </div>
          </div>

          <div className='to-column' data-zone='ones' {...carry.target('ones')}>
            <div className='to-col-head'>
              <span className='to-col-title'>
                {t(strings.onesLabel)} <strong data-ones={ones}>{t(numberHandle(ones))}</strong>
              </span>
              {ones > 0 && (
                <button
                  type='button'
                  className='to-remove-btn'
                  data-remove='one'
                  aria-label={t(strings.removeOne)}
                  disabled={done}
                  onClick={() => removeBlock('one')}
                >
                  {t(strings.minusSymbol)}
                </button>
              )}
            </div>
            <div className='to-blocks to-dots'>
              {Array.from({ length: ones }, (_, index) => (
                <span key={index} className='to-placed-block to-static'>
                  <OneDot />
                </span>
              ))}
            </div>
          </div>
        </fieldset>
      </div>

      <div className='to-actions'>
        {canTrade && (
          <button type='button' className='to-action-btn to-trade-btn' data-action='trade' onClick={trade}>
            {t(strings.tradeButton)}
          </button>
        )}
        <button
          type='button'
          className='to-action-btn to-check-btn'
          data-action='check'
          disabled={done}
          onClick={(event) => check(event.currentTarget)}
        >
          {t(strings.checkButton)}
        </button>
      </div>
    </div>
  );
}

function ReadOrTradeRound({ level, kit }: { level: TensAndOnesLevel; kit: ActivityProps<TensAndOnesLevel>['kit'] }) {
  const isTrade = level.mode === 'trade';
  const [traded, setTraded] = useState(!isTrade);
  const shownTens = traded ? level.tens : level.startTens;
  const shownOnes = traded ? level.ones : level.startOnes;

  const prompt =
    isTrade && !traded
      ? level.ask === 'tens'
        ? strings.tradeThenTens
        : strings.tradeThenTotal
      : level.ask === 'tens'
        ? strings.howManyTens
        : level.ask === 'total'
          ? strings.whatNumber
          : strings.howManyOnes;

  const explainLine: SpokenHandle[] = [
    ...speakTensOnes(level.tens, level.ones),
    strings.equalsWord,
    numberHandle(level.target),
  ];

  const round = useChoiceRound(kit, {
    choices: level.choices.length,
    answer: level.answer,
    onRight: [...explainLine],
    onWrong: (choice) => [numberHandle(choice)],
    explain: [explainLine],
  });

  useEffect(() => {
    // Once traded, update Replay silently so it no longer asks to press the removed Trade button.
    kit.setInstruction(prompt, isTrade && traded ? { speak: false } : undefined);
  }, [kit, prompt, isTrade, traded]);

  function handleTrade(): void {
    if (traded) return;
    setTraded(true);
    kit.play('pop');
  }

  const showCounts = (isTrade && !traded) || round.answered || round.hinted || round.explaining !== null;

  return (
    <div className='to-stage to-choice-stage' data-mode={level.mode}>
      <fieldset className='to-mat to-mat-display' aria-label={t(strings.matLabel)}>
        <div className='to-column' data-zone='tens'>
          <span className='to-col-title'>
            {t(strings.tensLabel)}
            {showCounts ? `: ${t(numberHandle(shownTens))}` : ''}
          </span>
          <div className='to-blocks to-sticks' data-tens={shownTens}>
            {Array.from({ length: shownTens }, (_, index) => (
              <span key={index} className='to-placed-block to-static'>
                <TenStick />
              </span>
            ))}
          </div>
        </div>
        <div className='to-column' data-zone='ones'>
          <span className='to-col-title'>
            {t(strings.onesLabel)}
            {showCounts ? `: ${t(numberHandle(shownOnes))}` : ''}
          </span>
          <div className='to-blocks to-dots' data-ones={shownOnes}>
            {Array.from({ length: shownOnes }, (_, index) => (
              <span key={index} className='to-placed-block to-static'>
                <OneDot />
              </span>
            ))}
          </div>
        </div>
      </fieldset>

      {!traded ? (
        <div className='to-actions'>
          <button type='button' className='to-action-btn to-trade-btn' data-action='trade' onClick={handleTrade}>
            {t(strings.tradeButton)}
          </button>
        </div>
      ) : (
        <ChoiceRow
          kind='number'
          label={t(strings.choicesLabel)}
          items={numberItems(level.choices)}
          round={round}
          kit={kit}
        />
      )}
    </div>
  );
}

export default function TensAndOnesActivity({ level, kit }: ActivityProps<TensAndOnesLevel>) {
  if (level.mode === 'build') return <BuildRound level={level} kit={kit} />;
  return <ReadOrTradeRound level={level} kit={kit} />;
}
