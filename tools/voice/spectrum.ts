/**
 * Short-time measurements of speech: level, spectrum, and periodicity, frame by frame. The held
 * letter sounds are built and checked with these.
 */

/** Analysis window, about 43 ms at 24 kHz. A power of two, for the transform. */
const FFT_SIZE = 1024;
const BAND_COUNT = 20;
const BAND_LOW_HZ = 80;
const BAND_HIGH_HZ = 11_000;
/** Energy above this counts as hiss. */
const HIGH_HZ = 3_000;
/** The pitch range a voice can have. */
const PITCH_LOW_HZ = 80;
const PITCH_HIGH_HZ = 400;

export interface Frame {
  /** RMS of the window, in dBFS. */
  readonly db: number;
  /** Energy in each log-spaced band, in dB. */
  readonly bands: readonly number[];
  /** Share of the energy above 3 kHz, 0 to 1. */
  readonly highShare: number;
  /** How much the window repeats at a voice's pitch, 0 for noise to 1 for a pure tone. */
  readonly periodicity: number;
}

/** In-place radix-2 fast Fourier transform. Both arrays must have a power-of-two length. */
function fft(real: Float64Array, imaginary: Float64Array): void {
  const length = real.length;
  for (let index = 1, reversed = 0; index < length; index += 1) {
    let bit = length >> 1;
    for (; (reversed & bit) !== 0; bit >>= 1) reversed ^= bit;
    reversed ^= bit;
    if (index < reversed) {
      [real[index], real[reversed]] = [real[reversed] ?? 0, real[index] ?? 0];
      [imaginary[index], imaginary[reversed]] = [imaginary[reversed] ?? 0, imaginary[index] ?? 0];
    }
  }
  for (let size = 2; size <= length; size <<= 1) {
    const angle = (-2 * Math.PI) / size;
    for (let start = 0; start < length; start += size) {
      for (let offset = 0; offset < size / 2; offset += 1) {
        const cos = Math.cos(angle * offset);
        const sin = Math.sin(angle * offset);
        const low = start + offset;
        const high = low + size / 2;
        const highReal = real[high] ?? 0;
        const highImaginary = imaginary[high] ?? 0;
        const turnedReal = highReal * cos - highImaginary * sin;
        const turnedImaginary = highReal * sin + highImaginary * cos;
        real[high] = (real[low] ?? 0) - turnedReal;
        imaginary[high] = (imaginary[low] ?? 0) - turnedImaginary;
        real[low] = (real[low] ?? 0) + turnedReal;
        imaginary[low] = (imaginary[low] ?? 0) + turnedImaginary;
      }
    }
  }
}

/** The strongest normalized autocorrelation at a lag inside the pitch range. */
function periodicityOf(window: Float32Array, sampleRate: number): number {
  let best = 0;
  const shortest = Math.floor(sampleRate / PITCH_HIGH_HZ);
  const longest = Math.min(Math.ceil(sampleRate / PITCH_LOW_HZ), window.length - 1);
  for (let lag = shortest; lag <= longest; lag += 1) {
    let product = 0;
    let early = 0;
    let late = 0;
    for (let index = 0; index + lag < window.length; index += 1) {
      const a = window[index] ?? 0;
      const b = window[index + lag] ?? 0;
      product += a * b;
      early += a * a;
      late += b * b;
    }
    if (early > 0 && late > 0) best = Math.max(best, product / Math.sqrt(early * late));
  }
  return best;
}

function toDb(energy: number): number {
  return 10 * Math.log10(energy + 1e-12);
}

function frameAt(samples: Float32Array, sampleRate: number, start: number): Frame {
  const window = samples.subarray(start, start + FFT_SIZE);
  const real = new Float64Array(FFT_SIZE);
  let squares = 0;
  for (let index = 0; index < window.length; index += 1) {
    const sample = window[index] ?? 0;
    squares += sample * sample;
    real[index] = sample * (0.5 - 0.5 * Math.cos((2 * Math.PI * index) / FFT_SIZE));
  }
  const imaginary = new Float64Array(FFT_SIZE);
  fft(real, imaginary);

  const energies = Array.from({ length: BAND_COUNT }, () => 0);
  const ratio = Math.log(BAND_HIGH_HZ / BAND_LOW_HZ);
  let total = 0;
  let high = 0;
  for (let bin = 1; bin < FFT_SIZE / 2; bin += 1) {
    const frequency = (bin * sampleRate) / FFT_SIZE;
    const energy = (real[bin] ?? 0) ** 2 + (imaginary[bin] ?? 0) ** 2;
    total += energy;
    if (frequency >= HIGH_HZ) high += energy;
    if (frequency < BAND_LOW_HZ || frequency >= BAND_HIGH_HZ) continue;
    const band = Math.floor((Math.log(frequency / BAND_LOW_HZ) / ratio) * BAND_COUNT);
    energies[band] = (energies[band] ?? 0) + energy;
  }
  return {
    db: toDb(squares / Math.max(1, window.length)),
    bands: energies.map(toDb),
    highShare: total > 0 ? high / total : 0,
    periodicity: periodicityOf(window, sampleRate),
  };
}

/** One frame every `hopMs`, each about 43 ms long. */
export function analyze(samples: Float32Array, sampleRate: number, hopMs: number): Frame[] {
  const hop = Math.round((sampleRate * hopMs) / 1000);
  const frames: Frame[] = [];
  for (let start = 0; start + FFT_SIZE <= samples.length; start += hop) {
    frames.push(frameAt(samples, sampleRate, start));
  }
  return frames;
}

/** The middle value of each band across the frames. */
export function medianBands(frames: readonly Frame[]): number[] {
  return Array.from({ length: BAND_COUNT }, (_, band) => median(frames.map((frame) => frame.bands[band] ?? 0)));
}

export function median(values: readonly number[]): number {
  const sorted = values.toSorted((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

/**
 * How far one spectrum's shape is from another's, in dB: the mean difference over the bands that
 * carry sound in either one, after removing the overall level. 0 is the same color of sound.
 */
export function spectralDistance(a: readonly number[], b: readonly number[]): number {
  const floor = Math.max(...a, ...b) - 30;
  const pairs = a.map((value, band) => [value, b[band] ?? 0] as const).filter(([x, y]) => x > floor || y > floor);
  const shift = pairs.reduce((sum, [x, y]) => sum + (x - y), 0) / pairs.length;
  return pairs.reduce((sum, [x, y]) => sum + Math.abs(x - y - shift), 0) / pairs.length;
}
