import type { SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { numberHandle, ordinals } from '../../../../core/strings/shared/index.ts';
import type { Fraction } from '../fractions/level.ts';
import { fractionName } from '../fractions/names.ts';
import { strings } from './strings.ts';

const PLURALS: Readonly<Partial<Record<number, SpokenHandle>>> = {
  2: strings.halves,
  3: strings.thirds,
  4: strings.fourths,
  5: strings.fifths,
  6: strings.sixths,
  8: strings.eighths,
  9: strings.ninths,
  10: strings.tenths,
  12: strings.twelfths,
};

const SINGULARS: Readonly<Partial<Record<number, SpokenHandle>>> = {
  9: ordinals.ninth,
  10: ordinals.tenth,
  12: strings.twelfth,
};

/** The parts of a whole cut into `denominator`, such as "sixths". */
export function partsName(denominator: number): SpokenHandle {
  const name = PLURALS[denominator];
  if (name === undefined) throw new RangeError(`No name for parts of ${String(denominator)}.`);
  return name;
}

/** A fraction said aloud. Past eighths, its two halves are said one after the other. */
export function spokenFraction(fraction: Fraction): readonly SpokenHandle[] {
  if (fraction.denominator <= 8) return [fractionName(fraction)];
  const single = fraction.numerator === 1 ? SINGULARS[fraction.denominator] : partsName(fraction.denominator);
  if (single === undefined) throw new RangeError(`No name for parts of ${String(fraction.denominator)}.`);
  return [numberHandle(fraction.numerator), single];
}
