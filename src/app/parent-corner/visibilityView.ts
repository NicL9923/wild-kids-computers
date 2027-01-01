import { isBandAtLeast, type Band } from '../../core/bands.ts';
import type { EarlyLearningGroup, ModulePlaceId } from '../../core/activityKit/moduleIds.ts';
import type { StringHandle } from '../../core/strings/defineStrings.ts';
import { strings as shellStrings } from '../../activityShell/strings.ts';
import { strings as homeStrings } from '../home/strings.ts';
import { strings } from './strings.ts';

/** Normalizes text for accent- and case-insensitive search in English and Spanish. */
export function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replaceAll(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase()
    .trim();
}

export function matchesSearch(text: string, normalizedQuery: string): boolean {
  if (normalizedQuery === '') return true;
  return normalizeSearch(text).includes(normalizedQuery);
}

/** Localized display label handle for a top-level place in the parent corner. */
export function placeTitleHandle(place: ModulePlaceId, band: Band): StringHandle {
  switch (place) {
    case 'field-guide':
      return strings['place-field-guide'];
    case 'early-learning':
      return isBandAtLeast(band, 'band-9-12')
        ? homeStrings['place-early-learning-older']
        : homeStrings['place-early-learning'];
    case 'paint-studio':
      return homeStrings['place-paint-studio'];
    case 'toy-desktop':
      return homeStrings['place-toy-desktop'];
    case 'computer-skills':
      return homeStrings['place-computer-skills'];
    case 'robot-painter':
      return homeStrings['place-robot-painter'];
    case 'life-prep':
      return homeStrings['place-life-prep'];
  }
}

/** Localized display label handle for an early-learning group. */
export function groupTitleHandle(group: EarlyLearningGroup): StringHandle {
  return shellStrings[`group-${group}`];
}
