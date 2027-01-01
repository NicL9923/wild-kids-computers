import { Check, RotateCcw, Shuffle } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { useCarry, type Point } from '../../../activityShell/carry/useCarry.ts';
import { createRandom } from '../../../core/activityKit/random.ts';
import { visualBand, type Band, type VisualBand } from '../../../core/bands.ts';
import { t, type SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { useGuideCarryKit, type GuideCarryKit } from '../useGuideCarryKit.ts';
import { useSpeakControl } from '../useSpeakControl.ts';
import type { LabProps } from './Lab.tsx';
import { LabFrame } from './LabFrame.tsx';
import { strings } from './strings.ts';

export type ClockHand = 'hour' | 'minute';

export interface ClockGoal {
  readonly start: number;
  readonly target: number;
  readonly prompt: SpokenHandle;
}

interface GoalTemplate {
  /** Valid starting quarters. Never equal to target and never already showing the hand the prompt asks to move. */
  readonly starts: readonly number[];
  readonly target: number;
  readonly prompt: SpokenHandle;
}

// Count quarters from twelve so the short hand advances with the long one.
const GOAL_TEMPLATES: Readonly<Record<VisualBand, readonly GoalTemplate[]>> = {
  'band-3-5': [
    { starts: [0, 44, 40], target: 4, prompt: strings.oneHour },
    { starts: [4, 0, 44], target: 8, prompt: strings.twoHour },
    { starts: [4, 8, 0], target: 12, prompt: strings.threeHour },
    { starts: [8, 12, 4], target: 16, prompt: strings.fourHour },
    { starts: [12, 16, 8], target: 20, prompt: strings.fiveHour },
    { starts: [16, 20, 12], target: 24, prompt: strings.sixHour },
  ],
  'band-6-8': [
    { starts: [0, 44, 4], target: 2, prompt: strings.twelveHalf },
    { starts: [2, 46, 6], target: 4, prompt: strings.one },
    { starts: [12, 8, 16], target: 14, prompt: strings.threeHalf },
    { starts: [14, 10, 18], target: 16, prompt: strings.fourOClock },
    { starts: [16, 12, 20], target: 18, prompt: strings.fourHalf },
    { starts: [24, 20, 28], target: 26, prompt: strings.sixHalf },
  ],
  'band-9-12': [
    { starts: [45, 44, 46], target: 47, prompt: strings.noonTo },
    { starts: [47, 46, 0], target: 1, prompt: strings.noonQuarter },
    { starts: [16, 15, 18], target: 17, prompt: strings.fourQuarter },
    { starts: [18, 17, 20], target: 19, prompt: strings.fiveTo },
    { starts: [1, 4, 8], target: 10, prompt: strings.twoHalf },
    { starts: [28, 26, 30], target: 29, prompt: strings.sevenQuarter },
    { starts: [34, 32, 36], target: 35, prompt: strings.nineTo },
    { starts: [24, 22, 26], target: 25, prompt: strings.sixQuarter },
  ],
};

const STEP_KEYS: Readonly<Record<string, number>> = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 };

/** Build a seeded order of clock challenges for a band, with valid starting times. */
export function buildClockGoals(band: Band, seed: number): readonly ClockGoal[] {
  const random = createRandom(seed);
  const templates = random.shuffle(GOAL_TEMPLATES[visualBand(band)]);
  return templates.map((template) => {
    const start = random.pick(template.starts);
    return { start, target: template.target, prompt: template.prompt };
  });
}

/**
 * Compute the next clock time (in quarter-hours, 0..47) when turning a hand to `angle` degrees
 * clockwise from 12. Geared so turning the long hand across 12 advances or retreats the hour.
 */
