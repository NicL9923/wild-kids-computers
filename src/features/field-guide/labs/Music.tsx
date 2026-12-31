import { Bell, Check, Drum, Ear, Music2, Pause, Play, Shuffle, Square } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useScope } from '../../../activityShell/useScope.ts';
import { tone } from '../../../audio/sfx/synth.ts';
import { createRandom } from '../../../core/activityKit/random.ts';
import type { Cancel } from '../../../core/activityKit/scheduler.ts';
import { visualBand, type Band, type VisualBand } from '../../../core/bands.ts';
import { t } from '../../../core/strings/defineStrings.ts';
import { useSpeakControl } from '../useSpeakControl.ts';
import type { LabProps } from './Lab.tsx';
import { LabFrame } from './LabFrame.tsx';
import { strings } from './strings.ts';

const settings: Readonly<Record<VisualBand, { beats: number; notes: number; interval: number; tuneLength: number }>> = {
  'band-3-5': { beats: 4, notes: 3, interval: 680, tuneLength: 3 },
  'band-6-8': { beats: 6, notes: 4, interval: 560, tuneLength: 4 },
  'band-9-12': { beats: 8, notes: 5, interval: 480, tuneLength: 4 },
};
type Instrument = 'rhythm' | 'melody';
const pitches = [261.63, 293.66, 329.63, 392, 440];

