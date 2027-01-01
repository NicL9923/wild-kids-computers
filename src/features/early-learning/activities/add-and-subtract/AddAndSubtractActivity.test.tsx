// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { feedback, numberHandle } from '../../../../core/strings/shared/index.ts';
import AddAndSubtractActivity from './AddAndSubtractActivity.tsx';
import { explainPlan } from './explain.ts';
import type { AddLevel } from './level.ts';
import { strings } from './strings.ts';

afterEach(cleanup);

const sum = (first: number, second: number): AddLevel => ({
  operation: 'add',
  first,
  second,
  answer: first + second,
  kind: 'apple',
  show: 'both',
  choices: [first + second - 2, first + second - 1, first + second, first + second + 1],
});

const diff = (first: number, second: number): AddLevel => ({
  operation: 'subtract',
  first,
  second,
  answer: first - second,
  kind: 'apple',
  show: 'both',
  choices: [first - second, first - second + 1, first - second + 2, first - second + 3],
});

describe('explainPlan', () => {
  it('counts every item from 1 for ages 3 to 5', () => {
    const plan = explainPlan(sum(3, 7), asLookBand('band-3-5'));
    expect(plan.steps.map((step) => step.map((handle) => handle.id))).toEqual(
      Array.from({ length: 10 }, (_, index) => [numberHandle(index + 1).id]),
    );
    expect(plan.litIds(0).size).toBe(1);
    expect(plan.litIds(9).size).toBe(10);
  });

  it('counts on from the larger group when adding for older bands, whatever order the groups sit', () => {
    const smallFirst = explainPlan(sum(3, 7), asLookBand('band-6-8'));
    expect(smallFirst.steps.map((step) => step.map((handle) => handle.id))).toEqual([
      [strings.startAt.id, numberHandle(7).id],
      [numberHandle(8).id],
      [numberHandle(9).id],
      [numberHandle(10).id],
    ]);
    expect([...smallFirst.litIds(0)]).toEqual(['b-0', 'b-1', 'b-2', 'b-3', 'b-4', 'b-5', 'b-6']);
    expect([...smallFirst.litIds(1)]).toContain('a-0');
    expect(smallFirst.litIds(3).size).toBe(10);

    const bigFirst = explainPlan(sum(7, 3), asLookBand('band-6-8'));
    expect([...bigFirst.litIds(0)]).toEqual(['a-0', 'a-1', 'a-2', 'a-3', 'a-4', 'a-5', 'a-6']);
    expect([...bigFirst.litIds(1)]).toContain('b-0');
  });

  it('counts back when taking away a small number for older bands', () => {
    const plan = explainPlan(diff(18, 4), asLookBand('band-6-8'));
    expect(plan.steps.map((step) => step.map((handle) => handle.id))).toEqual([
      [strings.startAt.id, numberHandle(18).id],
      [numberHandle(17).id],
      [numberHandle(16).id],
      [numberHandle(15).id],
      [numberHandle(14).id],
    ]);
    expect(plan.litIds(0).size).toBe(18);
    expect(plan.litIds(1).size).toBe(17);
    expect(plan.litIds(4).size).toBe(14);
  });

  it('counts what is left when taking away a large number or leaving zero', () => {
    const large = explainPlan(diff(10, 8), asLookBand('band-6-8'));
    expect(large.steps.map((step) => step.map((handle) => handle.id))).toEqual([
      [numberHandle(1).id],
      [numberHandle(2).id],
    ]);
    const zero = explainPlan(diff(5, 5), asLookBand('band-6-8'));
    expect(zero.steps.map((step) => step.map((handle) => handle.id))).toEqual([[numberHandle(0).id]]);
  });
});

describe('AddAndSubtractActivity', () => {
  it('speaks the counting-on explanation after two wrong tries in band-6-8', () => {
    const level = sum(3, 7);
    const fake = createFakeKit();
    const { container } = render(<AddAndSubtractActivity level={level} band={asLookBand('band-6-8')} kit={fake.kit} />);
    const wrongs = level.choices.filter((choice) => choice !== level.answer).slice(0, 2);
    for (const wrong of wrongs) {
      const btn = container.querySelector<HTMLButtonElement>(`[data-choice="${String(wrong)}"]`);
      if (btn === null) throw new Error('Missing choice button');
      fireEvent.click(btn);
    }
    expect(fake.calls).toContainEqual({
      call: 'say',
      ids: [
        feedback.hereItIs.id,
        strings.startAt.id,
        numberHandle(7).id,
        numberHandle(8).id,
        numberHandle(9).id,
        numberHandle(10).id,
      ],
    });
    expect(container.querySelectorAll('.add-thing[data-lit="true"]')).toHaveLength(10);
  });
});
