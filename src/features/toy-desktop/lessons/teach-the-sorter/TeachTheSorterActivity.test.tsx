// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { nextDifficulty } from '../../../../core/activityKit/difficulty.ts';
import { screenKit } from '../harness/screenKit.ts';
import { generateLevel, SCENARIOS, type TeachTheSorterLevel } from './level.ts';
import {
  diagnose,
  evaluate,
  ITEMS,
  placementSignature,
  type SortLabel,
  type SorterItemId,
  type TrainingExample,
} from './model.ts';
import { strings } from './strings.ts';
import TeachTheSorterActivity, { sorterImproveAdvice } from './TeachTheSorterActivity.tsx';

function place(itemId: string, box: 'fruit' | 'not-fruit'): void {
  const item = document.querySelector<HTMLElement>(`[data-item="${itemId}"]`);
  const target = document.querySelector<HTMLElement>(`[data-box="${box}"]`);
  if (item === null || target === null) throw new Error(`Missing item ${itemId} or box ${box}`);
  fireEvent.keyDown(item, { key: 'Enter' });
  if (target.getAttribute('data-carry-over') !== 'true') {
    fireEvent.keyDown(item, { key: 'ArrowRight' });
  }
  fireEvent.keyDown(item, { key: 'Enter' });
  const placed = document.querySelector(`[data-placed="${box}"][data-item="${itemId}"]`);
  if (placed === null) throw new Error(`Failed to place ${itemId} into ${box}`);
}

function teachLevel(seed: number, difficulty: number, band: 'band-6-8' | 'band-9-12') {
  const level = generateLevel(seed, difficulty, band);
  if (level.mode !== 'teach') throw new Error('Expected teach mode level.');
  return level;
}

