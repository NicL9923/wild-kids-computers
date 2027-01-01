// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { asLookBand } from '../../../../core/bands.ts';
import AMonthOfMoneyActivity from './AMonthOfMoneyActivity.tsx';
import { generateLevel, type FlexCategoryId, type MonthMoneyLevel } from './level.ts';
import { strings } from './strings.ts';

afterEach(cleanup);

const WANTS: readonly FlexCategoryId[] = ['dining', 'gear', 'fun'];

function open(level: MonthMoneyLevel) {
  const fake = createFakeKit({ lookBand: 'band-9-12' });
  const { container } = render(<AMonthOfMoneyActivity level={level} band={asLookBand('band-9-12')} kit={fake.kit} />);
  const find = (selector: string) => {
    const button = container.querySelector<HTMLButtonElement>(selector);
    if (button === null) throw new Error(`Missing ${selector}`);
    return button;
  };
  const press = (selector: string) => fireEvent.click(find(selector));
  const amount = (id: FlexCategoryId) =>
    Number(find(`[data-amount="${id}"]`).textContent?.replaceAll(/[^0-9.]/g, '')) * 100;
  /** Presses minus or plus until the category holds `cents`. */
  const set = (id: FlexCategoryId, cents: number) => {
    for (let presses = 0; presses < 200 && amount(id) !== cents; presses += 1) {
      press(`[data-adjust="${id}-${amount(id) > cents ? 'down' : 'up'}"]`);
    }
    expect(amount(id)).toBe(cents);
  };
  const check = () => press('[data-action="check-plan"]');
  const calls = (name: string) => fake.calls.filter(({ call }) => call === name);
  const why = () => container.querySelector('[data-why-note="true"]')?.textContent;
  return { container, calls, check, press, set, why };
}

/** Spends nothing on wants and saves the goal in the week the second paycheck comes. */
function solvePlan({ check, press, set }: ReturnType<typeof open>, level: MonthMoneyLevel): void {
  for (const want of WANTS) set(want, 0);
  set('savings', level.savingsGoalCents);
  press('[data-savings-week="3"]');
  check();
}

const levels = [1, 2, 3, 4, 5].map((difficulty) => generateLevel(3, difficulty));

describe('AMonthOfMoneyActivity', () => {
  it.each(levels)('lets a level $difficulty plan with no wants and enough savings through', (level) => {
    const view = open(level);
    solvePlan(view, level);
    expect(view.calls('correct')).toHaveLength(1);
    view.press('[data-action="next"]');
    // A surprise bill, where there is one, keeps the round going.
    expect(view.calls('round-complete')).toHaveLength(level.surprise === null ? 1 : 0);
  });

  it.each(levels.flatMap((level) => (level.surprise === null ? [] : [{ level, surprise: level.surprise }])))(
    'takes the $surprise.kind bill out of savings and checks the plan again',
    ({ level, surprise }) => {
      const view = open(level);
      solvePlan(view, level);
      view.press('[data-action="next"]');
      expect(view.container.querySelector(`[data-surprise-bill="${surprise.kind}"]`)).not.toBeNull();
      view.set('savings', surprise.minSavingsAfterCents);
      view.check();
      view.press('[data-action="next"]');
      expect(view.calls('round-complete')).toHaveLength(1);
    },
  );

  it('says savings are too low, then points at the savings row', () => {
    const [level] = levels;
    if (level === undefined) throw new Error('No level');
    const { container, calls, check, set, why } = open(level);
    for (const want of WANTS) set(want, 0);
    set('savings', 0);
    check();
    expect(why()).toBe(strings.nudgeLowSavings.text);
    expect(container.querySelector('[data-highlight="true"]')).toBeNull();
    check();
    expect(calls('hint')).toHaveLength(1);
    expect(container.querySelector('[data-category="savings"]')?.getAttribute('data-highlight')).toBe('true');
  });

  it('says the plan spends more than the paychecks bring in', () => {
    const [level] = levels;
    if (level === undefined) throw new Error('No level');
    const { check, set, why } = open(level);
    set('savings', level.savingsGoalCents);
    set('fun', level.incomeCents - (level.incomeCents % level.stepCents));
    check();
    expect(why()).toBe(strings.nudgeOverBudget.text);
  });
});