export function turnClockHand(
  current: number,
  hand: ClockHand,
  angle: number,
  prevAngle: number | null,
  stepQuarters: 1 | 2 | 4,
): number {
  const normAngle = ((angle % 360) + 360) % 360;
  if (stepQuarters === 4 || hand === 'hour') {
    const minuteQuarters = stepQuarters === 4 ? 0 : current % 4;
    const hourOffset = minuteQuarters * 7.5;
    const hour = ((Math.round((normAngle - hourOffset) / 30) % 12) + 12) % 12;
    return hour * 4 + minuteQuarters;
  }
  const prevMinQ = current % 4;
  const stepDeg = stepQuarters * 90;
  const nextMinQ = (((Math.round(normAngle / stepDeg) * stepQuarters) % 4) + 4) % 4;
  if (prevAngle === null) {
    return Math.floor(current / 4) * 4 + nextMinQ;
  }
  if (nextMinQ === prevMinQ) return current;
  let delta = nextMinQ - prevMinQ;
  if (stepQuarters === 1) {
    if (delta > 2) delta -= 4;
    else if (delta < -2) delta += 4;
  } else {
    // Half-hour steps: shortest signed angular turn picks clockwise (+2) vs counter-clockwise (-2).
    const normPrev = ((prevAngle % 360) + 360) % 360;
    const signedDiff = ((normAngle - normPrev + 540) % 360) - 180;
    delta = signedDiff >= 0 ? 2 : -2;
  }
  return (((current + delta) % 48) + 48) % 48;
}

const adjustments = [
  { amount: 4, label: strings.hour },
  { amount: 2, label: strings.half },
  { amount: 1, label: strings.quarter },
  { amount: -1, label: strings.back },
];

function clockTime(quarters: number) {
  return `${Math.floor(quarters / 4) || 12}:${String((quarters % 4) * 15).padStart(2, '0')}`;
}

function pointAngle(point: Point, rect: DOMRect): number {
  if (rect.width === 0 || rect.height === 0) return 0;
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const rad = Math.atan2(point.y - cy, point.x - cx);
  return ((rad * 180) / Math.PI + 90 + 360) % 360;
}

function knobPosition(angleDeg: number, radius: number): { left: string; top: string } {
  const rad = (angleDeg * Math.PI) / 180;
  const x = 50 + (radius / 240) * 100 * Math.sin(rad);
  const y = 50 - (radius / 240) * 100 * Math.cos(rad);
  return { left: `${String(x)}%`, top: `${String(y)}%` };
}

function HandControl({
  hand,
  angle,
  radius,
  label,
  stepQuarters,
  quarters,
  timeRef,
  dialRef,
  carryKit,
  muted,
  active,
  onActivate,
  onSetTime,
}: {
  hand: ClockHand;
  angle: number;
  radius: number;
  label: SpokenHandle;
  stepQuarters: 1 | 2 | 4;
  quarters: number;
  timeRef: RefObject<number>;
  dialRef: RefObject<HTMLDivElement | null>;
  carryKit: GuideCarryKit;
  muted: boolean;
  active: boolean;
  onActivate: (hand: ClockHand) => void;
  onSetTime: (next: number) => void;
}) {
  const sayControl = useSpeakControl(carryKit.speakLabel, muted);
  const prevAngleRef = useRef<number | null>(null);
  const minuteOffset = quarters % 4;
  const min = hand === 'hour' ? (stepQuarters === 4 ? 0 : minuteOffset) : 0;
  const max = hand === 'hour' ? (stepQuarters === 4 ? 44 : 44 + minuteOffset) : 48 - stepQuarters;
  const step = hand === 'hour' ? 4 : stepQuarters;

  const carry = useCarry<ClockHand>(carryKit, {
    kind: 'axis',
    axis: 'x',
    track: dialRef,
    min,
    max,
    step,
    value: () => timeRef.current,
    valueAt: (point, rect) => {
      const nextAngle = pointAngle(point, rect);
      const next = turnClockHand(timeRef.current, hand, nextAngle, prevAngleRef.current, stepQuarters);
      prevAngleRef.current = nextAngle;
      return next;
    },
    onChange: (_id, next) => {
      timeRef.current = next;
      onSetTime(next);
    },
    onDrop: () => {
      prevAngleRef.current = null;
    },
  });

  useEffect(() => {
    if (carry.carried === null) prevAngleRef.current = null;
  }, [carry.carried]);

  const item = carry.item(hand);
  const speech = sayControl(label);
  const pos = knobPosition(angle, radius);
  const carried = carry.carried === hand;

  return (
    <button
      type='button'
      className='wk-lab-hand-btn'
      data-hand={hand}
      data-active-hand={String(active)}
      aria-label={[t(label), clockTime(quarters)].join(' ')}
      {...item}
      {...speech}
      style={{ ...item.style, left: pos.left, top: pos.top }}
      onPointerDown={(event) => {
        onActivate(hand);
        item.onPointerDown(event);
      }}
      onFocus={(event) => {
        onActivate(hand);
        speech.onFocus(event);
      }}
      onBlur={(event) => {
        item.onBlur();
        speech.onBlur(event);
      }}
      onKeyDown={(event: KeyboardEvent<HTMLButtonElement>) => {
        item.onKeyDown(event);
        const delta = STEP_KEYS[event.key];
        if (event.defaultPrevented || carried || delta === undefined) return;
        event.preventDefault();
        onActivate(hand);
        const next = (((timeRef.current + delta * step) % 48) + 48) % 48;
        timeRef.current = next;
        onSetTime(next);
      }}
    >
      <span className='wk-lab-hand-knob' data-hand={hand} aria-hidden='true' />
    </button>
  );
}

