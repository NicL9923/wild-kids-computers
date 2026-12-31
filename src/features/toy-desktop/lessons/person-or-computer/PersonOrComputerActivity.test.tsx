// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { screenKit } from '../harness/screenKit.ts';
import { CHAT_LINES, findChatLine, generateLevel } from './level.ts';
import PersonOrComputerActivity from './PersonOrComputerActivity.tsx';
import { strings } from './strings.ts';

describe('PersonOrComputerActivity review fixes', () => {
  afterEach(() => {
    cleanup();
  });

  it('Finding 1: grades the closing privacy message on author first, then asks what to do', () => {
    const level = generateLevel(1, 3, 'band-6-8');
    const closingId = level.lines[level.lines.length - 1];
    expect(closingId).toBe('show-password');
    if (closingId === undefined) return;

    const { kit, heard } = screenKit('person-or-computer');
    render(<PersonOrComputerActivity level={{ lines: [closingId] }} band={asLookBand('band-6-8')} kit={kit} />);

    // Author question first: Show a grown-up is safe and never a mistake, but does not answer the author.
    const showDuringAuthor = document.querySelector<HTMLElement>('[data-choice="show"]');
    expect(showDuringAuthor).not.toBeNull();
    if (showDuringAuthor === null) return;
    fireEvent.click(showDuringAuthor);
    expect(heard.wrong).toBe(0);
    expect(document.querySelector('[data-action="next"]')).toBeNull();
    expect(document.querySelector('[data-choice="computer"]')).not.toBeNull();

    // Computer is the right author because the chat-program window clue says a computer wrote it.
    const computerBtn = document.querySelector<HTMLElement>('[data-choice="computer"]');
    expect(computerBtn).not.toBeNull();
    if (computerBtn === null) return;
    fireEvent.click(computerBtn);
    expect(heard.wrong).toBe(0);

    // Second visible, spoken question asks what to do about the private request.
    expect(document.querySelector('[data-action="next"]')).toBeNull();
    expect(document.querySelector('[data-choice="answer"]')).not.toBeNull();
    expect(document.querySelector('[data-choice="dont-answer"]')).not.toBeNull();
    expect(document.querySelector('[data-choice="show"]')).not.toBeNull();
    expect(heard.instruction).not.toContain(strings.instruction.id);

    // Answering is not safe.
    const answerBtn = document.querySelector<HTMLElement>('[data-choice="answer"]');
    if (answerBtn === null) return;
    fireEvent.click(answerBtn);
    expect(heard.wrong).toBe(1);

    // Showing a grown-up or not answering is safe and lets the child move on.
    const dontAnswerBtn = document.querySelector<HTMLElement>('[data-choice="dont-answer"]');
    if (dontAnswerBtn === null) return;
    fireEvent.click(dontAnswerBtn);
    expect(heard.wrong).toBe(1);
    const nextBtn = document.querySelector<HTMLElement>('[data-action="next"]');
    expect(nextBtn).not.toBeNull();
    if (nextBtn === null) return;
    fireEvent.click(nextBtn);
    expect(heard.rounds).toBe(1);
  });

  it('Finding 1: never finishes a round solely by clicking Show a grown-up on author questions', () => {
    const level = generateLevel(0, 1, 'band-6-8');
    const { kit, heard } = screenKit('person-or-computer');
    render(<PersonOrComputerActivity level={level} band={asLookBand('band-6-8')} kit={kit} />);

    const showBtn = document.querySelector<HTMLElement>('[data-choice="show"]');
    expect(showBtn).not.toBeNull();
    if (showBtn === null) return;
    fireEvent.click(showBtn);
    expect(heard.wrong).toBe(0);
    expect(heard.rounds).toBe(0);
    expect(document.querySelector('[data-action="next"]')).toBeNull();
    expect(document.querySelector('[data-line]')?.getAttribute('data-line')).toBe(level.lines[0]);
  });

  it('Finding 3: requires a rendered outside clue on screen for every computer line, including self-descriptions', () => {
    const selfDescriptions = ['bot-not-person', 'bot-no-feelings', 'bot-makes-mistakes'] as const;
    for (const id of selfDescriptions) {
      const { kit, heard } = screenKit('person-or-computer');
      render(<PersonOrComputerActivity level={{ lines: [id] }} band={asLookBand('band-6-8')} kit={kit} />);

      const windowEl = document.querySelector('[data-window-kind]');
      const clueEl = document.querySelector('[data-clue="chat-program"]');
      expect(windowEl?.getAttribute('data-window-kind'), `${id} must sit in a marked chat-program window`).toBe(
        'chat-program',
      );
      expect(clueEl, `${id} must render a visible outside chat-program clue`).not.toBeNull();
      expect(clueEl?.textContent).toBe(strings.clueChatProgram.text);
      expect(heard.instruction).toContain(strings.clueChatProgram.id);
      cleanup();
    }

    // Check every line by its rendered clue instead of internal tags.
    for (const line of CHAT_LINES) {
      const { kit, heard } = screenKit('person-or-computer');
      render(<PersonOrComputerActivity level={{ lines: [line.id] }} band={asLookBand('band-6-8')} kit={kit} />);
      const hasPersonClue = document.querySelector('[data-clue="person-seen"]') !== null;
      const hasProgramWindow =
        document.querySelector('[data-window-kind="chat-program"]') !== null &&
        document.querySelector('[data-clue="chat-program"]') !== null;

      const observed = hasPersonClue ? 'person' : hasProgramWindow ? 'computer' : 'cant-tell';
      expect(observed, `${line.id} rendered clue must match its graded author`).toBe(line.author);
      const expectedSpokenClue =
        observed === 'computer' ? heard.instruction.includes(strings.clueChatProgram.id) : true;
      expect(expectedSpokenClue, `${line.id} computer clue must be spoken`).toBe(true);
      if (observed === 'cant-tell') {
        const cantTell = document.querySelector<HTMLElement>('[data-choice="cant-tell"]');
        if (cantTell === null) throw new Error(`Missing Can't tell button for ${line.id}`);
        fireEvent.click(cantTell);
      }
      expect(heard.wrong, `${line.id} without rendered outside clue must accept Can't tell`).toBe(0);
      cleanup();
    }
  });

  it('Finding 4: replaces the wrong claim in Replay with the correction after answering', () => {
    const level = generateLevel(0, 1, 'band-6-8');
    const spiderId = level.lines.find((id) => findChatLine(id).wrongFact);
    expect(spiderId).toBeDefined();
    if (spiderId === undefined) return;

    const { kit, heard } = screenKit('person-or-computer');
    render(<PersonOrComputerActivity level={{ lines: [spiderId] }} band={asLookBand('band-6-8')} kit={kit} />);

    const computerBtn = document.querySelector<HTMLElement>('[data-choice="computer"]');
    expect(computerBtn).not.toBeNull();
    if (computerBtn === null) return;
    fireEvent.click(computerBtn);

    const expectedFix =
      spiderId === 'bot-spider'
        ? strings.fixSpider
        : spiderId === 'bot-whale'
          ? strings.fixWhale
          : spiderId === 'bot-penguin'
            ? strings.fixPenguin
            : spiderId === 'bot-planets'
              ? strings.fixPlanets
              : spiderId === 'bot-moon'
                ? strings.fixMoon
                : strings.fixOctopus;

    expect(heard.instruction).toContain(expectedFix.id);
    expect(heard.instruction).not.toContain(
      spiderId === 'bot-spider'
        ? strings.botSpider.id
        : spiderId === 'bot-whale'
          ? strings.botWhale.id
          : spiderId === 'bot-penguin'
            ? strings.botPenguin.id
            : spiderId === 'bot-planets'
              ? strings.botPlanets.id
              : spiderId === 'bot-moon'
                ? strings.botMoon.id
                : strings.botOctopus.id,
    );
    expect(document.querySelector('[data-note-kind="fact"]')?.textContent).toContain(expectedFix.text);
  });
});
