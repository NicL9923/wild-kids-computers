import { Bell, Drum, Music2, Pause, Play, Square } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useScope } from '../../../activityShell/useScope.ts';
import { tone } from '../../../audio/sfx/synth.ts';
import type { Cancel } from '../../../core/activityKit/scheduler.ts';
import { t } from '../../../core/strings/defineStrings.ts';
import { useSpeakControl } from '../useSpeakControl.ts';
import type { LabProps } from './Lab.tsx';
import { LabFrame } from './LabFrame.tsx';
import { strings } from './strings.ts';

const settings = {
  'band-3-5': { beats: 4, notes: 3, interval: 680 },
  'band-6-8': { beats: 6, notes: 4, interval: 560 },
  'band-9-12': { beats: 8, notes: 5, interval: 480 },
};
type Instrument = 'rhythm' | 'melody';
const pitches = [261.63, 293.66, 329.63, 392, 440];

function soundHandle(instrument: Instrument, value: number) {
  if (!value) return strings.rest;
  if (instrument === 'rhythm') return value === 1 ? strings.drum : strings.bell;
  return strings.note;
}

function label(instrument: Instrument, value: number) {
  if (!value) return t(strings.rest);
  if (instrument === 'rhythm') return t(value === 1 ? strings.drum : strings.bell);
  return `${t(strings.note)} ${value}`;
}

// Schedule the whole phrase on the audio clock. A busy frame only delays the visual cursor.
function sound(context: AudioContext, instrument: Instrument, pattern: number[], interval: number, volume: number) {
  const output = context.createGain();
  output.gain.value = volume;
  output.connect(context.destination);
  const start = context.currentTime;
  pattern.forEach((value, i) => {
    if (!value) return;
    const delay = Math.max(0, start + (interval * i) / 1000 - context.currentTime);
    if (instrument === 'rhythm') {
      if (value === 1) tone(context, output, { from: 175, to: 65, peak: 0.16, duration: 0.23, delay });
      else tone(context, output, { from: 890, type: 'triangle', peak: 0.09, duration: 0.15, delay });
    } else {
      const from = pitches[value - 1];
      if (from) tone(context, output, { from, peak: 0.12, duration: 0.44, delay });
    }
  });
  return () => output.disconnect();
}

export function Music(props: LabProps) {
  const { beats, notes, interval } = settings[props.band];
  const scope = useScope();
  const sayControl = useSpeakControl(props.speakLabel, props.muted);
  const audio = useRef<AudioContext | null>(null);
  const silence = useRef<Cancel | null>(null);
  const cancel = useRef<Cancel[]>([]);
  const [instrument, setInstrument] = useState<Instrument>('rhythm');
  const [patterns, setPatterns] = useState(() => ({
    rhythm: [1, 0, 1, 2, 1, 0, 2, 0].slice(0, beats),
    melody: [1, 2, 3, 1, 4, 2, 5, 1].slice(0, beats),
  }));
  const [cursor, setCursor] = useState<number | null>(null);
  const pattern = patterns[instrument];
  const rhythm = instrument === 'rhythm';

  useEffect(() => {
    if (props.muted) silence.current?.();
  }, [props.muted]);

  function stop() {
    for (const end of cancel.current) end();
    cancel.current = [];
    silence.current?.();
    setCursor(null);
    props.checkpoint?.();
  }

  function play(values: number[]) {
    silence.current?.();
    if (props.muted || typeof AudioContext !== 'function') return;
    if (audio.current === null) {
      try {
        const context = new AudioContext({ latencyHint: 'interactive' });
        audio.current = context;
        scope.own(() => {
          audio.current = null;
          void context.close().catch(() => undefined);
        });
      } catch {
        // Continue with the visual beat if there is no sound device.
        return;
      }
    }
    const context = audio.current;
    if (context.state === 'suspended') void context.resume().catch(() => undefined);
    silence.current = scope.own(sound(context, instrument, values, interval, props.effects ?? 1));
  }

  function perform() {
    if (cursor !== null) {
      stop();
      return;
    }
    play(pattern);
    setCursor(0);
    cancel.current = pattern.map((_, index) =>
      scope.setTimeout(
        () => {
          if (index + 1 === beats) stop();
          else setCursor(index + 1);
        },
        (index + 1) * interval,
      ),
    );
  }

  function edit(index: number, value: number) {
    stop();
    const next = (value + 1) % (rhythm ? 3 : notes + 1);
    setPatterns({ ...patterns, [instrument]: pattern.with(index, next) });
    play([next]);
  }

  return (
    <LabFrame {...props} running={cursor !== null} prompt={rhythm ? strings.rhythmPrompt : strings.melodyPrompt}>
      <div className='wk-lab-row'>
        {(['rhythm', 'melody'] as const).map((mode) => (
          <button
            key={mode}
            type='button'
            aria-pressed={instrument === mode}
            {...sayControl(strings[mode])}
            onClick={() => {
              stop();
              setInstrument(mode);
            }}
          >
            {mode === 'rhythm' ? <Drum aria-hidden /> : <Music2 aria-hidden />}
            {t(strings[mode])}
          </button>
        ))}
      </div>
      <div className='wk-lab-track' data-beats={beats}>
        {pattern.map((value, index) => {
          const InstrumentIcon = value === 0 ? Pause : rhythm ? (value === 1 ? Drum : Bell) : Music2;
          return (
            <button
              type='button'
              key={index}
              aria-current={index === cursor ? 'step' : undefined}
              aria-label={[t(strings.beat), index + 1, label(instrument, value)].join(' ')}
              {...sayControl(soundHandle(instrument, value))}
              onClick={() => edit(index, value)}
            >
              <span
                className='wk-lab-key'
                data-sound={value}
                style={{ '--wk-lab-pitch': value ? value / (rhythm ? 2 : notes) : 0 }}
              >
                <InstrumentIcon aria-hidden />
              </span>
              <span>{index + 1}</span>
            </button>
          );
        })}
      </div>
      <div className='wk-lab-row'>
        <button
          className='wk-lab-main'
          type='button'
          {...sayControl(cursor === null ? strings.play : strings.stop)}
          onClick={perform}
        >
          {cursor === null ? <Play aria-hidden /> : <Square aria-hidden />}
          {t(cursor === null ? strings.play : strings.stop)}
        </button>
      </div>
    </LabFrame>
  );
}
