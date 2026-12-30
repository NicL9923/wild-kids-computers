import { joinSpoken } from '../core/strings/joinSpoken.ts';
import {
  resolveCaptionHandle,
  resolveSpoken,
  type CaptionSpan,
  type ResolvedSpoken,
  type SpokenHandle,
  type StringHandle,
} from '../core/strings/defineStrings.ts';
import { DEFAULT_LOCALE, type Locale } from '../core/strings/locale.ts';
import { withDeadline } from '../core/activityKit/deadline.ts';
import { systemScheduler } from '../core/activityKit/scheduler.ts';
import type { ContinuousSfxName, SfxName } from './sfx/sfxNames.ts';

/**
 * The audio layer: one Web Audio graph with a voice bus and an effects bus under a master gain.
 *
 *   voice sources -> voiceGain --\
 *                                 +-> masterGain (mute) -> destination
 *   effect voices -> sfxGain ----/
 *
 * Voice clips play one at a time. A new `speak` cancels the clip that is playing, so a replay
 * button pressed twice never stacks voices. A label, such as the name of what the pointer is on,
 * is the one kind of speech that gives way instead: it stays quiet while anything else speaks.
 * Effects overlap freely.
 *
 * The engine also holds the words of the newest speech for the caption line, muted or not.
 *
 * Nothing here throws on a missing clip, a decode failure, or a missing sound device. A missing
 * clip plays nothing and is still recorded in the test log.
 *
 * Every speech promise ends. Cancelling, newer speech, muting, and dispose settle what is waiting
 * at once, even a clip still loading, and a clip that takes longer than CLIP_LOAD_DEADLINE_MS to
 * load counts as missing. Activities wait for speech before the next round, so a stuck clip must
 * never hold a child on a finished round.
 */

export interface AudioLogEntry {
  readonly kind: 'voice' | 'sfx';
  /** The string id for voice, or the effect name. */
  readonly name: string;
  /** For voice: the clip file name. */
  readonly clip?: string;
  /** For voice: false when no clip file exists for the string. */
  readonly found?: boolean;
  /** Milliseconds since the engine started, from the injected clock. */
  readonly at: number;
}

/** What the engine needs from the outside world. Tests replace each part at the I/O edge. */
export interface AudioEnvironment {
  /** Creates the Web Audio context on first use. Return null when audio is unavailable. */
  createContext: () => AudioContext | null;
  /** The URL of a bundled clip by file name, or undefined when no such clip exists. */
  clipUrl: (clip: string, locale?: Locale) => string | undefined;
  /** Reads a clip's bytes. */
  fetchClip: (url: string) => Promise<ArrayBuffer>;
  /** Monotonic milliseconds, for the test log and for how long a skipped line is still wanted. */
  now: () => number;
  /**
   * Calls `listener` when the app comes back or the child touches it, so a sound device that
   * sleep or a phone call left suspended is resumed. Returns a function that stops listening.
   */
  onWake?: (listener: () => void) => () => void;
}

export interface VolumeSettings {
  /** 0 to 1. */
  readonly voice: number;
  /** 0 to 1. */
  readonly effects: number;
  readonly muted: boolean;
}

const DEFAULT_VOLUME: VolumeSettings = Object.freeze({ voice: 1, effects: 0.6, muted: false });

/** A handle to a sound that plays until it is stopped, such as a brush stroke. */
export interface ContinuousSound {
  /** 0 to 1, how hard the action drives the sound. A brush passes its speed. */
  set(intensity: number): void;
  stop(): void;
}

/** Builds a synthesized effect on a context. See src/audio/sfx/. */
export type SfxPlayer = (context: AudioContext, output: AudioNode) => void;
export type ContinuousSfxFactory = (context: AudioContext, output: AudioNode) => ContinuousSound;

export interface SfxLibrary {
  readonly oneShots: Readonly<Record<SfxName, SfxPlayer>>;
  readonly continuous: Readonly<Record<ContinuousSfxName, ContinuousSfxFactory>>;
}

