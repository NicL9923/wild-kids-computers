import { describe, expect, it } from 'vitest';
import { roundSeed } from './random.ts';
import { drawRound } from './roundDraw.ts';

/** A level that asks one of `count` questions, chosen by its seed. */
const questions = (count: number) => (seed: number) => ({ seed, question: `q${String(seed % count)}` });
const keyOf = (level: { question: string }) => level.question;
const base = { sessionSeed: 9, keyOf, asked: [] as readonly string[] };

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
      expect(drawRound({ ...base, round, generate, asked: [previous] }).key).not.toBe(previous);
    }
  });

  it('avoids every question asked earlier in the session, not only the last', () => {
    const generate = questions(5);
    const asked: string[] = [];
    for (let round = 0; round < 5; round += 1) {
      const drawn = drawRound({ ...base, round, generate, asked });
      expect(asked).not.toContain(drawn.key);
      asked.push(drawn.key);
    }
    expect(new Set(asked).size).toBe(5);
  });

  it('repeats the least recently asked question when the level runs out of fresh ones', () => {
    const generate = questions(3);
    const asked = ['q1', 'q2', 'q0'];
    expect(drawRound({ ...base, round: 3, generate, asked }).key).toBe('q1');
    // When a key appeared earlier and again more recently, the newer time counts.
    const withRepeat = ['q1', 'q2', 'q0', 'q1'];
    expect(drawRound({ ...base, round: 4, generate, asked: withRepeat }).key).toBe('q2');
  });

  it('repeats the question when the level has only one', () => {
    expect(drawRound({ ...base, round: 0, generate: questions(1), asked: ['q0'] }).key).toBe('q0');
  });

  it('brings a wanted question back even if it was asked earlier in the session', () => {
    for (let round = 0; round < 20; round += 1) {
      const drawn = drawRound({ ...base, round, generate: questions(50), asked: ['q17', 'q1', 'q2'], wanted: ['q17'] });
      expect([drawn.key, drawn.unreached]).toEqual(['q17', []]);
    }
  });

  it('brings back the most wanted question the level can ask, and names those it cannot', () => {
    const drawn = drawRound({ ...base, round: 4, generate: questions(5), wanted: ['q77', 'q3', 'q88'] });
    expect([drawn.key, drawn.unreached]).toEqual(['q3', ['q77']]);
  });

  it('brings back the first of two it can ask, whichever seed comes first', () => {
    for (let round = 0; round < 20; round += 1) {
      expect(drawRound({ ...base, round, generate: questions(5), wanted: ['q4', 'q0'] }).key).toBe('q4');
    }
  });

  it('asks something else when the level cannot ask the wanted question', () => {
    const drawn = drawRound({ ...base, round: 4, generate: questions(5), wanted: ['q77'] });
    expect([drawn.level.seed, drawn.unreached]).toEqual([roundSeed(9, 4), ['q77']]);
  });

  it('does not bring the wanted question straight back', () => {
    const drawn = drawRound({ ...base, round: 1, generate: questions(5), asked: ['q2'], wanted: ['q2'] });
    expect(drawn.key).not.toBe('q2');
    // Not searched for, so not out of reach.
    expect(drawn.unreached).toEqual([]);
  });

  it('skips rounds rejected by canFollow, falling back only when none passes', () => {
    for (let round = 0; round < 50; round += 1) {
      const drawn = drawRound({
        ...base,
        round,
        generate: questions(3),
        canFollow: (level) => level.question !== 'q0',
      });
      expect(drawn.key).not.toBe('q0');
    }
    const impossible = drawRound({
      ...base,
      round: 0,
      generate: questions(1),
      canFollow: () => false,
    });
    expect(impossible.key).toBe('q0');
  });

  it('gives the same round for the same options', () => {
    const options = { ...base, round: 2, generate: questions(30), wanted: ['q4'], asked: ['q0', 'q1'] };
    expect(drawRound(options)).toEqual(drawRound(options));
  });
});
