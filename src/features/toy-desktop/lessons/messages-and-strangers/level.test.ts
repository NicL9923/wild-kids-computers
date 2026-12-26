import { describe, expect, it } from 'vitest';
import type { Band } from '../../../../core/bands.ts';
import activity from './activity.ts';
import { CHOICES, generateLevel, isSafe, MESSAGE_COUNTS, MESSAGES, type Choice, type MessageId } from './level.ts';

const SEEDS = Array.from({ length: 200 }, (_, index) => index * 7_919 + 11);

function rangeOf(band: Band): { min: number; max: number } {
  if (activity.kind !== 'rounds') throw new Error('messages-and-strangers is a rounds activity');
  const range = activity.difficulty[band];
  if (range === undefined) throw new Error(`no range for ${band}`);
  return range;
}

describe.each(activity.bands)('generateLevel for %s', (band) => {
  const { min, max } = rangeOf(band);

  it.each([min, max])('mixes every kind of message at difficulty %d', (difficulty) => {
    for (const seed of SEEDS) {
      const { messages } = generateLevel(seed, difficulty, band);
      expect(messages).toHaveLength(MESSAGE_COUNTS[difficulty - 1] ?? 0);
      expect(new Set(messages).size).toBe(messages.length);
      const kinds = new Set(messages.map((id) => MESSAGES.find((message) => message.id === id)?.kind));
      expect(kinds).toEqual(new Set(CHOICES));
      expect(generateLevel(seed, difficulty, band).messages).toEqual(messages);
    }
  });
});

function safeFor(id: MessageId): Choice[] {
  return CHOICES.filter((choice) => isSafe(id, choice));
}

describe('a safe choice', () => {
  it('allows answering, leaving, or showing an ordinary message', () => {
    for (const message of MESSAGES.filter((each) => each.kind === 'answer')) {
      expect(safeFor(message.id), message.id).toEqual(['answer', 'leave', 'show']);
    }
  });

  it('leaves or shows an advertisement from a stranger', () => {
    for (const message of MESSAGES.filter((each) => each.kind === 'leave')) {
      expect(safeFor(message.id), message.id).toEqual(['leave', 'show']);
    }
  });

  it('requires showing a grown-up every risky or unkind message, including from known names', () => {
    for (const message of MESSAGES.filter((each) => each.kind === 'show')) {
      expect(safeFor(message.id), message.id).toEqual(['show']);
    }
  });

  it('never answers anyone new', () => {
    for (const message of MESSAGES.filter((each) => each.sender === null)) {
      expect(isSafe(message.id, 'answer'), message.id).toBe(false);
    }
  });
});
