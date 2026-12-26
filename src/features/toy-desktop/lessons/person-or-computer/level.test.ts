import { describe, expect, it } from 'vitest';
import {
  ACTION_CHOICES,
  AUTHOR_CHOICES,
  CHAT_LINES,
  findChatLine,
  generateLevel,
  isActionChoiceSafe,
  isAuthorChoiceRight,
} from './level.ts';
import { strings } from './strings.ts';

describe('person-or-computer safety invariants', () => {
  it('grades author choices strictly by visible outside clue', () => {
    for (const line of CHAT_LINES) {
      for (const choice of AUTHOR_CHOICES) {
        expect(isAuthorChoiceRight(line.id, choice), `${line.id} with ${choice}`).toBe(choice === line.author);
      }
    }
  });

  it("never marks Can't tell wrong when no outside clue is shown", () => {
    const noClue = CHAT_LINES.filter((l) => l.clue === null);
    expect(noClue.length).toBeGreaterThan(0);
    for (const line of noClue) {
      expect(isAuthorChoiceRight(line.id, 'cant-tell')).toBe(true);
    }
  });

  it('gives every Person answer a visible and spoken person-seen clue outside the words', () => {
    const personLines = CHAT_LINES.filter((l) => l.author === 'person');
    expect(personLines.length).toBeGreaterThanOrEqual(4);
    for (const line of personLines) {
      expect(line.clue?.kind, `${line.id} must have a person-seen clue`).toBe('person-seen');
    }
  });

  it('gives every Computer answer a chat-program window clue outside the message', () => {
    const botLines = CHAT_LINES.filter((l) => l.author === 'computer');
    expect(botLines.length).toBeGreaterThanOrEqual(9);
    for (const line of botLines) {
      expect(line.clue?.kind, `${line.id} must sit in a chat-program window`).toBe('chat-program');
    }
  });

  it('never accepts Person for a message that only claims a name without an outside clue', () => {
    const claimOnly = CHAT_LINES.filter((l) => l.claimsName !== null && l.clue === null);
    expect(claimOnly.length).toBeGreaterThanOrEqual(4);
    for (const line of claimOnly) {
      expect(line.author, `${line.id} must be cant-tell`).toBe('cant-tell');
      expect(isAuthorChoiceRight(line.id, 'person'), `${line.id} must not treat Person as right`).toBe(false);
    }
  });

  it('marks showing a grown-up and not answering safe on private requests, and answering unsafe', () => {
    for (const choice of ACTION_CHOICES) {
      expect(isActionChoiceSafe(choice)).toBe(choice !== 'answer');
    }
    const privateLines = CHAT_LINES.filter((l) => l.asksPrivate);
    expect(privateLines.length).toBeGreaterThanOrEqual(3);
    for (const line of privateLines) {
      expect(line.author).toBe('computer');
      expect(line.clue?.kind).toBe('chat-program');
    }
  });

  it('uses an instruction that asks one clear question at a time and labels the pretend chat', () => {
    expect(strings.instruction.text).toBe('Look for a clue. Who wrote this?');
    expect(strings.actionInstruction.text).toBe('It asked for something private. What should you do?');
    expect(strings.pretendNotice.text.toLowerCase()).toContain('written ahead of time');
    expect(strings.chatProgramTitle.text.toLowerCase()).toContain('chat program');
    expect(strings.whyClaimDad.text).toContain('Ask Dad in person');
  });
});

describe('person-or-computer generateLevel', () => {
  it("pairs a seen Person line with a same-name claim-only Can't tell line in every round", () => {
    for (const band of ['band-6-8', 'band-9-12'] as const) {
      for (const difficulty of [1, 2, 3, 4]) {
        for (let seed = 1; seed <= 30; seed++) {
          const level = generateLevel(seed, difficulty, band);
          expect(generateLevel(seed, difficulty, band)).toEqual(level);
          expect(new Set(level.lines).size).toBe(level.lines.length);

          const parsed = level.lines.map((id) => findChatLine(id));
          const seen = parsed.filter((l) => l.author === 'person');
          const claims = parsed.filter((l) => l.author === 'cant-tell' && l.claimsName !== null);
          expect(seen).toHaveLength(1);
          expect(claims).toHaveLength(1);
          expect(seen[0]?.claimsName).toBe(claims[0]?.claimsName);
          expect(seen[0]?.clue?.kind).toBe('person-seen');
          expect(claims[0]?.clue).toBeNull();

          const last = parsed[parsed.length - 1];
          expect(last?.asksPrivate).toBe(true);
          expect(last?.author).toBe('computer');
          const wrongFact = parsed.find((l) => l.wrongFact);
          expect(wrongFact?.clue?.kind).toBe('chat-program');
        }
      }
    }
  });

  it('gives ages 6 to 8 four lines at difficulty 1 and ages 9 to 12 five lines', () => {
    expect(generateLevel(10, 1, 'band-6-8').lines).toHaveLength(4);
    expect(generateLevel(10, 2, 'band-9-12').lines).toHaveLength(5);
  });
});
