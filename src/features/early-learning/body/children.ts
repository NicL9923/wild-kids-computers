/**
 * The children the body activities draw. A round picks one by its seed, and nothing says which or
 * why. Every one wears a t-shirt and shorts.
 */

export type HairStyle = 'short' | 'bob' | 'curls' | 'puffs' | 'swoop';

export interface ChildLook {
  readonly skin: string;
  /** A deeper shade of the skin, for creases such as inside the ear and at the knee. */
  readonly shade: string;
  readonly cheek: string;
  readonly hair: string;
  readonly hairStyle: HairStyle;
  readonly shirt: string;
  readonly shorts: string;
}

export const CHILDREN: readonly ChildLook[] = [
  {
    skin: '#f7d3b0',
    shade: '#d79a72',
    cheek: '#ee8f86',
    hair: '#a8532a',
    hairStyle: 'bob',
    shirt: '#3f9d8a',
    shorts: '#3d5a80',
  },
  {
    skin: '#8a5434',
    shade: '#5f3620',
    cheek: '#a94f45',
    hair: '#231a17',
    hairStyle: 'puffs',
    shirt: '#f5c542',
    shorts: '#4a7a46',
  },
  {
    skin: '#e8b084',
    shade: '#b87a50',
    cheek: '#dd7668',
    hair: '#2b2422',
    hairStyle: 'short',
    shirt: '#e8664a',
    shorts: '#3d5a80',
  },
  {
    skin: '#b97a4f',
    shade: '#875230',
    cheek: '#bd5d50',
    hair: '#2b1d18',
    hairStyle: 'curls',
    shirt: '#5b8fd6',
    shorts: '#7a4a6e',
  },
  {
    skin: '#f3c39c',
    shade: '#cc8d64',
    cheek: '#e8837a',
    hair: '#d9a441',
    hairStyle: 'swoop',
    shirt: '#9a78c8',
    shorts: '#2f6b57',
  },
  {
    skin: '#6b4029',
    shade: '#472717',
    cheek: '#8f3f39',
    hair: '#1c1412',
    hairStyle: 'curls',
    shirt: '#e98a3a',
    shorts: '#35506e',
  },
];

export function childAt(index: number): ChildLook {
  const child = CHILDREN[index];
  if (child === undefined) throw new RangeError(`There is no child ${String(index)}.`);
  return child;
}
