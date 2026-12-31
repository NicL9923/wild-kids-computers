import { Check, Hand, Pointer, Shuffle } from 'lucide-react';
import { useEffect, useEffectEvent, useState } from 'react';
import { useScope } from '../../../activityShell/useScope.ts';
import { isBandAtLeast, visualBand, type VisualBand } from '../../../core/bands.ts';
import { t } from '../../../core/strings/defineStrings.ts';
import { useSpeakControl } from '../useSpeakControl.ts';
import type { LabProps } from './Lab.tsx';
import { LabFrame } from './LabFrame.tsx';
import { strings } from './strings.ts';

const cues = {
  clap: strings.copyClap,
  pointLeft: strings.copyLeft,
  pointRight: strings.copyRight,
  pointUp: strings.copyUp,
};
type Move = keyof typeof cues;

/** An adapter reports only recognized gestures. The standard input is a row of buttons. */
export interface MotionInput {
  subscribe: (match: (move: Move) => void) => () => void;
}

const choices: Record<VisualBand, readonly Move[]> = {
  'band-3-5': ['clap', 'pointUp'],
  'band-6-8': ['pointLeft', 'clap', 'pointRight'],
  'band-9-12': ['pointLeft', 'clap', 'pointUp', 'pointRight'],
};

function Gesture({ move }: { move: Move }) {
  return move === 'clap' ? (
    <svg viewBox='0 0 48 36' aria-hidden>
      <Hand x='1' y='6' width='26' height='26' transform='rotate(25 14 19)' />
      <Hand x='21' y='6' width='26' height='26' transform='rotate(-25 34 19)' />
      <path d='M24 1v5M17 2l3 5M31 2l-3 5' stroke='currentColor' strokeWidth='2' strokeLinecap='round' />
    </svg>
  ) : (
    <Pointer aria-hidden style={{ rotate: move === 'pointUp' ? '0deg' : move === 'pointLeft' ? '-90deg' : '90deg' }} />
  );
}

function Guide({ move }: { move: Move }) {
  const clap = move === 'clap';
  const up = move === 'pointUp';
  return (
    <svg className='wk-lab-guide' viewBox='0 0 240 170' role='img' aria-label={t(strings[move])}>
      <circle cx='120' cy='92' r='74' fill='var(--wk-color-meadow-sky)' />
      <g transform={move === 'pointLeft' ? 'translate(240 0) scale(-1 1)' : undefined}>
        <path d='M86 160V110Q87 86 120 86Q153 86 154 110V160Z' fill='var(--wk-color-primary)' />
        <circle fill='var(--wk-profile-night)' cx='120' cy='54' r='39' />
        <circle fill='var(--wk-profile-marigold)' cx='120' cy='61' r='33' />
        <path d='M86 58Q106 54 120 36Q135 53 154 55A35 35 0 0 0 86 58' fill='var(--wk-profile-night)' />
        <g fill='var(--wk-color-text)'>
          <circle cx='108' cy='62' r='3' />
          <circle cx='132' cy='62' r='3' />
        </g>
        <path
          d='M111 74Q120 82 129 74'
          stroke='var(--wk-color-text)'
          strokeWidth='3'
          fill='none'
          strokeLinecap='round'
        />
        <g
          fill='none'
          stroke='var(--wk-profile-marigold)'
          strokeLinecap='round'
          strokeLinejoin='round'
          strokeWidth='14'
        >
          {clap ? (
            <>
              <path d='M91 114L77 144M149 114L163 144' />
              <path className='wk-lab-clap-left' d='M77 144L111 124L115 108' />
              <path className='wk-lab-clap-right' d='M163 144L129 124L125 108' />
              <path stroke='var(--wk-color-on-primary)' strokeWidth='3' d='M100 107L94 101M140 107L146 101' />
            </>
          ) : (
            <>
              <path d='M91 114L73 138L86 153' />
              <path d={up ? 'M149 114H181V51' : 'M149 114H209'} />
              <g transform={up ? 'translate(181 48) rotate(-90)' : 'translate(207 114)'}>
                <circle r='10' fill='var(--wk-profile-marigold)' stroke='none' />
                <path d='M1 -6H23' strokeWidth='7' />
              </g>
            </>
          )}
        </g>
      </g>
    </svg>
  );
}

export function Motion({ motionInput: input, ...props }: LabProps) {
  const scope = useScope();
  const sayControl = useSpeakControl(props.speakLabel, props.muted);
  const available = choices[visualBand(props.band)];
  const [round, setRound] = useState(0);
  const [step, setStep] = useState(0);
  const [miss, setMiss] = useState<Move | null>(null);
  const order = isBandAtLeast(props.band, 'band-9-12') ? available.toReversed() : available;
  const sequence = [...order.slice(round), ...order.slice(0, round)];
  const current = sequence[step];
  const finished = current === undefined;
  const prompt = finished ? strings.matched : miss ? strings.watch : cues[current];

  function match(move: Move) {
    if (finished || !available.includes(move)) return;
    if (move !== current) {
      setMiss(move);
      return;
    }
    setMiss(null);
    setStep(step + 1);
  }

  const receive = useEffectEvent(match);
  useEffect(() => {
    if (input) return scope.own(input.subscribe(receive));
    return undefined;
  }, [input, scope]);

  return (
    <LabFrame {...props} finished={finished} prompt={prompt}>
      <div className='wk-lab-pair'>
        <div className='wk-lab-stage'>
          {current ? <Guide move={current} /> : <Check className='wk-lab-done' aria-hidden />}
          <div className='wk-lab-sequence' aria-hidden>
            {sequence.map((move, index) => (
              <span key={move} data-current={step === index}>
                {index < step ? <Check /> : <Gesture move={move} />}
              </span>
            ))}
          </div>
        </div>
        <div className='wk-lab-row' data-moves={finished ? undefined : available.length}>
          {finished ? (
            <button
              type='button'
              className='wk-lab-main'
              {...sayControl(strings.newPattern)}
              onClick={() => {
                if (props.checkpoint?.()) return;
                setStep(0);
                setRound((round + 1) % available.length);
              }}
            >
              <Shuffle aria-hidden />
              {t(strings.newPattern)}
            </button>
          ) : (
            available.map((move) => (
              <button
                type='button'
                key={move}
                className='wk-lab-gesture'
                data-miss={miss === move}
                {...sayControl(strings[move])}
                onClick={() => match(move)}
              >
                <Gesture move={move} />
                {t(strings[move])}
              </button>
            ))
          )}
        </div>
      </div>
    </LabFrame>
  );
}
