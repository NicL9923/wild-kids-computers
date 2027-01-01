import { describe, expect, it } from 'vitest';
import {
  circleIntersectsRect,
  coveredFraction,
  PROP_GEOMETRY,
  SCENE_HEIGHT,
  SCENE_WIDTH,
  SPOT_RADIUS,
  spotPlacement,
} from './geometry.ts';
import { generateLevel, MAX_DIFFICULTY, POSITIONS_FOR_PLACE, type Place } from './level.ts';

const ALL_PLACES: readonly Place[] = ['box', 'table', 'chair', 'bed', 'tent'];

describe('where-is-it spot geometry', () => {
  it.each(ALL_PLACES)(
    '%s keeps every valid spot inside the scene and clearly separated from every other spot',
    (place) => {
      const positions = POSITIONS_FOR_PLACE[place];
      const placements = positions.map((pos) => ({ pos, ...spotPlacement(place, pos) }));

      for (const spot of placements) {
        expect(spot.x - SPOT_RADIUS, `${place} ${spot.pos} left`).toBeGreaterThanOrEqual(4);
        expect(spot.x + SPOT_RADIUS, `${place} ${spot.pos} right`).toBeLessThanOrEqual(SCENE_WIDTH - 4);
        expect(spot.y - SPOT_RADIUS, `${place} ${spot.pos} top`).toBeGreaterThanOrEqual(4);
        expect(spot.y + SPOT_RADIUS, `${place} ${spot.pos} bottom`).toBeLessThanOrEqual(SCENE_HEIGHT - 4);
      }

      for (let i = 0; i < placements.length; i += 1) {
        for (let j = i + 1; j < placements.length; j += 1) {
          const a = placements[i];
          const b = placements[j];
          if (a === undefined || b === undefined) continue;
          const gap = Math.hypot(a.x - b.x, a.y - b.y) - 2 * SPOT_RADIUS;
          expect(gap, `${place}: ${a.pos} vs ${b.pos}`).toBeGreaterThanOrEqual(10);
        }
      }
    },
  );

  it.each(ALL_PLACES)('%s places "next to" clearly beside the prop, never touching its front', (place) => {
    const spot = spotPlacement(place, 'next-to');
    const { bounds } = PROP_GEOMETRY[place];
    expect(circleIntersectsRect(spot, SPOT_RADIUS, bounds)).toBe(false);
    expect(coveredFraction(place, spot)).toBe(0);
    // Clear horizontal gap beside the prop rather than overlapping or floating above it.
    expect(spot.x - SPOT_RADIUS - bounds.right).toBeGreaterThanOrEqual(30);
    expect(spot.y).toBeGreaterThanOrEqual((bounds.top + bounds.bottom) / 2);
  });

  it.each(ALL_PLACES.filter((place) => POSITIONS_FOR_PLACE[place].includes('in-front-of')))(
    '%s places "in front of" overlapping the prop lower middle, above the prop layer, and below in/under',
    (place) => {
      const spot = spotPlacement(place, 'in-front-of');
      const { bounds } = PROP_GEOMETRY[place];
      const propMidX = (bounds.left + bounds.right) / 2;
      const propMidY = (bounds.top + bounds.bottom) / 2;

      expect(spot.zIndex).toBeGreaterThan(2);
      expect(Math.abs(spot.x - propMidX)).toBeLessThanOrEqual(10);
      // Top edge of the spot reaches well into the lower half of the prop's bounding box.
      expect(spot.y - SPOT_RADIUS).toBeLessThanOrEqual(bounds.bottom - 20);
      expect(spot.y).toBeGreaterThan(propMidY);
      expect(circleIntersectsRect(spot, SPOT_RADIUS, bounds)).toBe(true);

      const positions = POSITIONS_FOR_PLACE[place];
      const upperInterior = positions.includes('in') ? spotPlacement(place, 'in') : spotPlacement(place, 'under');
      expect(spot.y - upperInterior.y).toBeGreaterThan(2 * SPOT_RADIUS);
    },
  );

  it.each(ALL_PLACES)('%s tucks "behind" behind the prop layer so the prop partly hides it', (place) => {
    const spot = spotPlacement(place, 'behind');
    expect(spot.zIndex).toBeLessThan(2);
    const hidden = coveredFraction(place, spot);
    // Enough occlusion to read unmistakably as behind, while leaving most of the circle visible to tap.
    expect(hidden, `${place} behind covered fraction`).toBeGreaterThanOrEqual(0.2);
    expect(hidden, `${place} behind covered fraction`).toBeLessThanOrEqual(0.5);
  });

  it.each(ALL_PLACES)('%s keeps "on" centered above the prop and distinct from in/under', (place) => {
    const spot = spotPlacement(place, 'on');
    const { bounds } = PROP_GEOMETRY[place];
    const propMidX = (bounds.left + bounds.right) / 2;
    const propMidY = (bounds.top + bounds.bottom) / 2;
    expect(Math.abs(spot.x - propMidX)).toBeLessThanOrEqual(10);
    expect(spot.y).toBeLessThan(propMidY);
  });

  it('produces valid non-overlapping geometry for every generated level across difficulties and seeds', () => {
    for (let difficulty = 1; difficulty <= MAX_DIFFICULTY; difficulty += 1) {
      for (let seed = 1; seed <= 80; seed += 1) {
        const level = generateLevel(seed * 97, difficulty, 'band-3-5');
        const spots = level.spots.map((pos) => ({ pos, ...spotPlacement(level.place, pos) }));
        for (let i = 0; i < spots.length; i += 1) {
          for (let j = i + 1; j < spots.length; j += 1) {
            const a = spots[i];
            const b = spots[j];
            if (a === undefined || b === undefined) continue;
            expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(2 * SPOT_RADIUS);
          }
        }
      }
    }
  });
});
