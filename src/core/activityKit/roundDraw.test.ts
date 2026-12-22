import { describe, expect, it } from 'vitest';
import { roundSeed } from './random.ts';
import { drawRound } from './roundDraw.ts';

/** A level that asks one of `count` questions, chosen by its seed. */
const questions = (count: number) => (seed: number) => ({ seed, question: `q${String(seed % count)}` });
const keyOf = (level: { question: string }) => level.question;
const base = { sessionSeed: 9, keyOf, previous: null };

describe('drawRound', () => {
  it('gives the level of the round’s own seed when nothing stands in the way', () => {
    const drawn = drawRound({ ...base, round: 3, generate: questions(1000) });
    expect(drawn.level.seed).toBe(roundSeed(9, 3));
    expect(drawn.key).toBe(drawn.level.question);
  });

  it('never asks the last question again while another exists', () => {
    for (let round = 0; round < 200; round += 1) {
      const generate = questions(2);
      const previous = keyOf(generate(roundSeed(9, round)));
      expect(drawRound({ ...base, round, generate, previous }).key).not.toBe(previous);
    }
  });

  it('repeats the question when the level has only one', () => {
    expect(drawRound({ ...base, round: 0, generate: questions(1), previous: 'q0' }).key).toBe('q0');
  });

  it('brings a wanted question back', () => {
    for (let round = 0; round < 20; round += 1) {
      expect(drawRound({ ...base, round, generate: questions(50), wanted: 'q17' }).key).toBe('q17');
    }
  });

  it('asks something else when the level cannot ask the wanted question', () => {
    const drawn = drawRound({ ...base, round: 4, generate: questions(5), wanted: 'q77' });
    expect(drawn.level.seed).toBe(roundSeed(9, 4));
  });

  it('does not bring the wanted question straight back', () => {
    const drawn = drawRound({ ...base, round: 1, generate: questions(5), previous: 'q2', wanted: 'q2' });
    expect(drawn.key).not.toBe('q2');
  });

  it('gives the same round for the same options', () => {
    const options = { ...base, round: 2, generate: questions(30), wanted: 'q4', previous: 'q1' };
    expect(drawRound(options)).toEqual(drawRound(options));
  });
});
