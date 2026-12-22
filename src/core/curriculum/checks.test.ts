import { describe, expect, it } from 'vitest';
import { choiceOrder } from './checks.ts';

describe('the order of a check’s choices', () => {
  it('is a repeatable rearrangement of every choice', () => {
    const order = choiceOrder('five-senses-band-3-5', 7, 3);
    expect(order).toEqual(choiceOrder('five-senses-band-3-5', 7, 3));
    expect(order.toSorted((a, b) => a - b)).toEqual([0, 1, 2]);
  });

  it('puts every choice first for some seed, so position never gives the answer away', () => {
    const first = new Set(Array.from({ length: 40 }, (_, seed) => choiceOrder('beat-band-3-5', seed, 3)[0]));
    expect([...first].toSorted((a, b) => Number(a) - Number(b))).toEqual([0, 1, 2]);
  });

  it('differs between lessons under one seed', () => {
    const orders = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((id) => choiceOrder(id, 1, 3).join(''));
    expect(new Set(orders).size).toBeGreaterThan(1);
  });
});
