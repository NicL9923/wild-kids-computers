import { Check, RotateCcw, Shuffle } from 'lucide-react';
import { useState } from 'react';
import { t } from '../../../core/strings/defineStrings.ts';
import { useSpeakControl } from '../useSpeakControl.ts';
import type { LabProps } from './Lab.tsx';
import { LabFrame } from './LabFrame.tsx';
import { strings } from './strings.ts';

// Count quarters from twelve so the short hand advances with the long one.
const goals = {
  'band-3-5': [
    [0, 4, strings.one],
    [4, 12, strings.three],
  ],
  'band-6-8': [
    [0, 2, strings.twelveHalf],
    [2, 4, strings.one],
    [12, 14, strings.threeHalf],
  ],
  'band-9-12': [
    [45, 47, strings.noonTo],
    [47, 1, strings.noonQuarter],
    [16, 17, strings.fourQuarter],
    [18, 19, strings.fiveTo],
    [1, 10, strings.twoHalf],
  ],
} as const;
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
  const challenges = goals[props.band];
  const sayControl = useSpeakControl(props.speakLabel, props.muted);
  const [index, setIndex] = useState(0);
  const [start, target, prompt] = challenges[index] ?? challenges[0];
  const [time, setTime] = useState<number>(start);
  const matched = time === target;
  const count = props.band === 'band-3-5' ? 1 : props.band === 'band-6-8' ? 2 : 4;

  function next() {
    if (props.checkpoint?.()) return;
    const i = (index + 1) % challenges.length;
    setIndex(i);
    setTime((challenges[i] ?? challenges[0])[0]);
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
