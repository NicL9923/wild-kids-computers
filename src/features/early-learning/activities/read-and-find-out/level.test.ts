import { describe, expect, it } from 'vitest';
import { generateLevel, MAX_READ_DIFFICULTY, passagesFor } from './level.ts';
import { DEBATE_PASSAGES, EXTENDED_PASSAGES, PASSAGE_PICTURES, PASSAGES, TWO_QUESTION_PASSAGES } from './passages.ts';
import { strings } from './strings.ts';

const SEEDS = Array.from({ length: 300 }, (_, index) => index * 7_919 + 11);
const DIFFICULTIES = [1, 2, 3, 4, 5, 6, 7, 8];
const ids = PASSAGES.flat();
const shortIds = ids.filter(
  (id) => !TWO_QUESTION_PASSAGES.has(id) && !EXTENDED_PASSAGES.has(id) && !DEBATE_PASSAGES.has(id),
);
const longIds = ids.filter((id) => TWO_QUESTION_PASSAGES.has(id));
const extendedIds = ids.filter((id) => EXTENDED_PASSAGES.has(id));
const debateIds = ids.filter((id) => DEBATE_PASSAGES.has(id));
const words = (text: string) => text.split(/\s+/).length;
const table = strings as Record<string, { readonly text: string }>;

describe('the passages', () => {
  it('include 12 C4-style science passages, 12 level 5-6 stories, 6 extended texts, and 6 disagreeing pairs', () => {
    expect(ids.length).toBe(64);
    expect(longIds.length).toBe(12);
    expect(extendedIds.length).toBe(6);
    expect(debateIds.length).toBe(6);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('give every level 1-3 passage an illustration for ages 6 to 8', () => {
    for (const id of [...PASSAGES[0], ...PASSAGES[1], ...PASSAGES[2]]) {
      expect(PASSAGE_PICTURES[id], id).toBeDefined();
    }
  });

  it('keep every sentence, question, and reason of levels 1 to 4 to twenty words', () => {
    const long = shortIds.flatMap((id) =>
      ([`${id}-1`, `${id}-2`, `${id}-3`, `${id}-q`, `${id}-why`] as const)
        .map((key) => table[key]?.text ?? '')
        .filter((text) => words(text) > 20),
    );
    expect(long).toEqual([]);
  });

  it('keep every level 5 and 6 story between 70 and 100 words with two questions', () => {
    for (const id of longIds) {
      const text = ([`${id}-1`, `${id}-2`, `${id}-3`, `${id}-4`, `${id}-5`, `${id}-6`] as const)
        .map((key) => table[key]?.text ?? '')
        .join(' ');
      const count = words(text);
      expect(count, `${id}: ${String(count)} words`).toBeGreaterThanOrEqual(70);
      expect(count, `${id}: ${String(count)} words`).toBeLessThanOrEqual(100);
      const q2Answers = (['a2', 'x2', 'y2'] as const).map((key) => table[`${id}-${key}`]?.text ?? '');
      expect(new Set(q2Answers).size, `${id} q2`).toBe(3);
    }
  });

  it('keep every level 7 extended text between 145 and 220 words with three varied questions', () => {
    for (const id of extendedIds) {
      const text = ([`${id}-1`, `${id}-2`, `${id}-3`] as const).map((key) => table[key]?.text ?? '').join(' ');
      const count = words(text);
      expect(count, `${id}: ${String(count)} words`).toBeGreaterThanOrEqual(145);
      expect(count, `${id}: ${String(count)} words`).toBeLessThanOrEqual(220);
      for (const suffix of ['', '2', '3'] as const) {
        const choices = (['a', 'x', 'y'] as const).map((key) => table[`${id}-${key}${suffix}`]?.text ?? '');
        expect(new Set(choices).size, `${id} q${suffix}`).toBe(3);
      }
    }
  });

  it('give every level 8 disagreeing pair both View A and View B and two comparison questions', () => {
    for (const id of debateIds) {
      for (const key of [`${id}-va1`, `${id}-va2`, `${id}-vb1`, `${id}-vb2`] as const) {
        expect((table[key]?.text ?? '').length, key).toBeGreaterThan(20);
      }
      for (const suffix of ['', '2'] as const) {
        const choices = (['a', 'x', 'y'] as const).map((key) => table[`${id}-${key}${suffix}`]?.text ?? '');
        expect(new Set(choices).size, `${id} q${suffix}`).toBe(3);
      }
    }
  });

  it('do not give away level 5 and 6 answers by making the right choice the longest', () => {
    const allQuestions = longIds.flatMap((id) => [
      { id: `${id}-q`, a: `${id}-a`, x: `${id}-x`, y: `${id}-y` },
      { id: `${id}-q2`, a: `${id}-a2`, x: `${id}-x2`, y: `${id}-y2` },
    ]);
    const longest = allQuestions.filter((q) => {
      const a = table[q.a]?.text.length ?? 0;
      const x = table[q.x]?.text.length ?? 0;
      const y = table[q.y]?.text.length ?? 0;
      return a > x && a > y;
    });
    const shortest = allQuestions.filter((q) => {
      const a = table[q.a]?.text.length ?? 0;
      const x = table[q.x]?.text.length ?? 0;
      const y = table[q.y]?.text.length ?? 0;
      return a < x && a < y;
    });
    expect(longest.length / allQuestions.length).toBeLessThanOrEqual(0.45);
    expect(shortest.length).toBeGreaterThan(0);
  });

  it('use "story" consistently in level 5 and 6 questions and reasons, never "passage"', () => {
    const bad = longIds.flatMap((id) =>
      [`${id}-q`, `${id}-why`, `${id}-q2`, `${id}-why2`].filter((key) => /\bpassage\b/i.test(table[key]?.text ?? '')),
    );
    expect(bad).toEqual([]);
  });

  it('give each question three different answers', () => {
    const same = ids.filter(
      (id) => new Set((['a', 'x', 'y'] as const).map((key) => table[`${id}-${key}`]?.text ?? '')).size !== 3,
    );
    expect(same).toEqual([]);
  });
});

describe('generateLevel', () => {
  it.each(DIFFICULTIES)('asks every passage of difficulty %i, and no other', (difficulty) => {
    const asked = new Set(SEEDS.map((seed) => generateLevel(seed, difficulty, 'band-9-12').passage));
    expect([...asked].toSorted((a, b) => a.localeCompare(b))).toEqual(
      [...passagesFor(difficulty)].toSorted((a, b) => a.localeCompare(b)),
    );
  });

  it('puts the answer in every place across rounds', () => {
    const places = new Set(SEEDS.map((seed) => generateLevel(seed, 1, 'band-6-8').order.indexOf('a')));
    expect([...places].toSorted((a, b) => a - b)).toEqual([0, 1, 2]);
    const places2 = new Set(
      SEEDS.flatMap((seed) => {
        const index = generateLevel(seed, 5, 'band-9-12').order2?.indexOf('a');
        return index === undefined ? [] : [index];
      }),
    );
    expect([...places2].toSorted((a, b) => a - b)).toEqual([0, 1, 2]);
    const places3 = new Set(
      SEEDS.flatMap((seed) => {
        const index = generateLevel(seed, 7, 'band-9-12').order3?.indexOf('a');
        return index === undefined ? [] : [index];
      }),
    );
    expect([...places3].toSorted((a, b) => a - b)).toEqual([0, 1, 2]);
  });

  it('repeats a round for the same seed', () => {
    expect(generateLevel(5, 2, 'band-6-8')).toEqual(generateLevel(5, 2, 'band-6-8'));
    expect(generateLevel(5, 7, 'band-9-12')).toEqual(generateLevel(5, 7, 'band-9-12'));
    expect(generateLevel(5, 8, 'band-9-12')).toEqual(generateLevel(5, 8, 'band-9-12'));
  });

  it.each([0, MAX_READ_DIFFICULTY + 1, 1.5])('rejects difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-9-12')).toThrow(
      `Read and find out has difficulty 1 to ${String(MAX_READ_DIFFICULTY)}, not ${String(difficulty)}.`,
    );
  });
});
