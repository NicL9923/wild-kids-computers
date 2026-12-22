/** Where newer versions are listed. Shown as text and as a QR code; the app never opens it. */
export const RELEASES_ADDRESS = 'https://github.com/NicL9923/wild-kids-computers/releases';

/** Replaced by the build with its day, YYYY-MM-DD. */
declare const WK_BUILD_DATE: string;
export const BUILD_DATE: string = WK_BUILD_DATE;

/** After how long the app says its age. */
const OLD_AFTER_MONTHS = 6;

/**
 * How many whole months old a build is by the computer's clock, once that is more than six
 * months; otherwise null. A clock set before the build says nothing.
 */
export function monthsOld(buildDate: string, now: Date): number | null {
  const [year = 0, month = 1, day = 1] = buildDate.split('-').map(Number);
  const months = (now.getFullYear() - year) * 12 + now.getMonth() + 1 - month - (now.getDate() < day ? 1 : 0);
  const past = months > OLD_AFTER_MONTHS || (months === OLD_AFTER_MONTHS && now.getDate() !== day);
  return past ? months : null;
}
