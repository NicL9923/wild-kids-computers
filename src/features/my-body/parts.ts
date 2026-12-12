/**
 * The body pictures the My body activities share. External parts and the simple inside parts are
 * named in speech. Habits and sense cues are pictures only; their words live with the activity.
 * Nothing here is reproductive anatomy, and no picture shows blood, injury, or illness.
 */

export const EXTERNAL = [
  'head',
  'hair',
  'eyes',
  'ears',
  'nose',
  'mouth',
  'arm',
  'hand',
  'tummy',
  'leg',
  'foot',
] as const;

export type ExternalId = (typeof EXTERNAL)[number];

/** Parts a young child meets first: the ones they can point to on their own body. */
export const FAMILIAR_EXTERNAL = [
  'head',
  'eyes',
  'mouth',
  'hand',
  'tummy',
  'foot',
] as const satisfies readonly ExternalId[];

export const ORGANS = ['heart', 'lungs', 'brain', 'stomach', 'bones', 'muscles'] as const;

export type OrganId = (typeof ORGANS)[number];

/** The jobs a 3-year-old can match: beat, breathe, and food. */
export const FAMILIAR_ORGANS = ['heart', 'lungs', 'stomach'] as const satisfies readonly OrganId[];

export type BodyPartId = ExternalId | OrganId;

export const HABITS = ['wash', 'brush', 'drink', 'sleep', 'move', 'eat'] as const;

export type HabitId = (typeof HABITS)[number];

/** The habits with the plainest pictures: water, sleep, washing, and food. */
export const FAMILIAR_HABITS = ['wash', 'drink', 'sleep', 'eat'] as const satisfies readonly HabitId[];

const CUES = ['sun', 'drum', 'flower', 'apple', 'blanket'] as const;

export type CueId = (typeof CUES)[number];

export const SENSES = ['see', 'hear', 'smell', 'taste', 'touch'] as const;

export type SenseId = (typeof SENSES)[number];

/**
 * The part a child can point to for each sense. Taste uses the mouth and touch uses the hands:
 * the tongue and the skin are the fuller story, and these are the parts the youngest can find.
 */
export const SENSE_PART = {
  see: 'eyes',
  hear: 'ears',
  smell: 'nose',
  taste: 'mouth',
  touch: 'hand',
} as const satisfies Record<SenseId, ExternalId>;

export const SENSE_CUE = {
  see: 'sun',
  hear: 'drum',
  smell: 'flower',
  taste: 'apple',
  touch: 'blanket',
} as const satisfies Record<SenseId, CueId>;

export const SENSE_PARTS: readonly ExternalId[] = SENSES.map((sense) => SENSE_PART[sense]);

/** How many complexions the people pictures use. A round picks one; it is never the clue. */
export const SKIN_TONES = 4;

export type PictureId = BodyPartId | HabitId | CueId;
