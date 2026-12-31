// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { emojiNames } from '../../../../core/strings/shared/index.ts';
import { screenKit } from '../harness/screenKit.ts';
import CountItAndChartItActivity from './CountItAndChartItActivity.tsx';
import { generateLevel } from './level.ts';

describe('CountItAndChartItActivity review fixes', () => {
  afterEach(() => {
    cleanup();
  });

  it('Finding 7: exposes each thing to count as a named item without its total in the name', () => {
    const level = generateLevel(1, 3, 'band-9-12');
    const { kit } = screenKit('count-it-and-chart-it');
    render(<CountItAndChartItActivity level={level} band={asLookBand('band-9-12')} kit={kit} />);

    const strip = document.querySelector('[aria-label="Things to count"]');
    expect(strip).not.toBeNull();
    if (strip === null) return;

    for (const cat of level.categories) {
      const label = emojiNames[cat.id].text;
      const group = strip.querySelector(`[data-data-group="${cat.id}"]`);
      const imgs = group?.querySelectorAll(`img[alt="${label}"]`) ?? [];
      expect(imgs.length, `expected ${cat.count} named ${label} items`).toBe(cat.count);
      // No total count in any accessible name on the strip or its children.
      for (const el of group?.querySelectorAll('[aria-label], img[alt]') ?? []) {
        const name = el.getAttribute('aria-label') ?? el.getAttribute('alt') ?? '';
        expect(name).not.toMatch(/\d/);
      }
    }
  });

  it('Finding 7: marks a wrong table row with a visible symbol, words, and linked accessible message', () => {
    const level = generateLevel(1, 3, 'band-9-12');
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

  it('Finding 8: uses picture wording in meadow mode and bar-length wording in table mode', () => {
    // Meadow (ages 6-8, level 3, seed 0)
    const meadow = generateLevel(0, 3, 'band-6-8');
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
    const meadowHintId = meadowKit.heard.said[meadowKit.heard.said.length - 1] ?? '';
    expect(meadowHintId).toMatch(/\.try(Most|Fewest)Meadow$/);
    cleanup();

    // Table (ages 9-12, level 3, seed 1)
    const table = generateLevel(1, 3, 'band-9-12');
    const tableWrong = table.categories.find((c) => c.id !== table.answer)?.id;
    if (tableWrong === undefined) throw new Error('Missing table wrong choice');
    const tableKit = screenKit('count-it-and-chart-it');
    render(<CountItAndChartItActivity level={table} band={asLookBand('band-9-12')} kit={tableKit.kit} />);
    for (const cat of table.categories) {
      const input = document.querySelector<HTMLInputElement>(`[data-count-input="${cat.id}"]`);
      if (input === null) throw new Error(`Missing input for ${cat.id}`);
      fireEvent.change(input, { target: { value: String(cat.count) } });
    }
    const checkBtn = document.querySelector<HTMLElement>('[data-action="check-table"]');
    if (checkBtn === null) throw new Error('Missing check button');
    fireEvent.click(checkBtn);
    const sortBtn = document.querySelector<HTMLElement>('[data-action="sort-table"]');
    if (sortBtn === null) throw new Error('Missing sort button');
    fireEvent.click(sortBtn);
    const tableWrongBtn = document.querySelector<HTMLElement>(`[data-chart-choice="${tableWrong}"]`);
    if (tableWrongBtn === null) throw new Error('Missing table wrong choice button');
    fireEvent.click(tableWrongBtn);
    const tableHintId = tableKit.heard.said[tableKit.heard.said.length - 1] ?? '';
    expect(tableHintId).toMatch(/\.try(Most|Fewest)Bar$/);
  });
});
