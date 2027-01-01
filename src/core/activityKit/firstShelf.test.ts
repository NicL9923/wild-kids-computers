import { describe, expect, it } from 'vitest';
import { progressDocument, type ProgressDocument } from '../storage/schemas.ts';
import { filterFirstShelf, FIRST_SHELF_BASE_COUNT, FIRST_SHELF_STARTERS } from './firstShelf.ts';

const EARLY_LEARNING_3_5 = [
  'rhyming-pairs',
  'first-sound',
  'letter-sounds',
  'hear-it-blend-it',
  'find-the-letter',
  'big-and-little-letters',
  'build-the-word',
  'alphabet-order',
  'count-the-flowers',
  'quick-look',
  'match-numeral-to-quantity',
  'more-or-fewer',
  'add-and-subtract',
  'make-ten',
  'color-match',
  'shape-sorter',
  'big-and-small',
  'shape-builder',
  'find-the-part',
  'build-a-body',
  'memory-pairs',
  'what-comes-next',
  'odd-one-out',
  'jigsaw',
  'picture-sudoku',
  'sliding-puzzle',
  'mazes',
  'animal-homes',
].map((id) => ({ id }));

function played(ids: readonly string[]): ProgressDocument {
  return {
    ...progressDocument.defaults(),
    activities: Object.fromEntries(ids.map((id) => [id, { recentRounds: [], daysPracticed: ['2026-11-10'] }])),
  };
}

describe('filterFirstShelf', () => {
  it('shows all activities unchanged when firstShelf is off or for older bands', () => {
    const off = filterFirstShelf(EARLY_LEARNING_3_5, {
      band: 'band-3-5',
      firstShelf: false,
      progress: progressDocument.defaults(),
      shownActivities: [],
      foundActivities: [],
    });
    expect(off.shown).toHaveLength(EARLY_LEARNING_3_5.length);
    expect(off.hasMore).toBe(false);

    const older = filterFirstShelf(EARLY_LEARNING_3_5, {
      band: 'band-6-8',
      firstShelf: true,
      progress: progressDocument.defaults(),
      shownActivities: [],
      foundActivities: [],
    });
    expect(older.shown).toHaveLength(EARLY_LEARNING_3_5.length);
    expect(older.hasMore).toBe(false);
  });

  it('shows ten starter games for a brand-new 3 to 5 child and reveals more as they play', () => {
    const fresh = filterFirstShelf(EARLY_LEARNING_3_5, {
      band: 'band-3-5',
      firstShelf: true,
      progress: progressDocument.defaults(),
      shownActivities: [],
      foundActivities: [],
    });
    expect(fresh.shown).toHaveLength(FIRST_SHELF_BASE_COUNT);
    expect(fresh.hasMore).toBe(true);
    expect(fresh.shown.every((item) => FIRST_SHELF_STARTERS.has(item.id))).toBe(true);
    expect(fresh.shown.map((item) => item.id)).toEqual(
      expect.arrayContaining(['color-match', 'jigsaw', 'animal-homes']),
    );

    // Playing two starter games reveals four more games in order.
    const afterTwo = filterFirstShelf(EARLY_LEARNING_3_5, {
      band: 'band-3-5',
      firstShelf: true,
      progress: played(['color-match', 'jigsaw']),
      shownActivities: [],
      foundActivities: [],
    });
    expect(afterTwo.shown).toHaveLength(FIRST_SHELF_BASE_COUNT + 4);
    expect(afterTwo.hasMore).toBe(true);
  });

  it('always keeps already played, parent-shown, and child-found games visible', () => {
    const result = filterFirstShelf(EARLY_LEARNING_3_5, {
      band: 'band-3-5',
      firstShelf: true,
      progress: played(['mazes']),
      shownActivities: ['picture-sudoku'],
      foundActivities: ['build-a-body'],
    });
    const ids = result.shown.map((item) => item.id);
    expect(ids).toEqual(expect.arrayContaining(['mazes', 'picture-sudoku', 'build-a-body']));
  });
});
