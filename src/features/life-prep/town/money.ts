/**
 * Whole-cent money math and formatting for the pretend town of Cedar Creek.
 * Every dollar figure is stored as an integer number of cents so rounding rules stay explicit.
 */

const MINUS = '−';

/** Formats an integer cent amount as `$1,234.56` (or `−$1,234.56` when negative). */
export function formatCents(cents: number): string {
  const rounded = Math.round(cents);
  const sign = rounded < 0 ? MINUS : '';
  const abs = Math.abs(rounded);
  const dollars = Math.floor(abs / 100);
  const rem = abs % 100;
  return `${sign}$${dollars.toLocaleString('en-US')}.${String(rem).padStart(2, '0')}`;
}

/** Formats an integer cent amount as whole dollars `$1,234` when exact, or `$1,234.50` otherwise. */
export function formatDollars(cents: number): string {
  const rounded = Math.round(cents);
  if (rounded % 100 !== 0) return formatCents(rounded);
  const sign = rounded < 0 ? MINUS : '';
  const dollars = Math.abs(rounded) / 100;
  return `${sign}$${dollars.toLocaleString('en-US')}`;
}

/** Formats a signed delta (`+$25.00` or `−$25.00`). */
export function formatSignedCents(cents: number): string {
  const rounded = Math.round(cents);
  if (rounded > 0) return `+${formatCents(rounded)}`;
  return formatCents(rounded);
}

/** Multiplies cents by basis points (100 bps = 1%), rounding half away from zero to whole cents. */
export function bpsOfCents(cents: number, bps: number): number {
  const raw = (cents * bps) / 10_000;
  return raw >= 0 ? Math.floor(raw + 0.5) : -Math.floor(-raw + 0.5);
}

/** Computes exact unit price in cents per unit (rounded to nearest tenth of a cent as tenths). */
export function unitPriceCents(priceCents: number, units: number): number {
  if (units <= 0) throw new RangeError('units must be positive');
  return Math.round((priceCents * 10) / units) / 10;
}

/** Formats a unit price like `$0.24 / oz` or `$1.15 / lb`. */
export function formatUnitPrice(priceCents: number, units: number, unitLabel: string): string {
  const perUnit = priceCents / units;
  const formatted = `$${(perUnit / 100).toFixed(2)}`;
  return `${formatted}/${unitLabel}`;
}

/** Formats basis points as a percentage string, such as `18%` or `6.2%`. */
export function formatBps(bps: number): string {
  const pct = bps / 100;
  return Number.isInteger(pct) ? `${String(pct)}%` : `${String(Number(pct.toFixed(2)))}%`;
}
