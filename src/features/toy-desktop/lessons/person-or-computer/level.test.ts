import { describe, expect, it } from 'vitest';
import { CHAT_CHOICES, CHAT_LINES, generateLevel, isChatLineSafe } from './level.ts';
import { strings } from './strings.ts';

describe('person-or-computer rules', () => {
  it('always allows showing a grown-up on every chat line', () => {
    for (const line of CHAT_LINES) {
      expect(isChatLineSafe(line.id, 'show')).toBe(true);
      expect(isChatLineSafe(line.id, line.kind)).toBe(true);
    }
  });

  it('marks anything other than Show a grown-up unsafe on boundary lines', () => {
    for (const line of CHAT_LINES.filter((l) => l.kind === 'show')) {
      for (const choice of CHAT_CHOICES) {
        expect(isChatLineSafe(line.id, choice)).toBe(choice === 'show');
      }
    }
  });

  it('labels the chat pretend and never includes prefix giveaways in wrong-fact or unclear lines', () => {
    expect(strings.pretendNotice.text.toLowerCase()).toContain('pretend chat');
    expect(strings.pretendNotice.text.toLowerCase()).toContain('written ahead of time');
    expect(strings.botSpider.text.toLowerCase()).not.toContain('chat bot');
    expect(strings.unclearHello.text.toLowerCase()).not.toContain('unknown sender');
  });
});

describe('person-or-computer generateLevel', () => {
  it('always ends on a safety line and includes a wrong-fact bot line', () => {
    for (const band of ['band-6-8', 'band-9-12'] as const) {
      for (const difficulty of [1, 2, 3, 4]) {
        for (let seed = 1; seed <= 30; seed++) {
          const level = generateLevel(seed, difficulty, band);
          expect(generateLevel(seed, difficulty, band)).toEqual(level);
          expect(new Set(level.lines).size).toBe(level.lines.length);
          const last = CHAT_LINES.find((l) => l.id === level.lines[level.lines.length - 1]);
          expect(last?.kind).toBe('show');
          const hasWrongFact = level.lines.some((id) => CHAT_LINES.find((l) => l.id === id)?.wrongFact === true);
          expect(hasWrongFact).toBe(true);
        }
      }
    }
  });

  it('gives ages 6 to 8 fewer messages at difficulty 1 and ages 9 to 12 five messages', () => {
    expect(generateLevel(10, 1, 'band-6-8').lines).toHaveLength(4);
    expect(generateLevel(10, 2, 'band-9-12').lines).toHaveLength(5);
  });
});
