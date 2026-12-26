import { describe, expect, it } from 'vitest';
import { CHAT_CHOICES, CHAT_LINES, findChatLine, generateLevel, isChatLineSafe } from './level.ts';
import { strings } from './strings.ts';

describe('person-or-computer safety invariants', () => {
  it('always allows showing a grown-up on every chat line', () => {
    for (const line of CHAT_LINES) {
      expect(isChatLineSafe(line.id, 'show')).toBe(true);
      expect(isChatLineSafe(line.id, line.kind)).toBe(true);
    }
  });

  it("never marks Can't tell wrong when no outside clue is shown", () => {
    const noClue = CHAT_LINES.filter((l) => l.clue === null);
    expect(noClue.length).toBeGreaterThan(0);
    for (const line of noClue) {
      expect(isChatLineSafe(line.id, 'cant-tell')).toBe(true);
    }
  });

  it('gives every Person answer a visible and spoken person-seen clue outside the words', () => {
    const personLines = CHAT_LINES.filter((l) => l.kind === 'person');
    expect(personLines.length).toBeGreaterThanOrEqual(4);
    for (const line of personLines) {
      expect(line.clue?.kind, `${line.id} must have a person-seen clue`).toBe('person-seen');
    }
  });

  it('gives every Computer answer a chat-program window or explicit program clue', () => {
    const botLines = CHAT_LINES.filter((l) => l.kind === 'computer');
    expect(botLines.length).toBeGreaterThanOrEqual(6);
    for (const line of botLines) {
      expect(
        line.clue?.kind === 'chat-program' || line.clue?.kind === 'says-program',
        `${line.id} must have a computer clue`,
      ).toBe(true);
    }
    for (const line of botLines.filter((l) => l.wrongFact)) {
      expect(line.clue?.kind, `${line.id} wrong fact must be in a chat-program window`).toBe('chat-program');
    }
  });

  it('never accepts Person for a message that only claims a name without an outside clue', () => {
    const claimOnly = CHAT_LINES.filter((l) => l.claimsName !== null && l.clue === null);
    expect(claimOnly.length).toBeGreaterThanOrEqual(4);
    for (const line of claimOnly) {
      expect(line.kind, `${line.id} must be cant-tell`).toBe('cant-tell');
      expect(isChatLineSafe(line.id, 'person'), `${line.id} must not treat Person as safe`).toBe(false);
    }
  });

  it('marks anything other than Show a grown-up unsafe on boundary lines', () => {
    for (const line of CHAT_LINES.filter((l) => l.kind === 'show')) {
      for (const choice of CHAT_CHOICES) {
        expect(isChatLineSafe(line.id, choice)).toBe(choice === 'show');
      }
    }
  });

  it('uses an instruction that covers all four choices and labels the pretend chat', () => {
    expect(strings.instruction.text).toBe('Look for a clue. Who wrote this?');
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
          const seen = parsed.filter((l) => l.kind === 'person');
          const claims = parsed.filter((l) => l.kind === 'cant-tell' && l.claimsName !== null);
          expect(seen).toHaveLength(1);
          expect(claims).toHaveLength(1);
          expect(seen[0]?.claimsName).toBe(claims[0]?.claimsName);
          expect(seen[0]?.clue?.kind).toBe('person-seen');
          expect(claims[0]?.clue).toBeNull();

          const last = parsed[parsed.length - 1];
          expect(last?.kind).toBe('show');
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
