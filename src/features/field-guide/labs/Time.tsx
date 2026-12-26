import { Check, RotateCcw, Shuffle } from 'lucide-react';
import { useState } from 'react';
import { createRandom } from '../../../core/activityKit/random.ts';
import type { Band } from '../../../core/bands.ts';
import { t, type SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { useSpeakControl } from '../useSpeakControl.ts';
import type { LabProps } from './Lab.tsx';
import { LabFrame } from './LabFrame.tsx';
import { strings } from './strings.ts';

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
const GOAL_TEMPLATES: Readonly<Record<Band, readonly GoalTemplate[]>> = {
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

/** Build a seeded order of clock challenges for a band, with valid starting times. */
export function buildClockGoals(band: Band, seed: number): readonly ClockGoal[] {
  const random = createRandom(seed);
  const templates = random.shuffle(GOAL_TEMPLATES[band]);
  return templates.map((template) => {
    const start = random.pick(template.starts);
    return { start, target: template.target, prompt: template.prompt };
  });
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

function Face({ quarters }: { quarters: number }) {
  return (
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
        transform={`rotate(${quarters * 7.5})`}
        d='M0 0V-52'
        strokeWidth='10'
        stroke='var(--wk-color-primary-base)'
        strokeLinecap='round'
      />
      <path
        transform={`rotate(${quarters * 90})`}
        d='M0 8V-68'
        strokeWidth='5'
        stroke='var(--wk-color-danger)'
        strokeLinecap='round'
      />
      <circle r='7' fill='var(--wk-color-text)' />
      <circle r='3' fill='var(--wk-color-surface)' />
    </svg>
  );
}

export function Time(props: LabProps) {
  const sayControl = useSpeakControl(props.speakLabel, props.muted);
  const [round, setRound] = useState(() => {
    const goals = buildClockGoals(props.band, props.seed);
    return { seed: props.seed, goals, index: 0 };
  });
  const current = round.goals[round.index] ?? round.goals[0];
  if (!current) throw new Error(`Missing clock goals for ${props.band}.`);
  const { start, target, prompt } = current;
  const [time, setTime] = useState<number>(start);
  const matched = time === target;
  const count = props.band === 'band-3-5' ? 1 : props.band === 'band-6-8' ? 2 : 4;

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
    <LabFrame {...props} finished={matched} prompt={matched ? strings.clockMatch : prompt}>
      <div className='wk-lab-pair'>
        <div className='wk-lab-stack'>
          <Face quarters={time} />
          <output className='wk-lab-readout'>
            {clockTime(time)}
            {matched && <Check aria-hidden />}
          </output>
        </div>
        <div className='wk-lab-stack'>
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
