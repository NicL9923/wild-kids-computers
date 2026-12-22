import { describe, expect, it } from 'vitest';
import { joinSpoken } from './joinSpoken.ts';

describe('joinSpoken', () => {
  it.each([
    [['2', 'rows of', '4', 'How many in all?'], '2 rows of 4. How many in all?'],
    [['What comes after', 'Monday'], 'What comes after Monday?'],
    [['Add', '3', 'hundred', '9', 'and', '5', 'hundred', '98'], 'Add 309 and 598.'],
    [['Take', '5', 'hundred', 'away from', '8', 'hundred', '40'], 'Take 500 away from 840.'],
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