/** Generate a short target phrase for the optional "Copy my tune" challenge. */
export function buildTuneChallenge(band: Band, instrument: Instrument, seed: number): number[] {
  const { notes, tuneLength } = settings[visualBand(band)];
  const random = createRandom(seed);
  if (instrument === 'rhythm') {
    const phrase = Array.from({ length: tuneLength }, () => random.int(0, 2));
    // Guarantee at least two sounding beats so the child always has a pattern to hear.
    if (phrase.filter((value) => value > 0).length < 2) {
      phrase[0] = 1;
      phrase[tuneLength - 1] = 2;
    }
    return phrase;
  }
  const phrase = Array.from({ length: tuneLength }, () => random.int(1, notes));
  if (new Set(phrase).size < 2 && phrase.length > 1) {
    phrase[phrase.length - 1] = ((phrase[0] ?? 1) % notes) + 1;
  }
  return phrase;
}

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
  const { beats, notes, interval, tuneLength } = settings[visualBand(props.band)];
  const scope = useScope();
  const sayControl = useSpeakControl(props.speakLabel, props.muted);
  const audio = useRef<AudioContext | null>(null);
  const silence = useRef<Cancel | null>(null);
  const cancel = useRef<Cancel[]>([]);
  const [instrument, setInstrument] = useState<Instrument>('rhythm');
  const [copying, setCopying] = useState(false);
  const [challengeSeed, setChallengeSeed] = useState(props.seed);
  const [target, setTarget] = useState<number[]>(() => buildTuneChallenge(props.band, 'rhythm', props.seed));
  const [attempt, setAttempt] = useState<number[]>(() => Array.from({ length: tuneLength }, () => 0));
  const [showMisses, setShowMisses] = useState(false);
  const [playingTarget, setPlayingTarget] = useState(false);
  const [patterns, setPatterns] = useState(() => ({
    rhythm: [1, 0, 1, 2, 1, 0, 2, 0].slice(0, beats),
    melody: [1, 2, 3, 1, 4, 2, 5, 1].slice(0, beats),
  }));
  const [cursor, setCursor] = useState<number | null>(null);
  const rhythm = instrument === 'rhythm';
  const pattern = copying ? attempt : patterns[instrument];
  const matched = copying && target.length > 0 && attempt.every((value, index) => value === target[index]);

  useEffect(() => {
    if (props.muted) silence.current?.();
  }, [props.muted]);

  function stop() {
    for (const end of cancel.current) end();
    cancel.current = [];
    silence.current?.();
    setCursor(null);
    setPlayingTarget(false);
    props.checkpoint?.();
  }

  function play(values: number[], activeInstrument: Instrument = instrument) {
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
    silence.current = scope.own(sound(context, activeInstrument, values, interval, props.effects ?? 1));
  }

  function runSequence(values: number[], activeInstrument: Instrument, isTarget: boolean, onDone?: () => void) {
    stop();
    play(values, activeInstrument);
    setCursor(0);
    setPlayingTarget(isTarget);
    cancel.current = values.map((_, index) =>
      scope.setTimeout(
        () => {
          if (index + 1 === values.length) {
            stop();
            onDone?.();
          } else {
            setCursor(index + 1);
          }
        },
        (index + 1) * interval,
      ),
    );
  }

  function perform() {
    if (cursor !== null) {
      stop();
      return;
    }
    runSequence(pattern, instrument, false, () => {
      if (copying && !matched) {
        setShowMisses(true);
        if (!props.muted) props.speak(strings.tuneTryAgain);
      }
    });
  }

  function startChallenge(nextInstrument: Instrument, nextSeed: number) {
    const nextTarget = buildTuneChallenge(props.band, nextInstrument, nextSeed);
    setChallengeSeed(nextSeed);
    setTarget(nextTarget);
    setAttempt(Array.from({ length: nextTarget.length }, () => 0));
    setShowMisses(false);
    setCopying(true);
    runSequence(nextTarget, nextInstrument, true);
  }

  function edit(index: number, value: number) {
    stop();
    const next = (value + 1) % (rhythm ? 3 : notes + 1);
    if (copying) {
      const updated = attempt.with(index, next);
      setAttempt(updated);
      setShowMisses(false);
      play([next], instrument);
    } else {
      setPatterns({ ...patterns, [instrument]: pattern.with(index, next) });
      play([next], instrument);
    }
  }

  const prompt = copying
    ? matched
      ? strings.tuneMatched
      : strings.copyTunePrompt
    : rhythm
      ? strings.rhythmPrompt
      : strings.melodyPrompt;

  return (
    <LabFrame {...props} finished={matched} running={cursor !== null} prompt={prompt}>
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
              if (copying) {
                startChallenge(mode, (challengeSeed + 1) >>> 0);
              }
            }}
          >
            {mode === 'rhythm' ? <Drum aria-hidden /> : <Music2 aria-hidden />}
            {t(strings[mode])}
          </button>
        ))}
        <button
          type='button'
          aria-pressed={copying}
          {...sayControl(copying ? strings.freePlay : strings.copyTune)}
          onClick={() => {
            if (copying) {
              stop();
              setCopying(false);
              setShowMisses(false);
            } else {
              startChallenge(instrument, challengeSeed);
            }
          }}
        >
          <Ear aria-hidden />
          {t(copying ? strings.freePlay : strings.copyTune)}
        </button>
      </div>
      {copying && (
        <div className='wk-lab-tune-dots' aria-hidden='true'>
          {target.map((_, index) => (
            <span key={index} className='wk-lab-tune-dot' data-active={playingTarget && cursor === index} />
          ))}
        </div>
      )}
      <div className='wk-lab-track' data-beats={pattern.length}>
        {pattern.map((value, index) => {
          const InstrumentIcon = value === 0 ? Pause : rhythm ? (value === 1 ? Drum : Bell) : Music2;
          const isMiss = copying && showMisses && value !== target[index];
          return (
            <button
              type='button'
              key={index}
              aria-current={!playingTarget && index === cursor ? 'step' : undefined}
              data-miss={isMiss ? 'true' : undefined}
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
        {copying && (
          <button type='button' {...sayControl(strings.hearTune)} onClick={() => runSequence(target, instrument, true)}>
            <Ear aria-hidden />
            {t(strings.hearTune)}
          </button>
        )}
        <button
          className='wk-lab-main'
          type='button'
          {...sayControl(cursor === null ? strings.play : strings.stop)}
          onClick={perform}
        >
          {cursor === null ? <Play aria-hidden /> : <Square aria-hidden />}
          {t(cursor === null ? strings.play : strings.stop)}
        </button>
        {copying && (
          <button
            type='button'
            {...sayControl(strings.newTune)}
            onClick={() => startChallenge(instrument, (challengeSeed + 1) >>> 0)}
          >
            <Shuffle aria-hidden />
            {t(strings.newTune)}
          </button>
        )}
        {matched && <Check aria-hidden />}
      </div>
    </LabFrame>
  );
}