function Face({
  quarters,
  band,
  carryKit,
  muted,
  activeHand,
  onSelectHand,
  onSetTime,
}: {
  quarters: number;
  band: Band;
  carryKit: GuideCarryKit;
  muted: boolean;
  activeHand: ClockHand;
  onSelectHand: (hand: ClockHand) => void;
  onSetTime: (next: number) => void;
}) {
  const dialRef = useRef<HTMLDivElement | null>(null);
  const timeRef = useRef(quarters);
  useLayoutEffect(() => {
    timeRef.current = quarters;
  }, [quarters]);

  const stepQuarters: 1 | 2 | 4 = band === 'band-3-5' ? 4 : band === 'band-6-8' ? 2 : 1;
  const canTurnMinute = stepQuarters < 4;
  const hourAngle = quarters * 7.5;
  const minuteAngle = quarters * 90;

  return (
    <div ref={dialRef} className='wk-lab-clock-wrap'>
      <svg
        className='wk-lab-clock'
        viewBox='-120 -120 240 240'
        role='img'
        aria-label={[t(strings.clock), clockTime(quarters)].join(' ')}
      >
        <circle r='116' fill='var(--wk-color-surface)' stroke='var(--wk-color-primary-base)' strokeWidth='7' />
        <circle
          r='105'
          fill='none'
          stroke='var(--wk-color-accent)'
          strokeWidth='13'
          pathLength='4'
          strokeDasharray={`${quarters % 4} 4`}
          transform='rotate(-90)'
        />
        {Array.from({ length: 60 }, (_, i) => (
          <path
            key={i}
            transform={`rotate(${i * 6})`}
            d={i % 5 === 0 ? 'M0 -108v9' : 'M0 -108v4'}
            stroke='var(--wk-color-text)'
            strokeWidth={i % 5 === 0 ? 3 : 1}
          />
        ))}
        {Array.from({ length: 12 }, (_, i) => (
          <text
            key={i}
            x={82 * Math.sin((i * Math.PI) / 6)}
            y={82 * -Math.cos((i * Math.PI) / 6) + 6}
            fontSize='18'
            textAnchor='middle'
            fill='var(--wk-color-text)'
          >
            {i || 12}
          </text>
        ))}
        <path
          transform={`rotate(${hourAngle})`}
          d='M0 0V-48'
          strokeWidth='10'
          stroke='var(--wk-color-primary-base)'
          strokeLinecap='round'
        />
        <path
          transform={`rotate(${minuteAngle})`}
          d='M0 8V-72'
          strokeWidth='5'
          stroke='var(--wk-color-danger)'
          strokeLinecap='round'
        />
        <circle r='7' fill='var(--wk-color-text)' />
        <circle r='3' fill='var(--wk-color-surface)' />
      </svg>
      <HandControl
        hand='hour'
        angle={hourAngle}
        radius={48}
        label={strings.shortHand}
        stepQuarters={stepQuarters}
        quarters={quarters}
        timeRef={timeRef}
        dialRef={dialRef}
        carryKit={carryKit}
        muted={muted}
        active={!canTurnMinute || activeHand === 'hour'}
        onActivate={onSelectHand}
        onSetTime={onSetTime}
      />
      {canTurnMinute && (
        <HandControl
          hand='minute'
          angle={minuteAngle}
          radius={70}
          label={strings.longHand}
          stepQuarters={stepQuarters}
          quarters={quarters}
          timeRef={timeRef}
          dialRef={dialRef}
          carryKit={carryKit}
          muted={muted}
          active={activeHand === 'minute'}
          onActivate={onSelectHand}
          onSetTime={onSetTime}
        />
      )}
    </div>
  );
}

