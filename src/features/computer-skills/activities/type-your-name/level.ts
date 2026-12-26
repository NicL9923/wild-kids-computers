import { createRandom } from '../../../../core/activityKit/random.ts';
import type { Band } from '../../../../core/bands.ts';

export type NameShowcase = 'door-sign' | 'flag' | 'boat';
type NameHelp = 'key' | 'row' | 'none';

export interface NameLevel {
  readonly sampleName: string;
  readonly showcase: NameShowcase;
  readonly help: NameHelp;
}

export const SHOWCASES: readonly NameShowcase[] = ['door-sign', 'flag', 'boat'];

export const SAMPLE_NAMES: readonly string[] = ['Fox', 'Bear', 'Deer', 'Otter', 'Duck', 'Robin', 'Panda', 'Owl'];

export const DONE_PAUSE_MS = 1600;

export function baseChar(char: string): string {
  const stripped = char.normalize('NFD').replaceAll(/\p{Diacritic}/gu, '');
  return stripped.length > 0 ? (stripped[0] ?? char) : char;
}

/** Whether a typed character matches the expected character in a name. */
export function matchesNameChar(typed: string, want: string, allowAnyCase: boolean): boolean {
  if (typed === want) return true;
  if (allowAnyCase && typed.toLowerCase() === want.toLowerCase()) return true;
  const baseWant = baseChar(want);
  const baseTyped = baseChar(typed);
  if (baseTyped === baseWant) return true;
  return allowAnyCase && baseTyped.toLowerCase() === baseWant.toLowerCase();
}

export function generateLevel(seed: number, difficulty: number, band: Band): NameLevel {
  const max = band === 'band-3-5' ? 3 : 5;
  if (!Number.isInteger(difficulty) || difficulty < 1 || difficulty > max) {
    throw new RangeError(`Type your name has difficulty 1 to ${String(max)} for ${band}, not ${String(difficulty)}.`);
  }
  const random = createRandom(seed);
  const help: NameHelp = band === 'band-3-5' ? 'key' : difficulty <= 2 ? 'key' : difficulty <= 4 ? 'row' : 'none';
  return {
    sampleName: random.pick(SAMPLE_NAMES),
    showcase: random.pick(SHOWCASES),
    help,
  };
}
