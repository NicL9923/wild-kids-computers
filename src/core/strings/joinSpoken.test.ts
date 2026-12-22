import { describe, expect, it } from 'vitest';
import { joinSpoken } from './joinSpoken.ts';

describe('joinSpoken', () => {
  it.each([
    [['2', 'rows of', '4', 'How many in all?'], '2 rows of 4. How many in all?'],
    [['What comes after', 'Monday'], 'What comes after Monday?'],
    [['Take', '5', 'hundred', '1', 'Start with the ones.'], 'Take 5 hundred 1. Start with the ones.'],
    [['Click the mark for', '0', '.', '4', '7'], 'Click the mark for 0.47.'],
    [['one half', 'is how much?'], 'One half is how much?'],
    [['Which number comes next?'], 'Which number comes next?'],
    [['Share', '12', 'between', '3'], 'Share 12 between 3.'],
    [['Count by', '2', '4', '6'], 'Count by 2, 4, 6.'],
    [[], ''],
  ])('writes %j as "%s"', (parts, written) => {
    expect(joinSpoken(parts)).toBe(written);
  });
});