export function Time(props: LabProps) {
  const sayControl = useSpeakControl(props.speakLabel, props.muted);
  const carryKit = useGuideCarryKit({
    speak: props.speak,
    speakLabel: props.speakLabel,
    play: props.play,
  });
  const [round, setRound] = useState(() => {
    const goals = buildClockGoals(props.band, props.seed);
    return { seed: props.seed, goals, index: 0 };
  });
  const current = round.goals[round.index] ?? round.goals[0];
  if (!current) throw new Error(`Missing clock goals for ${props.band}.`);
  const { start, target, prompt } = current;
  const [time, setTime] = useState<number>(start);
  const [activeHand, setActiveHand] = useState<ClockHand>('hour');
  const matched = time === target;
  const count = props.band === 'band-3-5' ? 1 : props.band === 'band-6-8' ? 2 : 4;
  const canTurnMinute = props.band !== 'band-3-5';

  function next() {
    if (props.checkpoint?.()) return;
    let nextSeed = round.seed;
    let nextGoals = round.goals;
    let nextIndex = round.index + 1;
    if (nextIndex >= nextGoals.length) {
      nextSeed = (nextSeed + 1) >>> 0;
      nextGoals = buildClockGoals(props.band, nextSeed);
      // Avoid repeating the same target back to back when starting a new shuffled cycle.
      if (nextGoals[0]?.target === target && nextGoals.length > 1) {
        const [first, second, ...rest] = nextGoals;
        if (first && second) nextGoals = [second, first, ...rest];
      }
      nextIndex = 0;
    }
    const upcoming = nextGoals[nextIndex];
    if (!upcoming) return;
    setRound({ seed: nextSeed, goals: nextGoals, index: nextIndex });
    setTime(upcoming.start);
  }

  return (
    <LabFrame {...props} finished={matched} running={carryKit.held} prompt={matched ? strings.clockMatch : prompt}>
      <div className='wk-lab-pair'>
        <div className='wk-lab-stack'>
          <Face
            quarters={time}
            band={props.band}
            carryKit={carryKit}
            muted={props.muted}
            activeHand={activeHand}
            onSelectHand={setActiveHand}
            onSetTime={setTime}
          />
          <output className='wk-lab-readout'>
            {clockTime(time)}
            {matched && <Check aria-hidden />}
          </output>
        </div>
        <div className='wk-lab-stack'>
          {canTurnMinute && (
            <div className='wk-lab-row wk-lab-hand-picker'>
              {(
                [
                  { hand: 'hour', label: strings.shortHand },
                  { hand: 'minute', label: strings.longHand },
                ] as const
              ).map(({ hand, label }) => (
                <button
                  key={hand}
                  type='button'
                  className='wk-lab-hand-choice'
                  data-hand-choice={hand}
                  aria-pressed={activeHand === hand}
                  {...sayControl(label)}
                  onClick={() => setActiveHand(hand)}
                >
                  <span className='wk-lab-hand-swatch' data-hand={hand} aria-hidden='true' />
                  {t(label)}
                </button>
              ))}
            </div>
          )}
          <div className='wk-lab-row'>
            {adjustments.slice(0, count).map(({ amount, label }) => (
              <button
                type='button'
                key={amount}
                {...sayControl(label)}
                onClick={() => setTime((time + amount + 48) % 48)}
              >
                <svg viewBox='0 0 36 36' aria-hidden>
                  <circle cx='18' cy='18' r='14' stroke='var(--wk-color-border)' strokeWidth='2' fill='none' />
                  <circle
                    cx='18'
                    cy='18'
                    r='8'
                    stroke='currentColor'
                    strokeWidth='16'
                    fill='none'
                    pathLength='4'
                    strokeDasharray={`${Math.abs(amount)} 4`}
                    transform={amount < 0 ? 'rotate(180 18 18)' : 'rotate(-90 18 18)'}
                  />
                </svg>
                {t(label)}
              </button>
            ))}
          </div>
          <div className='wk-lab-row'>
            <button
              type='button'
              {...sayControl(strings.reset)}
              onClick={() => setTime(start)}
              disabled={time === start}
            >
              <RotateCcw aria-hidden />
              {t(strings.reset)}
            </button>
            <button type='button' className='wk-lab-main' {...sayControl(strings.nextTime)} onClick={next}>
              <Shuffle aria-hidden />
              {t(strings.nextTime)}
            </button>
          </div>
        </div>
      </div>
    </LabFrame>
  );
}
