import { tone } from '../../../audio/sfx/synth.ts';
import { createRandom } from '../../../core/activityKit/random.ts';
import { visualBand, type Band } from '../../../core/bands.ts';
import type { SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { strings } from './strings.ts';

export type ContrastKind = 'pitch' | 'volume' | 'tempo' | 'same-diff' | 'instrument';
export type InstrumentVoice = 'drum' | 'bell' | 'flute' | 'piano';
export type ContrastOptionId =
  | 'higher'
  | 'lower'
  | 'louder'
  | 'softer'
  | 'faster'
  | 'slower'
  | 'same'
  | 'different'
  | InstrumentVoice;

export type ContrastSound =
  | { readonly kind: 'pitch'; readonly firstHz: number; readonly secondHz: number }
  | { readonly kind: 'volume'; readonly firstGain: number; readonly secondGain: number; readonly hz: number }
  | { readonly kind: 'tempo'; readonly firstMs: number; readonly secondMs: number; readonly beats: number }
  | { readonly kind: 'same-diff'; readonly firstNotes: readonly number[]; readonly secondNotes: readonly number[] }
  | { readonly kind: 'instrument'; readonly voice: InstrumentVoice };

export interface ContrastOption {
  readonly id: ContrastOptionId;
  readonly label: SpokenHandle;
}

export interface ContrastRound {
  readonly id: string;
  readonly kind: ContrastKind;
  readonly prompt: SpokenHandle;
  readonly options: readonly ContrastOption[];
  readonly answer: ContrastOptionId;
  readonly clue: SpokenHandle;
  readonly because: SpokenHandle;
  readonly sound: ContrastSound;
}

const INSTRUMENTS: readonly InstrumentVoice[] = ['drum', 'bell', 'flute', 'piano'];

const INSTRUMENT_LABELS: Readonly<Record<InstrumentVoice, SpokenHandle>> = {
  drum: strings.drum,
  bell: strings.bell,
  flute: strings.flute,
  piano: strings.piano,
};

const INSTRUMENT_BECAUSE: Readonly<Record<InstrumentVoice, SpokenHandle>> = {
  drum: strings.becauseDrum,
  bell: strings.becauseBell,
  flute: strings.becauseFlute,
  piano: strings.becausePiano,
};

/** Obvious pitch spacing (C4, G4, C5) for ages 3 to 5; five-note scale for ages 6+. */
export function melodyPitchesFor(band: Band): readonly number[] {
  return visualBand(band) === 'band-3-5' ? [261.63, 392, 523.25] : [261.63, 293.66, 329.63, 392, 440];
}

function makePitchRound(higher: boolean, band: Band): ContrastRound {
  const lowHz = 261.63;
  const highHz = visualBand(band) === 'band-3-5' ? 523.25 : 440;
  return {
    id: higher ? 'pitch-higher' : 'pitch-lower',
    kind: 'pitch',
    prompt: strings.promptPitch,
    options: [
      { id: 'higher', label: strings.higher },
      { id: 'lower', label: strings.lower },
    ],
    answer: higher ? 'higher' : 'lower',
    clue: strings.cluePitch,
    because: higher ? strings.becauseHigher : strings.becauseLower,
    sound: {
      kind: 'pitch',
      firstHz: higher ? lowHz : highHz,
      secondHz: higher ? highHz : lowHz,
    },
  };
}

function makeVolumeRound(louder: boolean): ContrastRound {
  // 0.26 vs 0.04 gives a 6.5x amplitude ratio (+16.3 dB), clearly distinct while staying under MAX_PEAK (0.3).
  const softGain = 0.04;
  const loudGain = 0.26;
  return {
    id: louder ? 'volume-louder' : 'volume-softer',
    kind: 'volume',
    prompt: strings.promptVolume,
    options: [
      { id: 'louder', label: strings.louder },
      { id: 'softer', label: strings.softer },
    ],
    answer: louder ? 'louder' : 'softer',
    clue: strings.clueVolume,
    because: louder ? strings.becauseLouder : strings.becauseSofter,
    sound: {
      kind: 'volume',
      firstGain: louder ? softGain : loudGain,
      secondGain: louder ? loudGain : softGain,
      hz: 392,
    },
  };
}

function makeTempoRound(faster: boolean): ContrastRound {
  // 560 ms (~107 BPM) vs 210 ms (~286 BPM): 2.67x ratio so fast and slow are unmistakable.
  const slowMs = 560;
  const fastMs = 210;
  return {
    id: faster ? 'tempo-faster' : 'tempo-slower',
    kind: 'tempo',
    prompt: strings.promptTempo,
    options: [
      { id: 'faster', label: strings.faster },
      { id: 'slower', label: strings.slower },
    ],
    answer: faster ? 'faster' : 'slower',
    clue: strings.clueTempo,
    because: faster ? strings.becauseFaster : strings.becauseSlower,
    sound: {
      kind: 'tempo',
      firstMs: faster ? slowMs : fastMs,
      secondMs: faster ? fastMs : slowMs,
      beats: 3,
    },
  };
}

function makeSameDiffRound(same: boolean, variant: number): ContrastRound {
  const firstNotes = variant % 2 === 0 ? [261.63, 392] : [523.25, 392];
  const secondNotes = same ? [...firstNotes] : variant % 2 === 0 ? [523.25, 261.63] : [261.63, 523.25];
  return {
    id: same ? `same-diff-same-${String(variant % 2)}` : `same-diff-different-${String(variant % 2)}`,
    kind: 'same-diff',
    prompt: strings.promptSameDiff,
    options: [
      { id: 'same', label: strings.same },
      { id: 'different', label: strings.different },
    ],
    answer: same ? 'same' : 'different',
    clue: strings.clueSameDiff,
    because: same ? strings.becauseSame : strings.becauseDifferent,
    sound: { kind: 'same-diff', firstNotes, secondNotes },
  };
}

function makeInstrumentRound(
  voice: InstrumentVoice,
  distractors: readonly InstrumentVoice[],
  random: ReturnType<typeof createRandom>,
): ContrastRound {
  const choices = random.shuffle([voice, ...distractors]);
  return {
    id: `instrument-${voice}`,
    kind: 'instrument',
    prompt: strings.promptInstrument,
    options: choices.map((id) => ({ id, label: INSTRUMENT_LABELS[id] })),
    answer: voice,
    clue: strings.clueInstrument,
    because: INSTRUMENT_BECAUSE[voice],
    sound: { kind: 'instrument', voice },
  };
}

/**
 * Generates a deterministic list of sound-contrast rounds for the Music lab.
 * Ages 3 to 5 hear high/low, loud/soft, fast/slow, and same/different.
 * Ages 6+ hear all four contrasts plus naming instruments by sound.
 */
export function buildContrastRounds(band: Band, seed: number): readonly ContrastRound[] {
  const random = createRandom(seed);
  const older = visualBand(band) !== 'band-3-5';
  const pool: ContrastRound[] = [
    makePitchRound(true, band),
    makePitchRound(false, band),
    makeVolumeRound(true),
    makeVolumeRound(false),
    makeTempoRound(true),
    makeTempoRound(false),
    makeSameDiffRound(true, random.int(0, 1)),
    makeSameDiffRound(false, random.int(0, 1)),
  ];

  if (older) {
    for (const voice of INSTRUMENTS) {
      const others = random.sample(
        INSTRUMENTS.filter((candidate) => candidate !== voice),
        2,
      );
      pool.push(makeInstrumentRound(voice, others, random));
    }
  }

  const shuffled = random.shuffle(pool);
  // Guarantee no two consecutive rounds share the same kind if avoidable, and never the same ID.
  const ordered: ContrastRound[] = [];
  const remaining = [...shuffled];
  while (remaining.length > 0) {
    const last = ordered.at(-1);
    const pickIndex =
      last === undefined
        ? 0
        : Math.max(
            0,
            remaining.findIndex((item) => item.kind !== last.kind && item.id !== last.id),
          );
    const [picked] = remaining.splice(pickIndex, 1);
    if (picked !== undefined) ordered.push(picked);
  }
  return ordered;
}

/** Plays one half of a two-part contrast (or the full instrument voice) so a child can press each sound card. */
export function playContrastPart(
  context: AudioContext,
  sound: ContrastSound,
  part: 'first' | 'second',
  volume: number,
): { readonly durationMs: number; readonly stop: () => void } {
  const output = context.createGain();
  output.gain.value = volume;
  output.connect(context.destination);

  let durationMs = 520;
  switch (sound.kind) {
    case 'pitch': {
      const hz = part === 'first' ? sound.firstHz : sound.secondHz;
      tone(context, output, { from: hz, peak: 0.15, duration: 0.48, delay: 0 });
      durationMs = 520;
      break;
    }
    case 'volume': {
      const gain = part === 'first' ? sound.firstGain : sound.secondGain;
      tone(context, output, { from: sound.hz, peak: gain, duration: 0.48, delay: 0 });
      durationMs = 520;
      break;
    }
    case 'tempo': {
      const stepMs = part === 'first' ? sound.firstMs : sound.secondMs;
      let offset = 0;
      for (let i = 0; i < sound.beats; i += 1) {
        tone(context, output, { from: 185, to: 72, peak: 0.17, duration: 0.16, delay: offset });
        offset += stepMs / 1000;
      }
      durationMs = Math.round((offset + 0.1) * 1000);
      break;
    }
    case 'same-diff': {
      const notes = part === 'first' ? sound.firstNotes : sound.secondNotes;
      notes.forEach((hz, i) => {
        tone(context, output, { from: hz, peak: 0.14, duration: 0.28, delay: i * 0.32 });
      });
      durationMs = Math.round((notes.length * 0.32 + 0.12) * 1000);
      break;
    }
    case 'instrument': {
      const full = playContrastSound(context, sound, volume);
      output.disconnect();
      return { durationMs: full.durationMs, stop: full.stop };
    }
  }

  return {
    durationMs,
    stop: () => output.disconnect(),
  };
}

/** Plays a contrast sound pair or instrument voice on Web Audio and returns its duration, split point, and stop handle. */
export function playContrastSound(
  context: AudioContext,
  sound: ContrastSound,
  volume: number,
): { readonly durationMs: number; readonly secondStartMs: number | null; readonly stop: () => void } {
  const output = context.createGain();
  output.gain.value = volume;
  output.connect(context.destination);

  let durationMs = 1200;
  let secondStartMs: number | null = null;
  switch (sound.kind) {
    case 'pitch': {
      tone(context, output, { from: sound.firstHz, peak: 0.15, duration: 0.44, delay: 0 });
      tone(context, output, { from: sound.secondHz, peak: 0.15, duration: 0.48, delay: 0.64 });
      secondStartMs = 640;
      durationMs = 1180;
      break;
    }
    case 'volume': {
      tone(context, output, { from: sound.hz, peak: sound.firstGain, duration: 0.44, delay: 0 });
      tone(context, output, { from: sound.hz, peak: sound.secondGain, duration: 0.48, delay: 0.66 });
      secondStartMs = 660;
      durationMs = 1200;
      break;
    }
    case 'tempo': {
      let offset = 0;
      for (let i = 0; i < sound.beats; i += 1) {
        tone(context, output, { from: 185, to: 72, peak: 0.17, duration: 0.16, delay: offset });
        offset += sound.firstMs / 1000;
      }
      offset += 0.36;
      secondStartMs = Math.round(offset * 1000);
      for (let i = 0; i < sound.beats; i += 1) {
        tone(context, output, { from: 185, to: 72, peak: 0.17, duration: 0.16, delay: offset });
        offset += sound.secondMs / 1000;
      }
      durationMs = Math.round((offset + 0.15) * 1000);
      break;
    }
    case 'same-diff': {
      sound.firstNotes.forEach((hz, i) => {
        tone(context, output, { from: hz, peak: 0.14, duration: 0.28, delay: i * 0.32 });
      });
      const gap = sound.firstNotes.length * 0.32 + 0.38;
      secondStartMs = Math.round(gap * 1000);
      sound.secondNotes.forEach((hz, i) => {
        tone(context, output, { from: hz, peak: 0.14, duration: 0.28, delay: gap + i * 0.32 });
      });
      durationMs = Math.round((gap + sound.secondNotes.length * 0.32 + 0.12) * 1000);
      break;
    }
    case 'instrument': {
      switch (sound.voice) {
        case 'drum':
          tone(context, output, { from: 175, to: 58, peak: 0.22, duration: 0.24, delay: 0 });
          tone(context, output, { from: 175, to: 58, peak: 0.22, duration: 0.24, delay: 0.34 });
          tone(context, output, { from: 175, to: 58, peak: 0.22, duration: 0.28, delay: 0.68 });
          durationMs = 1020;
          break;
        case 'bell':
          tone(context, output, { from: 880, type: 'sine', peak: 0.13, duration: 0.72, delay: 0 });
          tone(context, output, { from: 2428, type: 'triangle', peak: 0.05, duration: 0.48, delay: 0 });
          tone(context, output, { from: 1046.5, type: 'sine', peak: 0.12, duration: 0.72, delay: 0.48 });
          tone(context, output, { from: 2888, type: 'triangle', peak: 0.045, duration: 0.48, delay: 0.48 });
          durationMs = 1220;
          break;
        case 'flute':
          tone(context, output, { from: 784, type: 'sine', peak: 0.12, attack: 0.06, duration: 0.38, delay: 0 });
          tone(context, output, { from: 880, type: 'sine', peak: 0.12, attack: 0.06, duration: 0.38, delay: 0.35 });
          tone(context, output, { from: 1046.5, type: 'sine', peak: 0.13, attack: 0.06, duration: 0.48, delay: 0.7 });
          durationMs = 1200;
          break;
        case 'piano':
          for (const [index, hz] of [261.63, 329.63, 392, 523.25].entries()) {
            const delay = index * 0.22;
            tone(context, output, { from: hz, type: 'triangle', peak: 0.14, attack: 0.004, duration: 0.5, delay });
            tone(context, output, { from: hz * 2, type: 'sine', peak: 0.045, attack: 0.004, duration: 0.32, delay });
          }
          durationMs = 1240;
          break;
      }
      break;
    }
  }

  return {
    durationMs,
    secondStartMs,
    stop: () => output.disconnect(),
  };
}
