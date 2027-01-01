// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { asLookBand } from '../../../../core/bands.ts';
import { generateLevel } from './level.ts';
import RunAHomeForAWeekActivity from './RunAHomeForAWeekActivity.tsx';
import { strings } from './strings.ts';

afterEach(cleanup);

const PLAN_LEVELS = [2, 3, 4, 5];

function open(difficulty: number, seed = 3) {
  const level = generateLevel(seed, difficulty);
  const fake = createFakeKit({ lookBand: 'band-9-12' });
  const { container } = render(
    <RunAHomeForAWeekActivity level={level} band={asLookBand('band-9-12')} kit={fake.kit} />,
  );
  const press = (selector: string) => {
    const button = container.querySelector(selector);
    if (button === null) throw new Error(`Missing ${selector}`);
    fireEvent.click(button);
  };
  const check = () => press('[data-action="check-plan"]');
  /** Picks the cheapest or the dearest of each kind, which a budget either always or never allows. */
  const plan = (end: 'cheapest' | 'dearest') => {
    for (const options of [level.mealOptions, level.laundryOptions, level.cleaningOptions]) {
      const byPrice = [...options].toSorted((a, b) => a.priceCents - b.priceCents);
      press(`[data-pick="${String(byPrice.at(end === 'cheapest' ? 0 : -1)?.id)}"]`);
    }
  };
  const calls = (name: string) => fake.calls.filter(({ call }) => call === name);
  const why = () => container.querySelector('[data-why-note="true"]')?.textContent;
  return { container, calls, check, plan, press, why };
}

describe('RunAHomeForAWeekActivity', () => {
  it('asks for the missing parts of the plan without counting a mistake', () => {
    const { calls, check, why } = open(2);
    check();
    expect(why()).toBe(strings.nudgeIncomplete.text);
    expect(calls('wrong')).toHaveLength(0);
  });

  it.each(PLAN_LEVELS)('turns down a level %i plan that costs too much, and hints after two tries', (difficulty) => {
    const { container, calls, check, plan, why } = open(difficulty);
    plan('dearest');
    expect(container.querySelector('[data-metric="remaining"]')?.textContent).toMatch(/[-−]/);
    check();
    expect(why()).not.toBe('');
    expect(calls('hint')).toHaveLength(0);
    check();
    expect(calls('wrong')).toHaveLength(2);
    expect(calls('hint')).toHaveLength(1);
    expect(container.querySelectorAll('[data-hint="true"]')).toHaveLength(3);
  });

  it.each(PLAN_LEVELS)('accepts a level %i plan that fits the budget and ends the round once', (difficulty) => {
    const { container, calls, check, plan, press } = open(difficulty);
    plan('cheapest');
    check();
    expect(calls('correct')).toHaveLength(1);
    expect(container.querySelectorAll('[data-answer="true"]')).toHaveLength(3);
    press('[data-action="next"]');
    expect(calls('round-complete')).toHaveLength(1);
  });
});
