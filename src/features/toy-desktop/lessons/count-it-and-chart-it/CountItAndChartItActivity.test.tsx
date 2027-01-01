// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { clearLocaleOverlay, setActiveLocale, setLocaleOverlay, t } from '../../../../core/strings/defineStrings.ts';
import { emojiNames } from '../../../../core/strings/shared/index.ts';
import { spanishOverlay } from '../../../../registry/spanishBundle.ts';
import { screenKit } from '../harness/screenKit.ts';
import CountItAndChartItActivity from './CountItAndChartItActivity.tsx';
import { generateLevel } from './level.ts';
import { strings } from './strings.ts';

function clickEl(selector: string): void {
  const el = document.querySelector<HTMLElement>(selector);
  if (el === null) throw new Error(`Missing ${selector}`);
  fireEvent.click(el);
}

describe('CountItAndChartItActivity', () => {
  afterEach(() => {
    cleanup();
  });

  it('exposes each thing to count as a named item without its total in the name', () => {
    const level = generateLevel(1, 2, 'band-9-12');
    if (level.mode !== 'table') throw new Error('Expected table level');
    const { kit } = screenKit('count-it-and-chart-it');
    render(<CountItAndChartItActivity level={level} band={asLookBand('band-9-12')} kit={kit} />);

    const strip = document.querySelector('[aria-label="Things to count"]');
    expect(strip).not.toBeNull();
    if (strip === null) return;

    for (const cat of level.categories) {
      const label = emojiNames[cat.id].text;
      const group = strip.querySelector(`[data-data-group="${cat.id}"]`);
      const imgs = group?.querySelectorAll(`img[alt="${label}"]`) ?? [];
      expect(imgs.length, `expected ${String(cat.count)} named ${label} items`).toBe(cat.count);
      for (const el of group?.querySelectorAll('[aria-label], img[alt]') ?? []) {
        const name = el.getAttribute('aria-label') ?? el.getAttribute('alt') ?? '';
        expect(name).not.toMatch(/\d/);
      }
    }
  });

  it('marks a wrong table row with a visible symbol, words, and linked accessible message', () => {
    const level = generateLevel(1, 2, 'band-9-12');
    if (level.mode !== 'table') throw new Error('Expected table level');
    const first = level.categories[0];
    if (first === undefined) throw new Error('Missing category');
    const { kit } = screenKit('count-it-and-chart-it');
    render(<CountItAndChartItActivity level={level} band={asLookBand('band-9-12')} kit={kit} />);

    for (const cat of level.categories) {
      const input = document.querySelector<HTMLInputElement>(`[data-count-input="${cat.id}"]`);
      if (input === null) throw new Error(`Missing input for ${cat.id}`);
      const value = cat.id === first.id ? Math.max(0, cat.count - 1) : cat.count;
      fireEvent.change(input, { target: { value: String(value) } });
    }

    const checkBtn = document.querySelector<HTMLElement>('[data-action="check-table"]');
    if (checkBtn === null) throw new Error('Missing check button');
    fireEvent.click(checkBtn);

    const wrongInput = document.querySelector<HTMLInputElement>(`[data-count-input="${first.id}"]`);
    expect(wrongInput?.getAttribute('aria-invalid')).toBe('true');
    const describedBy = wrongInput?.getAttribute('aria-describedby');
    expect(describedBy).toBeTruthy();
    if (describedBy === null || describedBy === undefined) return;
    const errEl = document.getElementById(describedBy);
    expect(errEl).not.toBeNull();
    expect(errEl?.textContent).toContain('!');
    expect(errEl?.textContent?.replaceAll('!', '').trim().length).toBeGreaterThan(0);
  });

  it('uses picture wording in meadow mode and bar-length wording in table mode', () => {
    const meadow = generateLevel(0, 2, 'band-6-8');
    if (meadow.mode !== 'meadow') throw new Error('Expected meadow level');
    const meadowWrong = meadow.categories.find((c) => c.id !== meadow.answer)?.id;
    if (meadowWrong === undefined) throw new Error('Missing wrong choice');
    const meadowKit = screenKit('count-it-and-chart-it');
    render(<CountItAndChartItActivity level={meadow} band={asLookBand('band-6-8')} kit={meadowKit.kit} />);
    for (const item of document.querySelectorAll<HTMLElement>('[data-meadow-item]')) {
      fireEvent.click(item);
    }
    const meadowWrongBtn = document.querySelector<HTMLElement>(`[data-chart-choice="${meadowWrong}"]`);
    if (meadowWrongBtn === null) throw new Error('Missing meadow wrong choice button');
    fireEvent.click(meadowWrongBtn);
    expect(meadowKit.heard.said.at(-1) ?? '').toMatch(/\.try(Most|Fewest)Meadow$/);
    cleanup();

    const table = generateLevel(1, 2, 'band-9-12');
    if (table.mode !== 'table') throw new Error('Expected table level');
    const tableWrong = table.categories.find((c) => c.id !== table.answer)?.id;
    if (tableWrong === undefined) throw new Error('Missing table wrong choice');
    const tableKit = screenKit('count-it-and-chart-it');
    render(<CountItAndChartItActivity level={table} band={asLookBand('band-9-12')} kit={tableKit.kit} />);
    for (const cat of table.categories) {
      const input = document.querySelector<HTMLInputElement>(`[data-count-input="${cat.id}"]`);
      if (input === null) throw new Error(`Missing input for ${cat.id}`);
      fireEvent.change(input, { target: { value: String(cat.count) } });
    }
    clickEl('[data-action="check-table"]');
    clickEl('[data-action="sort-table"]');
    clickEl(`[data-chart-choice="${tableWrong}"]`);
    expect(tableKit.heard.said.at(-1) ?? '').toMatch(/\.try(Most|Fewest)Bar$/);
  });

  it('completes a scaled-bars round and highlights the answer after two misses', () => {
    const level = generateLevel(5, 4, 'band-9-12');
    if (level.mode !== 'scaled-bars') throw new Error('Expected scaled-bars level');
    const { kit, heard, scheduler } = screenKit('count-it-and-chart-it', {
      lookBand: 'band-9-12',
      contentBand: 'band-9-12',
    });
    render(<CountItAndChartItActivity level={level} band={asLookBand('band-9-12')} kit={kit} />);

    const wrongChoice = level.numberChoices.find((n) => n !== level.answer);
    if (wrongChoice === undefined) throw new Error('Expected distractor');
    const wrongBtn = document.querySelector<HTMLElement>(`[data-number-choice="${String(wrongChoice)}"]`);
    const rightBtn = document.querySelector<HTMLElement>(`[data-number-choice="${String(level.answer)}"]`);
    if (wrongBtn === null || rightBtn === null) throw new Error('Missing number choice buttons');

    fireEvent.click(wrongBtn);
    fireEvent.click(wrongBtn);
    expect(heard.wrong).toBe(2);
    expect(rightBtn.getAttribute('data-highlight')).toBe('true');

    fireEvent.click(rightBtn);
    scheduler.advance(1500);
    expect(heard.rounds).toBe(1);
  });

  it('completes a 9-12 data investigation: question, fix bad value, Total, chart, and claim', () => {
    const level = generateLevel(9, 6, 'band-9-12');
    if (level.mode !== 'investigate') throw new Error('Expected investigate level');
    const { kit, heard, scheduler } = screenKit('count-it-and-chart-it', {
      lookBand: 'band-9-12',
      contentBand: 'band-9-12',
    });
    render(<CountItAndChartItActivity level={level} band={asLookBand('band-9-12')} kit={kit} />);

    clickEl(`[data-question-choice="${level.rightQuestion}"]`);
    clickEl(`[data-clean-row="${level.badRowId}"]`);
    clickEl('[data-action="fix-bad-row"]');
    clickEl('[data-action="add-total"]');
    expect(document.querySelector('[data-testid="cic-total-value"]')?.textContent).toBe(String(level.total));

    clickEl(`[data-chart-kind="${level.rightChart}"]`);
    expect(document.querySelector(`[data-rendered-chart="${level.rightChart}"]`)).not.toBeNull();
    clickEl(`[data-claim-choice="${level.rightClaim}"]`);
    scheduler.advance(1500);
    expect(heard.rounds).toBe(1);
  });

  it('uses plural names in English and Spanish for how-many-more questions', () => {
    // Find a scaled-bars round with rabbits and ladybugs (or any pair) and verify plural wording.
    const level = generateLevel(5, 4, 'band-9-12');
    if (level.mode !== 'scaled-bars') throw new Error('Expected scaled-bars level');
    const [firstId, secondId] = level.comparePair;
    const firstPlural = strings[`plural-${firstId}`];
    const secondPlural = strings[`plural-${secondId}`];

    const enKit = screenKit('count-it-and-chart-it', {
      lookBand: 'band-9-12',
      contentBand: 'band-9-12',
    });
    render(<CountItAndChartItActivity level={level} band={asLookBand('band-9-12')} kit={enKit.kit} />);
    const enTitle = document.querySelector('.cic-panel-title')?.textContent ?? '';
    expect(enTitle).toContain(`How many more ${firstPlural.text} than ${secondPlural.text}?`);
    expect(enKit.heard.instruction).toContain(firstPlural.id);
    expect(enKit.heard.instruction).toContain(secondPlural.id);
    cleanup();

    setLocaleOverlay('es', spanishOverlay);
    setActiveLocale('es');
    try {
      const esKit = screenKit('count-it-and-chart-it', {
        lookBand: 'band-9-12',
        contentBand: 'band-9-12',
      });
      render(<CountItAndChartItActivity level={level} band={asLookBand('band-9-12')} kit={esKit.kit} />);
      const esTitle = document.querySelector('.cic-panel-title')?.textContent ?? '';
      expect(esTitle).toContain(`¿Cuánto mayor es el número de ${t(firstPlural)} que el de ${t(secondPlural)}?`);
      expect(t(strings['plural-rabbit'])).toBe('conejos');
      expect(t(strings['plural-ladybug'])).toBe('mariquitas');
      expect(t(strings['plural-fish'])).toBe('peces');
      expect(t(strings['plural-sun'])).toBe('días soleados');
    } finally {
      setActiveLocale('en');
      clearLocaleOverlay('es');
    }
  });
});
