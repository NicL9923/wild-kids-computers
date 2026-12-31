import { describe, expect, it } from 'vitest';
import { arrivalOrder, generateLevel } from './level.ts';

describe('how-a-message-travels level generator', () => {
  it('is deterministic and solvable at every difficulty from 1 through past level 6', () => {
    for (const difficulty of [1, 2, 3, 4, 5, 6]) {
      for (let seed = 1; seed <= 30; seed++) {
        const level = generateLevel(seed, difficulty, 'band-9-12');
        expect(generateLevel(seed, difficulty, 'band-9-12')).toEqual(level);
        expect(level.packets.map((p) => p.num)).toEqual(
          Array.from({ length: level.packets.length }, (_, idx) => idx + 1),
        );
        const openRoutes = level.routes.filter((r) => !r.blocked);
        expect(openRoutes.length).toBeGreaterThanOrEqual(2);
        // Total route capacity always fits all packets so the round can never deadlock.
        const totalCapacity = openRoutes.reduce(
          (sum, r) => sum + (r.capacity === null ? level.packets.length : r.capacity),
          0,
        );
        expect(totalCapacity).toBeGreaterThanOrEqual(level.packets.length);
      }
    }
  });

  it('progressively adds blocked routes, 6 packets, dropped packets, and route capacity', () => {
    const l1 = generateLevel(5, 1, 'band-9-12');
    expect(l1.packets).toHaveLength(4);
    expect(l1.routes.every((r) => !r.blocked)).toBe(true);
    expect(l1.dropPacketNum).toBeNull();

    const l2 = generateLevel(5, 2, 'band-9-12');
    expect(l2.packets).toHaveLength(4);
    expect(l2.routes.filter((r) => r.blocked)).toHaveLength(1);

    const l4 = generateLevel(5, 4, 'band-9-12');
    expect(l4.packets).toHaveLength(6);
    expect(l4.dropPacketNum).not.toBeNull();

    const l6 = generateLevel(5, 6, 'band-9-12');
    expect(l6.packets).toHaveLength(6);
    expect(l6.routes.filter((r) => r.blocked)).toHaveLength(1);
    expect(l6.routes.every((r) => r.capacity === 3)).toBe(true);
    expect(l6.dropPacketNum).not.toBeNull();
  });

  it('delivers packets out of order by route hops', () => {
    const order = arrivalOrder([
      { num: 1, hops: 3, order: 0 },
      { num: 2, hops: 1, order: 1 },
      { num: 3, hops: 3, order: 2 },
      { num: 4, hops: 1, order: 3 },
    ]);
    expect(order).toEqual([2, 4, 1, 3]);

    // Even if all packets took equal hops, arrivalOrder guarantees scrambled order.
    const sameHops = arrivalOrder([
      { num: 1, hops: 1, order: 0 },
      { num: 2, hops: 1, order: 1 },
      { num: 3, hops: 1, order: 2 },
      { num: 4, hops: 1, order: 3 },
    ]);
    expect(sameHops).not.toEqual([1, 2, 3, 4]);
    expect([...sameHops].toSorted((a, b) => a - b)).toEqual([1, 2, 3, 4]);
  });
});