export interface AudioEngineOptions {
  readonly environment: AudioEnvironment;
  readonly sfx: SfxLibrary;
  /** Record a log of everything spoken and played. Turn on only when the app runs under test. */
  readonly testLog: boolean;
  readonly volume?: VolumeSettings | undefined;
}

interface SpeechOptions {
  /**
   * The words the caption shows instead of the text of what is spoken, such as when the text would
   * give an answer away. An empty list shows no words.
   */
  readonly caption?: readonly StringHandle[];
  /**
   * Told each string's index as its turn comes, so a screen can point at what is being said. It is
   * not called again once the speech is cancelled.
   */
  readonly onStart?: ((index: number) => void) | undefined;
  /** Overrides the engine's current locale for this utterance. */
  readonly locale?: Locale | undefined;
}

export interface AudioEngine {
  /** Speaks one string. Resolves when the clip ends, is cancelled or muted, or cannot play. */
  speak(handle: SpokenHandle, options?: SpeechOptions): Promise<void>;
  /** Speaks strings one after another, such as "Find the letter" then "b". */
  speakSequence(handles: readonly SpokenHandle[], options?: SpeechOptions): Promise<void>;
  /**
   * Names what the child points at or focuses. It never cuts off an instruction or feedback:
   * while one is loading, playing, or waiting for the sound device, the label is dropped. A new
   * label replaces an earlier one, and any other speech stops it. Labels have no caption.
   */
  speakLabel(label: SpokenHandle | readonly SpokenHandle[], options?: { readonly locale?: Locale }): Promise<void>;
  /** Stops all speech, a clip still loading included, and clears the caption. */
  cancelSpeech(): void;
  /** The active speech locale. */
  readonly locale: Locale;
  /** Changes the default locale used for speech and captions. */
  setLocale(locale: Locale): void;
  /** The words of the newest speech that was not a label, or an empty string. */
  readonly caption: string;
  /** The locale of the current caption, so the caption strip sets the right `lang`. */
  readonly captionLocale: Locale;
  /** Locale-tagged runs for the current caption, so mixed-language lines tag each run accurately. */
  readonly captionSpans: readonly CaptionSpan[];
  /**
   * Resolves handles for display using the exact same clip check and English fallback as speech
   * and captions, so visible instructions, captions, `lang`, and Replay always agree.
   */
  resolveLine(
    handles: readonly StringHandle[],
    options?: { readonly locale?: Locale },
  ): { readonly text: string; readonly locale: Locale; readonly spans: readonly CaptionSpan[] };
  /** Calls `listener` whenever the caption changes. Returns an unsubscribe function. */
  onCaptionChange(listener: () => void): () => void;
  /**
   * True while non-label speech is loading or playing (the same state `speechSettled` waits for).
   */
  readonly isSpeaking: boolean;
  /** Calls `listener` whenever `isSpeaking` changes. Returns an unsubscribe function. */
  onSpeakingChange(listener: () => void): () => void;
  /**
   * Resolves once no speech is in progress: the newest sequence ended, was cancelled, or could
   * not play. A sequence that starts while waiting is waited for too. Labels are not waited for.
   */
  speechSettled(): Promise<void>;
  /** Plays a short synthesized effect. */
  play(name: SfxName): void;
  /** Starts a continuous effect. The caller stops it; dispose stops any left running. */
  startContinuous(name: ContinuousSfxName): ContinuousSound;
  setVolume(volume: Partial<VolumeSettings>): void;
  readonly volume: VolumeSettings;
  /** Calls `listener` whenever the volume or mute changes. Returns an unsubscribe function. */
  onVolumeChange(listener: (volume: VolumeSettings) => void): () => void;
  /** Everything spoken and played, or undefined when the test log is off. */
  readonly testLog: readonly AudioLogEntry[] | undefined;
  /** Stops all sound and releases the audio context. */
  dispose(): Promise<void>;
}

/** How long after a clip's length to stop waiting for its end event. */
const END_MARGIN_SECONDS = 1;

/**
 * How long to wait for a suspended or interrupted AudioContext to resume before skipping a sound.
 * Short enough that a browser blocking autoplay before the first gesture never stalls a sequence,
 * and long enough for Electron's asynchronous resume IPC to finish on a cached clip or first tap.
 */
