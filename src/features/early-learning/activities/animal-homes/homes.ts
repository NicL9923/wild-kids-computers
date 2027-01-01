import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';

/**
 * Animals and where they live, authored by hand. Each animal has the home a child learns for it
 * first, and also every other home on this list where it really lives or often stays. A round
 * never shows an animal together with a second home it could fit, so every match is the only
 * right one. `homes.test.ts` checks the table.
 *
 * Eastern cottontail rabbits do not dig burrows, so burrows use foxes and earthworms instead.
 * Birds build nests to keep eggs and babies safe rather than living in them all year.
 */

export const HOMES = [
  'nest',
  'hive',
  'web',
  'pond',
  'ocean',
  'cave',
  'burrow',
  'barn',
  'ice',
  'desert',
  'tree',
] as const;
export type Home = (typeof HOMES)[number];

export interface HomeNeed {
  readonly emoji: EmojiId;
}

/** Picture icon for what an animal needs in each home, paired with its spoken label in strings.ts. */
export const HOME_NEEDS: Readonly<Record<Home, HomeNeed>> = {
  nest: { emoji: 'feather' },
  hive: { emoji: 'flower' },
  web: { emoji: 'ant' },
  pond: { emoji: 'water-drop' },
  ocean: { emoji: 'wave' },
  cave: { emoji: 'rock' },
  burrow: { emoji: 'seedling' },
  barn: { emoji: 'corn' },
  ice: { emoji: 'snowflake' },
  desert: { emoji: 'sun' },
  tree: { emoji: 'leaf' },
};

export interface Animal {
  readonly id: EmojiId;
  /** The home a child learns for this animal. */
  readonly home: Home;
  /** Other homes on the list where this animal also lives. */
  readonly alsoLives: readonly Home[];
  /** Pairs most young children already know, used first. */
  readonly familiar: boolean;
}

export const ANIMALS = [
  { id: 'bird', home: 'nest', alsoLives: ['tree'], familiar: true },
  { id: 'eagle', home: 'nest', alsoLives: ['tree'], familiar: false },
  // Wild honey bees also build in hollow trees.
  { id: 'bee', home: 'hive', alsoLives: ['tree'], familiar: true },
  { id: 'spider', home: 'web', alsoLives: ['barn', 'cave', 'tree'], familiar: true },
  // Tree frogs live in trees.
  { id: 'frog', home: 'pond', alsoLives: ['tree'], familiar: true },
  { id: 'duck', home: 'pond', alsoLives: ['nest', 'barn'], familiar: true },
  { id: 'turtle', home: 'pond', alsoLives: ['ocean'], familiar: false },
  { id: 'whale', home: 'ocean', alsoLives: [], familiar: true },
  { id: 'dolphin', home: 'ocean', alsoLives: [], familiar: true },
  { id: 'octopus', home: 'ocean', alsoLives: [], familiar: false },
  { id: 'shark', home: 'ocean', alsoLives: [], familiar: false },
  // Bears also sleep through winter in hollow trees and dens dug in the ground.
  { id: 'bear', home: 'cave', alsoLives: ['tree', 'burrow'], familiar: true },
  { id: 'bat', home: 'cave', alsoLives: ['tree', 'barn'], familiar: false },
  // Earthworms dig burrows through damp soil; foxes dig underground dens (and sometimes use caves).
  { id: 'worm', home: 'burrow', alsoLives: [], familiar: true },
  { id: 'fox', home: 'burrow', alsoLives: ['cave'], familiar: true },
  { id: 'cow', home: 'barn', alsoLives: [], familiar: true },
  { id: 'pig', home: 'barn', alsoLives: [], familiar: true },
  { id: 'horse', home: 'barn', alsoLives: [], familiar: true },
  { id: 'sheep', home: 'barn', alsoLives: [], familiar: false },
  // A mother polar bear digs her den in the snow.
  { id: 'polar-bear', home: 'ice', alsoLives: ['cave', 'ocean'], familiar: true },
  { id: 'penguin', home: 'ice', alsoLives: ['ocean', 'nest'], familiar: true },
  { id: 'seal', home: 'ice', alsoLives: ['ocean'], familiar: false },
  { id: 'camel', home: 'desert', alsoLives: [], familiar: true },
  { id: 'monkey', home: 'tree', alsoLives: [], familiar: true },
  { id: 'sloth', home: 'tree', alsoLives: [], familiar: false },
  { id: 'koala', home: 'tree', alsoLives: [], familiar: false },
] as const satisfies readonly Animal[];

export type AnimalId = (typeof ANIMALS)[number]['id'];

/** Whether the animal could live in the home: its own or one of its others. */
export function livesIn(animal: Animal, home: Home): boolean {
  return animal.home === home || animal.alsoLives.includes(home);
}

/**
 * Needs that are also true of an animal that lives elsewhere. A frog eats small bugs too, so "small
 * bugs to catch" is never a wrong answer about a frog.
 */
const ALSO_NEEDS: Readonly<Partial<Record<Home, readonly AnimalId[]>>> = {
  web: ['bird', 'frog', 'duck', 'turtle', 'bat', 'bear', 'fox', 'pig', 'monkey'],
  pond: ['eagle', 'bear', 'worm'],
  cave: ['spider', 'octopus', 'worm', 'fox', 'cow', 'pig', 'horse', 'sheep', 'bee'],
  ice: ['whale'],
  hive: ['bird'],
  tree: ['bat'],
};

/** Whether a home's need is false for the animal, so it can stand as a wrong answer. */
export function isWrongNeed(animal: Animal, home: Home): boolean {
  if (livesIn(animal, home)) return false;
  // Nearly every animal needs a safe spot for its young.
  if (home === 'nest') return false;
  return !(ALSO_NEEDS[home] ?? []).some((id) => id === animal.id);
}
