import { describe, expect, it } from 'vitest';
import { BUILD_DATE, monthsOld } from './release.ts';

describe('how old a build is', () => {
  it('says nothing for six months', () => {
    expect(monthsOld('2026-03-15', new Date(2026, 2, 15))).toBeNull();
    expect(monthsOld('2026-03-15', new Date(2026, 8, 15))).toBeNull();
  });

  it('counts whole months from the day after', () => {
    expect(monthsOld('2026-03-15', new Date(2026, 8, 16))).toBe(6);
    expect(monthsOld('2026-03-15', new Date(2026, 9, 14))).toBe(6);
    expect(monthsOld('2026-03-15', new Date(2027, 3, 15))).toBe(13);
  });

  it('says nothing when the clock is before the build', () => {
    expect(monthsOld('2026-03-15', new Date(2020, 0, 1))).toBeNull();
  });

  it('knows the day it was built', () => {
    expect(BUILD_DATE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