export const RESUME_DEADLINE_MS = 250;

/** Short fade when stopping a voice clip mid-speech, so cutting a clip never clicks. */
const VOICE_STOP_FADE_SECONDS = 0.006;

/** Smoothing time constant for live volume and mute changes, to avoid gain-step pops. */
const VOLUME_RAMP_TIME_CONSTANT = 0.015;

/**
 * How long fetching and decoding one clip may take before it counts as missing. A clip is a few
 * kilobytes of Opus read from the app's own files, which takes milliseconds even on a slow laptop.
 */
export const CLIP_LOAD_DEADLINE_MS = 5_000;

/**
 * How long a line that was skipped, because the sound device was still starting, is still worth
 * saying. A slow Bluetooth or HDMI device starts within a few seconds.
 */
const LATE_SPEECH_MS = 10_000;

/** About 32 MB of decoded samples. Older clips are dropped and decoded again when needed. */
const DECODED_CACHE_BYTES = 32 * 1024 * 1024;

/** Real time for the load deadline: loading runs in real time even when a test pins the kit clock. */
const realTime = systemScheduler();

const NOTHING = (): void => undefined;

const SILENT_CONTINUOUS: ContinuousSound = Object.freeze({ set: () => undefined, stop: () => undefined });

function clamp01(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

/** True when a context is neither active nor permanently closed (suspended or interrupted). */
function needsResume(context: AudioContext): boolean {
  return context.state !== 'running' && context.state !== 'closed';
}

interface Graph {
  readonly context: AudioContext;
  readonly master: GainNode;
  readonly voice: GainNode;
  readonly effects: GainNode;
}

interface PlayingVoice {
  readonly source: AudioBufferSourceNode;
  readonly gain: GainNode;
  readonly context: AudioContext;
  readonly finish: () => void;
  readonly disconnect: () => void;
}

interface CachedClip {
  readonly loading: Promise<AudioBuffer | null>;
  /** Zero until the clip is decoded. */
  bytes: number;
}

/** `blocked` when the sound device was not running, so the line was not heard. */
type SpeakOutcome = 'done' | 'blocked';

export function createAudioEngine(options: AudioEngineOptions): AudioEngine {
  const { environment, sfx } = options;
  const startedAt = environment.now();
  const log: AudioLogEntry[] | undefined = options.testLog ? [] : undefined;
  const listeners = new Set<(volume: VolumeSettings) => void>();
  // In order of last use, so the first entry is the one to drop.
  const decoded = new Map<string, CachedClip>();
  let decodedBytes = 0;
  let locale: Locale = DEFAULT_LOCALE;
  let caption = '';
  let captionLocale: Locale = DEFAULT_LOCALE;
  let captionSpans: readonly CaptionSpan[] = [];
  const captionListeners = new Set<() => void>();
  /** A line the sound device was not ready for, said again once it runs. */
  let late: {
    readonly handles: readonly SpokenHandle[];
    readonly at: number;
    readonly locale: Locale;
    readonly onStart: (index: number) => void;
  } | null = null;
  let volume: VolumeSettings = { ...DEFAULT_VOLUME, ...options.volume };
  let graph: Graph | null | undefined;
  let current: PlayingVoice | undefined;
  const running = new Set<ContinuousSound>();
  // Bumped by every speak and cancel, so a sequence or a slow decode knows it was superseded.
  let speechGeneration = 0;
  // Bumped when muting or turning effects to zero, so a pending first-gesture SFX never plays late.
  let effectsGeneration = 0;
  /** Ends the newest sequence's wait at once, whatever its clip is doing. */
  let abortSpeech: () => void = NOTHING;
  /** The newest sequence while it runs, so speechSettled can wait for it. */
  let speaking: Promise<void> | null = null;
  const speakingListeners = new Set<() => void>();

  function setSpeaking(next: Promise<void> | null): void {
    const before = speaking !== null;
    speaking = next;
    if ((next !== null) !== before) {
      for (const listener of speakingListeners) listener();
    }
  }

  function record(entry: Omit<AudioLogEntry, 'at'>): void {
    log?.push({ ...entry, at: environment.now() - startedAt });
  }

  function ensureGraph(): Graph | null {
    if (graph !== undefined) return graph;
    let context: AudioContext | null = null;
    try {
      context = environment.createContext();
    } catch {
      context = null;
    }
    if (context === null) {
      graph = null;
      return graph;
    }
    const master = context.createGain();
    const voice = context.createGain();
    const effects = context.createGain();
    voice.connect(master);
    effects.connect(master);
    master.connect(context.destination);
    context.addEventListener('statechange', () => sayLateLine(context));
    graph = { context, master, voice, effects };
    applyVolume(graph, true);
    return graph;
  }

  function applyVolume(target: Graph, immediate = false): void {
    const masterValue = volume.muted ? 0 : 1;
    const voiceValue = clamp01(volume.voice);
    const effectsValue = clamp01(volume.effects);
    if (immediate) {
      target.master.gain.value = masterValue;
      target.voice.gain.value = voiceValue;
      target.effects.gain.value = effectsValue;
      return;
    }
    const now = target.context.currentTime;
    target.master.gain.setTargetAtTime(masterValue, now, VOLUME_RAMP_TIME_CONSTANT);
    target.voice.gain.setTargetAtTime(voiceValue, now, VOLUME_RAMP_TIME_CONSTANT);
    target.effects.gain.setTargetAtTime(effectsValue, now, VOLUME_RAMP_TIME_CONSTANT);
  }

  function resume(target: Graph): Promise<void> {
    // Chromium may start a context suspended until the first user gesture, and macOS/iOS/Chromium
    // may leave it interrupted after sleep or an audio-device change. Returning the promise lets
    // callers wait briefly for an async resume. A rejected resume leaves the sound silent, not broken.
    if (needsResume(target.context)) {
      return target.context.resume().catch(() => undefined);
    }
    return Promise.resolve();
  }

  function playOneShot(target: Graph, name: SfxName): void {
    try {
      sfx.oneShots[name](target.context, target.effects);
    } catch {
      // An effect that fails to build must never break the activity.
    }
  }

  async function playAfterResume(target: Graph, name: SfxName, generation: number): Promise<void> {
    try {
      await withDeadline(resume(target), RESUME_DEADLINE_MS, realTime, 'Resuming audio');
    } catch {
      return;
    }
    if (generation !== effectsGeneration || graph !== target || volume.muted || clamp01(volume.effects) <= 0) return;
    if (target.context.state !== 'running') return;
    playOneShot(target, name);
  }

  function evict(keep: CachedClip): void {
    for (const [clip, entry] of decoded) {
      if (decodedBytes <= DECODED_CACHE_BYTES) return;
      if (entry === keep || entry.bytes === 0) continue;
      decoded.delete(clip);
      decodedBytes -= entry.bytes;
    }
  }

  function decode(target: Graph, clip: string, url: string): Promise<AudioBuffer | null> {
    const cached = decoded.get(clip);
    if (cached !== undefined) {
      decoded.delete(clip);
      decoded.set(clip, cached);
      return cached.loading;
    }
    const entry: CachedClip = {
      bytes: 0,
      loading: withDeadline(
        Promise.resolve(url)
          .then((from) => environment.fetchClip(from))
          .then((bytes) => target.context.decodeAudioData(bytes)),
        CLIP_LOAD_DEADLINE_MS,
        realTime,
        `Loading the clip ${clip}`,
      ).then(
        (buffer) => {
          entry.bytes = buffer.length * buffer.numberOfChannels * Float32Array.BYTES_PER_ELEMENT;
          decodedBytes += entry.bytes;
          evict(entry);
          return buffer;
        },
        () => {
          // Forget the failure so a later call can try again. A load that timed out may still
          // finish; nothing waits for it, and the next call starts its own.
          decoded.delete(clip);
          return null;
        },
      ),
    };
    decoded.set(clip, entry);
    return entry.loading;
  }

  function stopCurrent(): void {
    const playing = current;
    current = undefined;
    if (playing === undefined) return;
    const now = playing.context.currentTime;
    try {
      playing.gain.gain.setValueAtTime(playing.gain.gain.value, now);
      playing.gain.gain.linearRampToValueAtTime(0, now + VOICE_STOP_FADE_SECONDS);
      playing.source.stop(now + VOICE_STOP_FADE_SECONDS);
    } catch {
      // Already stopped: disconnect immediately since no ended event will arrive.
      playing.disconnect();
    }
    playing.finish();
  }

  /** Ends the speech in progress: the clip playing, the clip loading, and the rest of the sequence. */
  function silence(notify = true): void {
    speechGeneration += 1;
    late = null;
    if (notify) setSpeaking(null);
    else speaking = null;
    stopCurrent();
    abortSpeech();
  }

  function setCaption(next: string, nextLocale: Locale = locale, nextSpans: readonly CaptionSpan[] = []): void {
    const spansSame =
      nextSpans.length === captionSpans.length &&
      nextSpans.every(
        (span, index) => span.text === captionSpans[index]?.text && span.locale === captionSpans[index]?.locale,
      );
    if (next === caption && nextLocale === captionLocale && spansSame) return;
    caption = next;
    captionLocale = nextLocale;
    captionSpans = nextSpans;
    for (const listener of captionListeners) listener();
  }

  function buildCaption(
    handles: readonly StringHandle[],
    activeLocale: Locale,
    resolvedByHandle?: ReadonlyMap<SpokenHandle, ResolvedSpoken>,
  ): { text: string; locale: Locale; spans: readonly CaptionSpan[] } {
    if (handles.length === 0) return { text: '', locale: activeLocale, spans: [] };
    const raw = handles.map((handle) => {
      if (handle.kind === 'spoken') {
        const reused = resolvedByHandle?.get(handle);
        if (reused !== undefined) return { text: reused.text, locale: reused.locale };
      }
      return resolveCaptionHandle(handle, activeLocale, environment.clipUrl);
    });
    const firstLocale = raw[0]?.locale ?? activeLocale;
    if (raw.every((item) => item.locale === firstLocale)) {
      const text = joinSpoken(
        raw.map((item) => item.text),
        firstLocale,
      );
      return { text, locale: firstLocale, spans: text === '' ? [] : [{ text, locale: firstLocale }] };
    }
    const grouped: Array<{ locale: Locale; texts: string[] }> = [];
    for (const item of raw) {
      const last = grouped.at(-1);
      if (last !== undefined && last.locale === item.locale) last.texts.push(item.text);
      else grouped.push({ locale: item.locale, texts: [item.text] });
    }
    const spans = grouped.map((group) => ({
      text: joinSpoken(group.texts, group.locale),
      locale: group.locale,
    }));
    const text = spans.map((span) => span.text).join(' ');
    return { text, locale: firstLocale, spans };
  }

  function recordVoice(handle: SpokenHandle, resolved: ResolvedSpoken): void {
    record({ kind: 'voice', name: handle.id, clip: resolved.clip, found: resolved.url !== undefined });
  }

  async function speakOne(resolved: ResolvedSpoken, generation: number, aborted: Promise<void>): Promise<SpeakOutcome> {
    // A muted voice has nothing to wait for: no one would hear it.
    if (resolved.url === undefined || volume.muted) return 'done';
    const target = ensureGraph();
    if (target === null) return 'done';
    const resuming = resume(target);
    const buffer = await decode(target, resolved.clip, resolved.url);
    if (buffer === null || generation !== speechGeneration) return 'done';
    if (needsResume(target.context)) {
      await Promise.race([
        withDeadline(resuming, RESUME_DEADLINE_MS, realTime, 'Resuming audio').catch(() => undefined),
        aborted,
      ]);
    }
    if (generation !== speechGeneration) return 'done';
    // A context the browser keeps suspended or interrupted, such as before the first click in the
    // browser build, would hold the clip forever. Skip it so a sequence never stalls.
    if (target.context.state !== 'running') return target.context.state === 'closed' ? 'done' : 'blocked';

    await new Promise<void>((resolve) => {
      const source = target.context.createBufferSource();
      const clipGain = target.context.createGain();
      source.buffer = buffer;
      source.connect(clipGain);
      clipGain.connect(target.voice);
      let finished = false;
      let disconnected = false;
      const disconnect = () => {
        if (disconnected) return;
        disconnected = true;
        source.disconnect();
        clipGain.disconnect();
      };
      // If the end event never arrives, for example because the system suspended audio mid-clip,
      // settle anyway a little after the clip's length.
      const fallback = setTimeout(
        () => {
          disconnect();
          finish();
        },
        (buffer.duration + END_MARGIN_SECONDS) * 1000,
      );
      const finish = () => {
        if (finished) return;
        finished = true;
        clearTimeout(fallback);
        if (current?.source === source) current = undefined;
        resolve();
      };
      source.addEventListener(
        'ended',
        () => {
          disconnect();
          finish();
        },
        { once: true },
      );
      current = { source, gain: clipGain, context: target.context, finish, disconnect };
      source.start();
    });
    return 'done';
  }

  interface Delivery {
    /** False for a late line, so the log does not list it twice. */
    readonly log: boolean;
    /** False for a label: it is not waited for, and not said late. */
    readonly important: boolean;
    /** Told each string's index as its turn comes. */
    readonly onStart?: ((index: number) => void) | undefined;
  }

  /** Stops what is speaking and speaks `handles` in order. */
  async function sayInOrder(
    handles: readonly SpokenHandle[],
    delivery: Delivery & {
      readonly locale: Locale;
      readonly resolved?: readonly ResolvedSpoken[];
    },
  ): Promise<void> {
    const resolvedList =
      delivery.resolved ?? handles.map((handle) => resolveSpoken(handle, delivery.locale, environment.clipUrl));
    const wasSpeaking = speaking !== null;
    silence(false);
    const generation = speechGeneration;
    const aborted = new Promise<void>((resolve) => {
      abortSpeech = resolve;
    });
    const run = (async () => {
      for (const [index, handle] of handles.entries()) {
        if (generation !== speechGeneration) return;
        const resolved = resolvedList[index] ?? resolveSpoken(handle, delivery.locale, environment.clipUrl);
        if (delivery.log) recordVoice(handle, resolved);
        delivery.onStart?.(index);
        // A clip still loading when speech stops is left to finish on its own; it sees the newer
        // generation and plays nothing.
        const outcome = await Promise.race([speakOne(resolved, generation, aborted), aborted]);
        if (outcome === 'blocked' && generation === speechGeneration) {
          // The device will not be ready for the rest either, so keep the line whole.
          if (delivery.log) {
            for (const [offset, rest] of handles.slice(index + 1).entries()) {
              const restResolved =
                resolvedList[index + 1 + offset] ?? resolveSpoken(rest, delivery.locale, environment.clipUrl);
              recordVoice(rest, restResolved);
            }
          }
          if (delivery.important) {
            late = {
              handles: handles.slice(index),
              at: environment.now(),
              locale: delivery.locale,
              onStart: (rest) => delivery.onStart?.(index + rest),
            };
          }
          return;
        }
      }
    })();
    if (delivery.important) {
      speaking = run;
      if (!wasSpeaking) for (const listener of speakingListeners) listener();
    } else if (wasSpeaking) {
      for (const listener of speakingListeners) listener();
    }
    try {
      await run;
    } finally {
      if (speaking === run) setSpeaking(null);
    }
  }

  function lateLineWaiting(): boolean {
    if (late !== null && environment.now() - late.at > LATE_SPEECH_MS) late = null;
    return late !== null;
  }

  function sayLateLine(context: AudioContext): void {
    if (context.state !== 'running' || !lateLineWaiting() || late === null) return;
    void sayInOrder(late.handles, { log: false, important: true, locale: late.locale, onStart: late.onStart });
  }

  const stopWaking = environment.onWake?.(() => {
    if (graph) void resume(graph);
  });

  const engine: AudioEngine = {
    speak(handle, speech) {
      return engine.speakSequence([handle], speech);
    },

    speakSequence(handles, speech) {
      const activeLocale = speech?.locale ?? locale;
      const resolved = handles.map((handle) => resolveSpoken(handle, activeLocale, environment.clipUrl));
      const resolvedByHandle = new Map<SpokenHandle, ResolvedSpoken>();
      for (const [index, handle] of handles.entries()) {
        const entry = resolved[index];
        if (entry !== undefined) resolvedByHandle.set(handle, entry);
      }
      const nextCaption = buildCaption(speech?.caption ?? handles, activeLocale, resolvedByHandle);
      setCaption(nextCaption.text, nextCaption.locale, nextCaption.spans);
      return sayInOrder(handles, {
        log: true,
        important: true,
        locale: activeLocale,
        resolved,
        onStart: speech?.onStart,
      });
    },

    speakLabel(label, labelOptions) {
      if (speaking !== null || lateLineWaiting()) return Promise.resolve();
      const handles: readonly SpokenHandle[] = Array.isArray(label) ? label : [label];
      return sayInOrder(handles, { log: true, important: false, locale: labelOptions?.locale ?? locale });
    },

    get locale() {
      return locale;
    },

    setLocale(next) {
      locale = next;
    },

    get caption() {
      return caption;
    },

    get captionLocale() {
      return captionLocale;
    },

    get captionSpans() {
      return captionSpans;
    },

    resolveLine(handles, resolveOptions) {
      return buildCaption(handles, resolveOptions?.locale ?? locale);
    },

    onCaptionChange(listener) {
      captionListeners.add(listener);
      return () => captionListeners.delete(listener);
    },

    get isSpeaking() {
      return speaking !== null;
    },

    onSpeakingChange(listener) {
      speakingListeners.add(listener);
      return () => speakingListeners.delete(listener);
    },

    async speechSettled() {
      while (speaking !== null) {
        const waiting = speaking;
        // speakOne never rejects, so neither does a sequence; the catch keeps the loop safe.
        await waiting.catch(() => undefined);
        if (speaking === waiting) setSpeaking(null);
      }
    },

    cancelSpeech() {
      silence();
      setCaption('');
    },

    play(name) {
      record({ kind: 'sfx', name });
      if (volume.muted || clamp01(volume.effects) <= 0) return;
      const target = ensureGraph();
      if (target === null) return;
      if (target.context.state === 'running') {
        playOneShot(target, name);
        return;
      }
      if (!needsResume(target.context)) return;
      // Wait briefly for an async resume so the first gesture's sound plays instead of being
      // dropped, without scheduling stale oscillators on a suspended context or bursting later.
      void playAfterResume(target, name, effectsGeneration);
    },

    startContinuous(name) {
      record({ kind: 'sfx', name });
      if (volume.muted || clamp01(volume.effects) <= 0) return SILENT_CONTINUOUS;
      const target = ensureGraph();
      if (target === null) return SILENT_CONTINUOUS;
      // Do not start a looping noise source while the context is suspended or interrupted: it
      // would hold a phantom node and burst when audio resumes. Trigger resume for the next stroke.
      if (target.context.state !== 'running') {
        void resume(target);
        return SILENT_CONTINUOUS;
      }
      let sound: ContinuousSound;
      try {
        sound = sfx.continuous[name](target.context, target.effects);
      } catch {
        return SILENT_CONTINUOUS;
      }
      running.add(sound);
      return {
        set: (intensity) => sound.set(intensity),
        stop: () => {
          running.delete(sound);
          sound.stop();
        },
      };
    },

    setVolume(change) {
      volume = { ...volume, ...change };
      // Muting ends speech in progress. Speech asked for while muted plays nothing; see speakOne.
      if (volume.muted) silence();
      if (volume.muted || clamp01(volume.effects) <= 0) effectsGeneration += 1;
      if (graph) applyVolume(graph);
      for (const listener of listeners) listener(volume);
    },

    get volume() {
      return volume;
    },

    onVolumeChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    get testLog() {
      return log;
    },

    async dispose() {
      engine.cancelSpeech();
      stopWaking?.();
      captionListeners.clear();
      speakingListeners.clear();
      for (const sound of running) sound.stop();
      running.clear();
      listeners.clear();
      const closing = graph;
      graph = null;
      if (closing) await closing.context.close().catch(() => undefined);
    },
  };
  return engine;
}
