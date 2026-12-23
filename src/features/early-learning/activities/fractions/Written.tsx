import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { numberHandle } from '../../../../core/strings/shared/index.ts';
import type { Fraction } from './level.ts';

/**
 * A fraction written with the numerator over the denominator. Assistive technology reads its
 * name, such as "two thirds", instead of two separate numbers.
 */
export function Written({ fraction, name }: { fraction: Fraction; name: SpokenHandle | string }) {
  return (
    <>
      <span className='fraction-written' aria-hidden='true'>
        <span>{t(numberHandle(fraction.numerator))}</span>
        <span className='fraction-line' />
        <span>{t(numberHandle(fraction.denominator))}</span>
      </span>
      <span className='wk-visually-hidden'>{typeof name === 'string' ? name : t(name)}</span>
    </>
  );
}
