import type { MatchColor } from './level.ts';

/** The paint of each color a toy or box can be. */
export const PAINT: Readonly<Record<MatchColor, string>> = {
  red: '#d93a3a',
  orange: '#f08a24',
  yellow: '#f5cf2f',
  green: '#3a9a4a',
  blue: '#2f6cd0',
  purple: '#8450b8',
  pink: '#ef7fb2',
  brown: '#8a5a2e',
};
