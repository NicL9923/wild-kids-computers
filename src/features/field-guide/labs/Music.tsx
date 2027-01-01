import { Bell, Check, Drum, Ear, Headphones, Music2, Pause, Play, Shuffle, Square } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useScope } from '../../../activityShell/useScope.ts';
import { tone } from '../../../audio/sfx/synth.ts';
import { createRandom } from '../../../core/activityKit/random.ts';
import type { Cancel } from '../../../core/activityKit/scheduler.ts';
import { visualBand, type Band, type VisualBand } from '../../../core/bands.ts';
import { t } from '../../../core/strings/defineStrings.ts';
import { useSpeakControl } from '../useSpeakControl.ts';
import { ContrastOptionArt, SoundCardVisual } from './ContrastArt.tsx';
import type { LabProps } from './Lab.tsx';
import { LabFrame } from './LabFrame.tsx';
import {
  buildContrastRounds,
  melodyPitchesFor,
  playContrastPart,
  playContrastSound,
  type ContrastOptionId,
  type ContrastSound,
} from './musicContrasts.ts';
import { strings } from './strings.ts';

const settings: Readonly<Record<VisualBand, { beats: number; notes: number; interval: number; tuneLength: number }>> = {
  'band-3-5': { beats: 4, notes: 3, interval: 680, tuneLength: 3 },
  'band-6-8': { beats: 6, notes: 4, interval: 560, tuneLength: 4 },
  'band-9-12': { beats: 8, notes: 5, interval: 480, tuneLength: 4 },
};
/** Long enough for the frame to start saying a new instruction, which it does on the next tick. */
const INSTRUCTION_STARTS_MS = 50;
type Instrument = 'rhythm' | 'melody';
type MusicMode = 'play' | 'copy' | 'listen';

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
function sound(
  context: AudioContext,
  instrument: Instrument,
  pattern: number[],
  interval: number,
  volume: number,
  pitches: readonly number[],
) {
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
  const pitches = useMemo(() => melodyPitchesFor(props.band), [props.band]);
  const scope = useScope();
  const sayControl = useSpeakControl(props.speakLabel, props.muted);
  const audio = useRef<AudioContext | null>(null);
  const silence = useRef<Cancel | null>(null);
  const cancel = useRef<Cancel[]>([]);
  // Read when a sound starts, which can be after the instruction that came before it.
  const muted = useRef(props.muted);
  const [instrument, setInstrument] = useState<Instrument>('rhythm');
  const [mode, setMode] = useState<MusicMode>('play');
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

  // Listen & compare state
  const [contrastSeed, setContrastSeed] = useState(props.seed);
  const contrastRounds = useMemo(() => buildContrastRounds(props.band, contrastSeed), [props.band, contrastSeed]);
  const [contrastIndex, setContrastIndex] = useState(0);
  const [contrastMisses, setContrastMisses] = useState(0);
  const [contrastTried, setContrastTried] = useState<ReadonlySet<ContrastOptionId>>(() => new Set());
  const [contrastSolved, setContrastSolved] = useState(false);
  const [playingPart, setPlayingPart] = useState<'first' | 'second' | null>(null);

  const copying = mode === 'copy';
  const listening = mode === 'listen';
  const rhythm = instrument === 'rhythm';
  const pattern = copying ? attempt : patterns[instrument];
  const matched = copying && target.length > 0 && attempt.every((value, index) => value === target[index]);
  // With the sound off, the pictures are the only way to compare.
  const soundsRevealed = contrastSolved || props.muted;
  const activeRound = contrastRounds[contrastIndex % contrastRounds.length];

  useEffect(() => {
    muted.current = props.muted;
    if (props.muted) silence.current?.();
  }, [props.muted]);

  function ensureContext(): AudioContext | null {
    if (muted.current || typeof AudioContext !== 'function') return null;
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
        return null;
      }
    }
    const context = audio.current;
    if (context.state === 'suspended') void context.resume().catch(() => undefined);
    return context;
  }

  function stop() {
    for (const end of cancel.current) end();
    cancel.current = [];
    silence.current?.();
    setCursor(null);
    setPlayingTarget(false);
    setPlayingPart(null);
    props.checkpoint?.();
  }

  /** Starts a sound once the instruction or clue has been said. Any other action cancels it. */
  function afterVoice(start: () => void) {
    stop();
    const { speechSettled } = props;
    if (props.muted || speechSettled === undefined) {
      start();
      return;
    }
    let waiting = true;
    cancel.current = [
      scope.own(() => {
        waiting = false;
      }),
      scope.setTimeout(() => {
        void speechSettled().then(() => (waiting ? start() : undefined));
      }, INSTRUCTION_STARTS_MS),
    ];
  }

  function play(values: number[], activeInstrument: Instrument = instrument) {
    silence.current?.();
    const context = ensureContext();
    if (context === null) return;
    silence.current = scope.own(sound(context, activeInstrument, values, interval, props.effects ?? 1, pitches));
  }

  function playRoundSound(item: ContrastSound) {
    stop();
    setPlayingPart('first');
    const context = ensureContext();
    let durationMs = 1180;
    let secondStartMs: number | null = item.kind === 'instrument' ? null : 640;
    if (context !== null) {
      const handle = playContrastSound(context, item, props.effects ?? 1);
      durationMs = handle.durationMs;
      secondStartMs = handle.secondStartMs;
      silence.current = scope.own(handle.stop);
    }
    const timers: Cancel[] = [];
    if (secondStartMs !== null) {
      timers.push(
        scope.setTimeout(() => {
          setPlayingPart('second');
        }, secondStartMs),
      );
    }
    timers.push(
      scope.setTimeout(() => {
        stop();
      }, durationMs),
    );
    cancel.current = timers;
  }

  function playOnePart(item: ContrastSound, part: 'first' | 'second') {
    stop();
    setPlayingPart(part);
    const context = ensureContext();
    let durationMs = 520;
    if (context !== null) {
      const handle = playContrastPart(context, item, part, props.effects ?? 1);
      durationMs = handle.durationMs;
      silence.current = scope.own(handle.stop);
    }
    cancel.current = [
      scope.setTimeout(() => {
        stop();
      }, durationMs),
    ];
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

  function startFreePlay() {
    stop();
    setShowMisses(false);
    setMode('play');
  }

  function startChallenge(nextInstrument: Instrument, nextSeed: number) {
    const nextTarget = buildTuneChallenge(props.band, nextInstrument, nextSeed);
    setChallengeSeed(nextSeed);
    setTarget(nextTarget);
    setAttempt(Array.from({ length: nextTarget.length }, () => 0));
    setShowMisses(false);
    setMode('copy');
    afterVoice(() => runSequence(nextTarget, nextInstrument, true));
  }

  function startListening() {
    setMode('listen');
    setContrastMisses(0);
    setContrastTried(new Set());
    setContrastSolved(false);
    const round = contrastRounds[contrastIndex % contrastRounds.length];
    if (round !== undefined) afterVoice(() => playRoundSound(round.sound));
  }

  function chooseContrast(choiceId: ContrastOptionId) {
    if (activeRound === undefined || contrastSolved) return;
    if (choiceId === activeRound.answer) {
      stop();
      setContrastSolved(true);
      props.play?.('chime');
      if (!props.muted) props.speak(activeRound.because);
      return;
    }
    const nextMisses = contrastMisses + 1;
    setContrastMisses(nextMisses);
    setContrastTried((prev) => new Set(prev).add(choiceId));
    if (nextMisses === 1) {
      if (!props.muted) props.speak(activeRound.clue);
      afterVoice(() => playRoundSound(activeRound.sound));
    } else if (!props.muted) {
      props.speak(activeRound.because);
    }
  }

  function nextContrast() {
    if (props.checkpoint?.()) return;
    const nextIdx = contrastIndex + 1;
    let nextRounds = contrastRounds;
    let actualIdx = nextIdx;
    if (nextIdx >= contrastRounds.length) {
      const nextSeed = (contrastSeed + 1) >>> 0;
      setContrastSeed(nextSeed);
      nextRounds = buildContrastRounds(props.band, nextSeed);
      actualIdx = 0;
    }
    setContrastIndex(actualIdx);
    setContrastMisses(0);
    setContrastTried(new Set());
    setContrastSolved(false);
    const round = nextRounds[actualIdx];
    if (round !== undefined) afterVoice(() => playRoundSound(round.sound));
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

  const prompt = listening
    ? contrastSolved && activeRound !== undefined
      ? activeRound.because
      : (activeRound?.prompt ?? strings.promptPitch)
    : copying
      ? matched
        ? strings.tuneMatched
        : strings.copyTunePrompt
      : rhythm
        ? strings.rhythmPrompt
        : strings.melodyPrompt;

  return (
    <LabFrame
      {...props}
      finished={listening ? contrastSolved : matched}
      running={cursor !== null || playingPart !== null}
      prompt={prompt}
    >
      <div className='wk-lab-row wk-lab-tabs' data-music-mode={mode}>
        <button
          type='button'
          data-tab='play'
          aria-pressed={mode === 'play'}
          {...sayControl(strings.freePlay)}
          onClick={startFreePlay}
        >
          <Music2 aria-hidden />
          {t(strings.freePlay)}
        </button>
        <button
          type='button'
          data-tab='copy'
          aria-pressed={copying}
          {...sayControl(strings.copyTune)}
          onClick={() => startChallenge(instrument, challengeSeed)}
        >
          <Ear aria-hidden />
          {t(strings.copyTune)}
        </button>
        <button
          type='button'
          data-tab='listen'
          aria-pressed={listening}
          {...sayControl(strings.listenCompare)}
          onClick={startListening}
        >
          <Headphones aria-hidden />
          {t(strings.listenCompare)}
        </button>
      </div>

      {listening && activeRound !== undefined ? (
        <div className='wk-lab-contrast' data-contrast-kind={activeRound.kind} data-contrast-id={activeRound.id}>
          {activeRound.sound.kind === 'instrument' ? (
            <div className='wk-lab-sound-pair' data-count='1'>
              <button
                type='button'
                className='wk-lab-sound-card'
                data-sound-part='1'
                data-playing={playingPart !== null ? 'true' : undefined}
                {...sayControl(strings.hearSound)}
                onClick={() => playRoundSound(activeRound.sound)}
              >
                <SoundCardVisual sound={activeRound.sound} part='first' revealed={soundsRevealed} />
                <span className='wk-lab-sound-caption wk-reading-text'>{t(strings.hearSound)}</span>
              </button>
            </div>
          ) : (
            <div className='wk-lab-sound-pair' data-count='2'>
              <button
                type='button'
                className='wk-lab-sound-card'
                data-sound-part='1'
                data-playing={playingPart === 'first' ? 'true' : undefined}
                {...sayControl(strings.firstSound)}
                onClick={() => playOnePart(activeRound.sound, 'first')}
              >
                <span className='wk-lab-sound-num' aria-hidden='true'>
                  {1}
                </span>
                <SoundCardVisual sound={activeRound.sound} part='first' revealed={soundsRevealed} />
                <span className='wk-lab-sound-caption wk-reading-text'>{t(strings.firstSound)}</span>
              </button>
              <button
                type='button'
                className='wk-lab-sound-card'
                data-sound-part='2'
                data-playing={playingPart === 'second' ? 'true' : undefined}
                {...sayControl(strings.secondSound)}
                onClick={() => playOnePart(activeRound.sound, 'second')}
              >
                <span className='wk-lab-sound-num' aria-hidden='true'>
                  {2}
                </span>
                <SoundCardVisual sound={activeRound.sound} part='second' revealed={soundsRevealed} />
                <span className='wk-lab-sound-caption wk-reading-text'>{t(strings.secondSound)}</span>
              </button>
            </div>
          )}

          <div className='wk-lab-contrast-choices' data-count={activeRound.options.length}>
            {activeRound.options.map((option) => {
              const isHint = !contrastSolved && contrastMisses >= 2 && option.id === activeRound.answer;
              const isTried = contrastTried.has(option.id);
              const isPickedAnswer = contrastSolved && option.id === activeRound.answer;
              return (
                <button
                  key={option.id}
                  type='button'
                  className='wk-lab-contrast-choice'
                  data-choice={option.id}
                  data-tried={isTried ? 'true' : undefined}
                  data-hint={isHint ? 'true' : undefined}
                  aria-pressed={isPickedAnswer}
                  {...sayControl(option.label)}
                  onClick={() => chooseContrast(option.id)}
                >
                  <ContrastOptionArt id={option.id} />
                  <span className='wk-lab-choice-label wk-reading-text'>{t(option.label)}</span>
                </button>
              );
            })}
          </div>

          {(activeRound.sound.kind !== 'instrument' || contrastSolved) && (
            <div className='wk-lab-row'>
              {activeRound.sound.kind !== 'instrument' && (
                <button
                  type='button'
                  {...sayControl(strings.playSounds)}
                  onClick={() => playRoundSound(activeRound.sound)}
                >
                  <Ear aria-hidden />
                  {t(strings.playSounds)}
                </button>
              )}
              {contrastSolved && (
                <button type='button' className='wk-lab-main' {...sayControl(strings.nextSound)} onClick={nextContrast}>
                  <Check aria-hidden />
                  {t(strings.nextSound)}
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <>
          <div className='wk-lab-row wk-lab-instruments'>
            {(['rhythm', 'melody'] as const).map((kind) => (
              <button
                key={kind}
                type='button'
                aria-pressed={instrument === kind}
                {...sayControl(strings[kind])}
                onClick={() => {
                  stop();
                  setInstrument(kind);
                  if (copying) {
                    startChallenge(kind, (challengeSeed + 1) >>> 0);
                  }
                }}
              >
                {kind === 'rhythm' ? <Drum aria-hidden /> : <Music2 aria-hidden />}
                {t(strings[kind])}
              </button>
            ))}
          </div>

          {copying && (
            <div className='wk-lab-tune-dots' aria-hidden='true'>
              {target.map((value, index) => {
                const TargetIcon = value === 0 ? Pause : rhythm ? (value === 1 ? Drum : Bell) : Music2;
                return (
                  <span
                    key={index}
                    className='wk-lab-tune-dot'
                    data-active={playingTarget && cursor === index}
                    data-target-value={value}
                    style={rhythm ? undefined : { '--wk-lab-pitch': value / notes }}
                  >
                    {rhythm ? <TargetIcon aria-hidden /> : <span className='wk-lab-tune-bar' />}
                  </span>
                );
              })}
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
              <button
                type='button'
                {...sayControl(strings.hearTune)}
                onClick={() => runSequence(target, instrument, true)}
              >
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
        </>
      )}
    </LabFrame>
  );
}
