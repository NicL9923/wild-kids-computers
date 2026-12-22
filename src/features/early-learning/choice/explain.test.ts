import { describe, expect, it } from 'vitest';
import { numberHandle } from '../../../core/strings/shared/index.ts';
import { countingUp, numberSteps } from './explain.ts';

describe('countingUp', () => {
  it.each<[number, number[]]>([
    [0, []],
    [1, [1]],
    [4, [1, 2, 3, 4]],
    [10, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]],
    [11, [5, 10, 11]],
    [20, [5, 10, 15, 20]],
    [23, [5, 10, 15, 20, 21, 22, 23]],
  ])('counts %i as %j', (total, expected) => {
    expect(countingUp(total)).toEqual(expected);
  });
});

describe('numberSteps', () => {
  it('says each number on its own', () => {
    expect(numberSteps([5, 10])).toEqual([[numberHandle(5)], [numberHandle(10)]]);
  });
});
