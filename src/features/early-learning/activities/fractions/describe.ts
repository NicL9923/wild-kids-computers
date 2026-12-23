import { t } from '../../../../core/strings/defineStrings.ts';
import { numberHandle } from '../../../../core/strings/shared/index.ts';
import type { Picture } from './level.ts';
import { strings } from './strings.ts';

/**
 * What a screen reader hears for a picture: "A circle cut into 3 equal parts, 2 shaded". It
 * says what the picture shows, as a child sees it, and never the fraction, which is the answer.
 */
export function describePicture(picture: Picture): string {
  const parts = picture.fraction === null ? strings.unequalParts : strings.equalParts;
  const cut = [t(strings[picture.shape]), t(strings.cutInto), t(numberHandle(picture.parts.length)), t(parts)];
  return `${cut.join(' ')}, ${t(numberHandle(picture.shaded.length))} ${t(strings.shaded)}`;
}