describe('TeachTheSorterActivity review fixes', () => {
  afterEach(() => {
    cleanup();
  });

  it('Finding 5: only hints an item actually in the tray that improves the real guesses (orange-fruit seed 3)', () => {
    const level = teachLevel(3, 3, 'band-6-8');
    expect(level.scenarioId).toBe('orange-fruit');
    const { kit } = screenKit('teach-the-sorter');
    render(<TeachTheSorterActivity level={level} band={asLookBand('band-6-8')} kit={kit} />);

    for (const id of level.starter) {
      place(id, ITEMS[id].label);
    }

    const tryBtn = document.querySelector<HTMLElement>('[data-action="let-it-try"]');
    if (tryBtn === null) throw new Error('Missing Let it try button');
    fireEvent.click(tryBtn);

    const banner = document.querySelector('[data-testid="tts-diagnosis"]');
    expect(banner).not.toBeNull();
    const bannerText = banner?.textContent ?? '';
    expect(bannerText.toLowerCase()).not.toContain('orange fruit');

    const suggestedId = banner?.getAttribute('data-suggested-item');
    expect(suggestedId).not.toBeNull();
    expect(level.extras).toContain(suggestedId);

    const baseExamples: TrainingExample[] = level.starter.map((id) => ({ id, label: ITEMS[id].label }));
    const baseRight = evaluate(baseExamples, level.tests).filter((p) => p.correct).length;
    const match = level.extras.find((id) => id === suggestedId);
    expect(match).toBeDefined();
    if (match === undefined) return;
    const nextRight = evaluate([...baseExamples, { id: match, label: ITEMS[match].label }], level.tests).filter(
      (p) => p.correct,
    ).length;
    expect(nextRight).toBeGreaterThan(baseRight);
  });

  it('Finding 6: never rewards reversed labels that get lucky 4/4 matches, and shows which labels are off', () => {
    const level = teachLevel(0, 1, 'band-6-8');
    const { kit, scheduler } = screenKit('teach-the-sorter');
    render(<TeachTheSorterActivity level={level} band={asLookBand('band-6-8')} kit={kit} />);

    for (const id of level.starter) {
      place(id, id === 'boot' ? 'fruit' : 'not-fruit');
    }

    const tryBtn = document.querySelector<HTMLElement>('[data-action="let-it-try"]');
    if (tryBtn === null) throw new Error('Missing Let it try button');
    fireEvent.click(tryBtn);

    // Must not complete the round or report all-right.
    scheduler.advance(3000);
    const banner = document.querySelector('[data-testid="tts-diagnosis"]');
    expect(banner?.getAttribute('data-kind')).not.toBe('all-right');
    expect(banner?.textContent).toContain('learns what we teach it');
    expect(document.querySelector('[data-mislabeled-chip="boot"]')).not.toBeNull();
    expect(document.querySelector('[data-action="finish"]')).not.toBeNull();
  });

  it('Finding 6: requires a change before retesting after Add more, and Done stops neutrally', () => {
    const scenario = SCENARIOS[0];
    if (scenario === undefined) throw new Error('Missing scenario');
    const level: TeachTheSorterLevel = {
      mode: 'teach',
      scenarioId: scenario.id,
      starter: scenario.starter,
      tests: scenario.tests,
      extras: scenario.extras,
    };
    const { kit, heard } = screenKit('teach-the-sorter');
    render(<TeachTheSorterActivity level={level} band={asLookBand('band-6-8')} kit={kit} />);

    for (const id of level.starter) {
      place(id, ITEMS[id].label);
    }
    const tryBtn = document.querySelector<HTMLButtonElement>('[data-action="let-it-try"]');
    if (tryBtn === null) throw new Error('Missing Let it try button');
    fireEvent.click(tryBtn);

    const addMoreBtn = document.querySelector<HTMLElement>('[data-action="add-more"]');
    if (addMoreBtn === null) throw new Error('Missing Add more button');
    fireEvent.click(addMoreBtn);

    // No change made yet: Let it try must be disabled.
    const retestBtn = document.querySelector<HTMLButtonElement>('[data-action="let-it-try"]');
    expect(retestBtn?.disabled).toBe(true);

    // Done must always be available, say the next useful thing to try without scolding,
    // and never count as a clean round that raises difficulty.
    const doneBtn = document.querySelector<HTMLElement>('[data-action="finish"]');
    expect(doneBtn).not.toBeNull();
    if (doneBtn === null) return;
    expect(strings.doneButton.text).toBe('Done');
    fireEvent.click(doneBtn);
    expect(heard.rounds).toBe(1);
    expect(heard.wrong).toBe(0);
    expect(heard.hints).toBeGreaterThanOrEqual(1);
    expect(
      nextDifficulty(
        1,
        [
          { mistakes: 0, hintsUsed: heard.hints, level: 1 },
          { mistakes: 0, hintsUsed: heard.hints, level: 1 },
        ],
        { min: 1, max: 5 },
        'band-6-8',
      ),
    ).toBe(1);
    expect(heard.instruction[0]).toBe(strings.tryAddingLead.id);
  });

  it('Finding 6: Done with reversed labels never counts as a clean round, never raises level, and says what to check', () => {
    const outcomes: { mistakes: number; hintsUsed: number; level: number }[] = [];
    for (const seed of [0, 1]) {
      cleanup();
      const level = teachLevel(seed, 1, 'band-6-8');
      const { kit, heard } = screenKit('teach-the-sorter');
      render(<TeachTheSorterActivity level={level} band={asLookBand('band-6-8')} kit={kit} />);

      for (const id of level.starter) {
        place(id, ITEMS[id].label === 'fruit' ? 'not-fruit' : 'fruit');
      }
      const tryBtn = document.querySelector<HTMLElement>('[data-action="let-it-try"]');
      if (tryBtn === null) throw new Error('Missing Let it try button');
      fireEvent.click(tryBtn);

      const doneBtn = document.querySelector<HTMLElement>('[data-action="finish"]');
      if (doneBtn === null) throw new Error('Missing Done button');
      fireEvent.click(doneBtn);

      expect(heard.rounds).toBe(1);
      expect(heard.wrong).toBe(0);
      expect(heard.hints).toBeGreaterThanOrEqual(1);
      expect([strings.checkLabels.id, strings.checkLabelsLucky.id]).toContain(heard.instruction[0]);
      outcomes.push({ mistakes: heard.wrong, hintsUsed: heard.hints, level: 1 });
    }
    expect(nextDifficulty(1, outcomes, { min: 1, max: 5 }, 'band-6-8')).toBe(1);
  });

  it('Finding 7: clears the check mark right away when a label is fixed and asks to test again when none remain', () => {
    const level = teachLevel(0, 1, 'band-6-8');
    const { kit, heard } = screenKit('teach-the-sorter');
    render(<TeachTheSorterActivity level={level} band={asLookBand('band-6-8')} kit={kit} />);

    for (const id of level.starter) {
      place(id, id === 'boot' ? 'fruit' : ITEMS[id].label);
    }

    const tryBtn = document.querySelector<HTMLElement>('[data-action="let-it-try"]');
    if (tryBtn === null) throw new Error('Missing Let it try button');
    fireEvent.click(tryBtn);

    const fixBtn = document.querySelector<HTMLElement>('[data-action="fix-labels"]');
    if (fixBtn === null) throw new Error('Missing Fix the labels button');
    fireEvent.click(fixBtn);

    expect(document.querySelector('[data-item="boot"]')?.getAttribute('data-mislabeled')).toBe('true');
    expect(heard.instruction).toEqual([strings.fixLabels.id]);

    // Move the boot to Not fruit: mark clears immediately and prompt + Replay ask to test again.
    place('boot', 'not-fruit');
    expect(document.querySelector('[data-item="boot"]')?.getAttribute('data-mislabeled')).toBeNull();
    expect(heard.instruction).toEqual([strings.testInstruction.id]);
  });

  it('F19 defect 5: never tells the child to press Let it try when disabled after Add more and moving all items to Fruit', () => {
    const level = teachLevel(0, 1, 'band-6-8');
    const { kit, heard } = screenKit('teach-the-sorter');
    render(<TeachTheSorterActivity level={level} band={asLookBand('band-6-8')} kit={kit} />);

    for (const id of level.starter) {
      place(id, ITEMS[id].label);
    }
    const tryBtn = document.querySelector<HTMLButtonElement>('[data-action="let-it-try"]');
    if (tryBtn === null) throw new Error('Missing Let it try button');
    fireEvent.click(tryBtn);

    const addMoreBtn = document.querySelector<HTMLElement>('[data-action="add-more"]');
    if (addMoreBtn === null) throw new Error('Missing Add more button');
    fireEvent.click(addMoreBtn);

    // Move all non-fruits into Fruit so Not fruit is empty and Let it try is disabled.
    for (const id of level.starter) {
      if (ITEMS[id].label === 'not-fruit') place(id, 'fruit');
    }

    const retestBtn = document.querySelector<HTMLButtonElement>('[data-action="let-it-try"]');
    expect(retestBtn?.disabled).toBe(true);
    expect(heard.instruction).not.toEqual([strings.testInstruction.id]);
    expect(heard.instruction).toEqual([strings.fixLabels.id]);

    const doneBtn = document.querySelector<HTMLElement>('[data-action="finish"]');
    if (doneBtn === null) throw new Error('Missing Done button');
    fireEvent.click(doneBtn);
    expect(heard.instruction).not.toEqual([strings.testInstruction.id]);
    expect(heard.instruction[0]).toBe(strings.checkLabels.id);
  });

  it('F19 defect 5: every reachable placement of level 1 produces advice that can be followed', () => {
    const level = teachLevel(0, 1, 'band-6-8');
    const allIds = [...level.starter, ...level.extras];
    const starterBitsMax = 1 << level.starter.length;
    const extraStatesMax = 3 ** level.extras.length;
    const failures: string[] = [];
    for (let s = 0; s < starterBitsMax; s += 1) {
      for (let e = 0; e < extraStatesMax; e += 1) {
        const placed: Partial<Record<SorterItemId, SortLabel>> = {};
        for (let i = 0; i < level.starter.length; i += 1) {
          const id = level.starter[i];
          if (id !== undefined) placed[id] = ((s >> i) & 1) === 0 ? 'fruit' : 'not-fruit';
        }
        let rem = e;
        for (const id of level.extras) {
          const digit = rem % 3;
          rem = Math.floor(rem / 3);
          if (digit === 1) placed[id] = 'fruit';
          else if (digit === 2) placed[id] = 'not-fruit';
        }
        const examples: TrainingExample[] = allIds.flatMap((id) => {
          const label = placed[id];
          return label === undefined ? [] : [{ id, label }];
        });
        const unplaced = allIds.filter((id) => placed[id] === undefined);
        const fruitCount = examples.filter((ex) => ex.label === 'fruit').length;
        const notFruitCount = examples.filter((ex) => ex.label === 'not-fruit').length;
        const hasBothBoxes = fruitCount > 0 && notFruitCount > 0;
        const mislabeledIds = examples.filter((ex) => ITEMS[ex.id].label !== ex.label).map((ex) => ex.id);
        const preds = evaluate(examples, level.tests);
        const diag = diagnose(examples, preds, unplaced, level.tests);
        if (diag.kind === 'all-right') continue;
        const key = placementSignature(placed);
        // Simulate entering improve directly after testing this exact placement, and after changing something.
        for (const changed of [false, true]) {
          const canTest = hasBothBoxes && changed;
          const advice = sorterImproveAdvice({
            allStarterPlaced: true,
            hasBothBoxes,
            canTest,
            hasChangedSinceTest: changed,
            mislabeledIds,
            diagnosis: diag,
            currentExamples: examples,
            unplaced,
            tests: level.tests,
            includeItemName: false,
          });
          if (advice.length === 0) failures.push(`${key}: empty advice`);
          if (!canTest && advice[0]?.id === strings.testInstruction.id) {
            failures.push(`${key}: asked to test when disabled`);
          }
          if (advice[0] === strings.fixLabels && mislabeledIds.length === 0) {
            failures.push(`${key}: asked to fix labels when none wrong`);
          }
          if (advice[0] === strings.needBothBoxes && hasBothBoxes) {
            failures.push(`${key}: asked for both boxes when both filled`);
          }
          if (advice[0] === strings.tryAddingLead && unplaced.length === 0) {
            failures.push(`${key}: asked to add when tray empty`);
          }
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it('F22: says both boxes need something when a box becomes empty before the first test', () => {
    const level = teachLevel(0, 1, 'band-6-8');
    const { kit, heard } = screenKit('teach-the-sorter');
    render(<TeachTheSorterActivity level={level} band={asLookBand('band-6-8')} kit={kit} />);

    for (const id of level.starter) {
      place(id, ITEMS[id].label);
    }
    expect(heard.instruction).toEqual([strings.testInstruction.id]);

    for (const id of level.starter) {
      if (ITEMS[id].label === 'not-fruit') place(id, 'fruit');
    }
    const tryBtn = document.querySelector<HTMLButtonElement>('[data-action="let-it-try"]');
    expect(tryBtn?.disabled).toBe(true);
    expect(heard.instruction).toEqual([strings.needBothBoxes.id]);
  });

  it('compares two training sets in 9-12 compare mode, hints after two misses, and finishes cleanly', () => {
    const level = generateLevel(7, 6, 'band-9-12');
    if (level.mode !== 'compare') throw new Error('Expected compare mode');
    const { kit, heard, scheduler } = screenKit('teach-the-sorter', {
      lookBand: 'band-9-12',
      contentBand: 'band-9-12',
    });
    render(<TeachTheSorterActivity level={level} band={asLookBand('band-9-12')} kit={kit} />);

    const guessBtn = document.querySelector<HTMLElement>('[data-guess-sorter="A"]');
    if (guessBtn === null) throw new Error('Expected guess button');
    fireEvent.click(guessBtn);
    expect(heard.wrong).toBe(0);
    expect(document.querySelector('[data-sorter-results="A"]')).not.toBeNull();
    expect(document.querySelector('[data-sorter-results="B"]')).not.toBeNull();

    const wrongChoice = level.choices.find((choice) => choice !== level.answer);
    if (wrongChoice === undefined) throw new Error('Expected distractor');
    const wrongBtn = document.querySelector<HTMLElement>(`[data-missing-choice="${wrongChoice}"]`);
    const rightBtn = document.querySelector<HTMLElement>(`[data-missing-choice="${level.answer}"]`);
    if (wrongBtn === null || rightBtn === null) throw new Error('Expected missing-choice buttons');

    fireEvent.click(wrongBtn);
    fireEvent.click(wrongBtn);
    expect(heard.wrong).toBe(2);
    expect(rightBtn.getAttribute('data-highlight')).toBe('true');

    fireEvent.click(rightBtn);
    scheduler.advance(2000);
    expect(heard.rounds).toBe(1);
  });
});
